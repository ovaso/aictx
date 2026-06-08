import { aictxTools } from "@aictx/mcp";
import { Hono } from "hono";
import type { Env } from "../index";
import { ApprovalRepository } from "../modules/approval/approval.repository";
import { ApprovalService } from "../modules/approval/approval.service";
import { AuditRepository } from "../modules/audit/audit.repository";
import { AuditService } from "../modules/audit/audit.service";
import { isApiRequestAuthorized } from "../modules/auth/auth.middleware";
import { ContextCache } from "../modules/context/context-cache";
import { ContextRepository } from "../modules/context/context.repository";
import { ContextService, type ContextResolveInput, type ContextSearchInput } from "../modules/context/context.service";
import { ObjectStorageService } from "../modules/storage/object-storage.service";

type JsonRpcId = string | number | null;

type JsonRpcRequest = {
  jsonrpc?: string;
  id?: JsonRpcId;
  method?: string;
  params?: unknown;
};

type ToolCallParams = {
  name?: string;
  arguments?: unknown;
};

type MpcToolResult = {
  content: Array<{
    type: "text";
    text: string;
  }>;
  structuredContent: unknown;
};

export const mcpRoutes = new Hono<{ Bindings: Env }>();

const serverInfo = {
  name: "aictx",
  version: "0.0.1"
};

function contextRepository(env: Env): ContextRepository {
  return new ContextRepository(env.DB);
}

function contextService(env: Env): ContextService {
  return new ContextService(contextRepository(env), new ContextCache(env.CTX_KV), new ObjectStorageService(env.CTX_BUCKET));
}

function approvalService(env: Env): ApprovalService {
  const repository = contextRepository(env);
  return new ApprovalService(
    new ApprovalRepository(env.DB),
    repository,
    new ContextCache(env.CTX_KV),
    new ObjectStorageService(env.CTX_BUCKET),
    new AuditService(new AuditRepository(env.DB))
  );
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  return value as Record<string, unknown>;
}

function stringArg(args: Record<string, unknown>, key: string): string {
  const value = args[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${key} is required`);
  }
  return value;
}

function booleanArg(args: Record<string, unknown>, key: string, fallback: boolean): boolean {
  const value = args[key];
  return typeof value === "boolean" ? value : fallback;
}

function rpcResult(id: JsonRpcId | undefined, result: unknown): Response {
  return Response.json({
    jsonrpc: "2.0",
    id: id ?? null,
    result
  });
}

function rpcError(id: JsonRpcId | undefined, code: number, message: string, status = 200): Response {
  return Response.json(
    {
      jsonrpc: "2.0",
      id: id ?? null,
      error: {
        code,
        message
      }
    },
    { status }
  );
}

function toolResult(result: unknown): MpcToolResult {
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(result, null, 2)
      }
    ],
    structuredContent: result
  };
}

async function callTool(env: Env, params: ToolCallParams): Promise<MpcToolResult> {
  const args = asRecord(params.arguments);
  switch (params.name) {
    case "resolve_context":
      return toolResult(await contextService(env).resolve(args as ContextResolveInput));
    case "search_context":
      return toolResult(await contextService(env).search(args as ContextSearchInput));
    case "list_documents": {
      const projectId = stringArg(args, "project_id");
      const documents = await contextRepository(env).findProjectDocumentsWithLatestVersion(projectId);
      return toolResult({ documents });
    }
    case "get_doc": {
      const projectId = stringArg(args, "project_id");
      const documentId = stringArg(args, "document_id");
      const document = await contextRepository(env).getDocumentWithLatestVersion(documentId);
      if (!document || document.document.project_id !== projectId) {
        throw new Error("Document not found");
      }
      return toolResult({ document: document.document, latest_version: document.version });
    }
    case "get_doc_content": {
      const projectId = stringArg(args, "project_id");
      const documentId = stringArg(args, "document_id");
      const content = await contextService(env).getDocumentContent(projectId, documentId);
      if (!content) {
        throw new Error("Document content not found");
      }
      return toolResult(content);
    }
    case "propose_change":
      return toolResult(await approvalService(env).proposeChange(args));
    case "list_pending_changes":
      return toolResult(
        await approvalService(env).listPendingChanges(stringArg(args, "tenant_id"), stringArg(args, "project_id"))
      );
    case "get_change":
      return toolResult(
        await approvalService(env).getChangeDetail(
          stringArg(args, "change_request_id"),
          booleanArg(args, "include_content", false)
        )
      );
    case "approve_change":
      return toolResult(await approvalService(env).approveChange(stringArg(args, "change_request_id"), args));
    case "reject_change":
      return toolResult(await approvalService(env).rejectChange(stringArg(args, "change_request_id"), args));
    default:
      throw new Error(`Unknown tool: ${params.name ?? ""}`);
  }
}

async function handleRpc(env: Env, request: JsonRpcRequest): Promise<Response> {
  if (request.jsonrpc !== "2.0" || typeof request.method !== "string") {
    return rpcError(request.id, -32600, "Invalid Request");
  }

  switch (request.method) {
    case "initialize":
      return rpcResult(request.id, {
        protocolVersion: "2025-06-18",
        capabilities: {
          tools: {
            listChanged: false
          }
        },
        serverInfo
      });
    case "notifications/initialized":
      return new Response(null, { status: 204 });
    case "tools/list":
      return rpcResult(request.id, { tools: aictxTools });
    case "tools/call": {
      const params = asRecord(request.params) as ToolCallParams;
      if (typeof params.name !== "string") {
        return rpcError(request.id, -32602, "params.name is required");
      }
      try {
        return rpcResult(request.id, await callTool(env, params));
      } catch (error) {
        return rpcError(request.id, -32000, error instanceof Error ? error.message : String(error));
      }
    }
    default:
      return rpcError(request.id, -32601, `Method not found: ${request.method}`);
  }
}

mcpRoutes.get("/", (c) =>
  c.json({
    server: serverInfo,
    protocol: "json-rpc-2.0",
    endpoint: "/mcp",
    tools: aictxTools
  })
);

mcpRoutes.post("/", async (c) => {
  if (!isApiRequestAuthorized(c.env, c.req.header("x-aictx-secret") ?? null)) {
    const message = c.env.AICTX_SECRET ? "Unauthorized" : "AICTX_SECRET is not configured";
    return rpcError(null, -32001, message, 401);
  }

  let request: JsonRpcRequest;
  try {
    request = await c.req.json<JsonRpcRequest>();
  } catch {
    return rpcError(null, -32700, "Parse error");
  }

  return handleRpc(c.env, request);
});
