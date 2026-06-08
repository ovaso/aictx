import { Hono } from "hono";
import { z } from "zod";
import type { Env } from "../index";
import { ApprovalRepository } from "../modules/approval/approval.repository";
import { ApprovalService } from "../modules/approval/approval.service";
import { AuditRepository } from "../modules/audit/audit.repository";
import { AuditService } from "../modules/audit/audit.service";
import { isApiRequestAuthorized } from "../modules/auth/auth.middleware";
import { ContextCache } from "../modules/context/context-cache";
import { ContextRepository } from "../modules/context/context.repository";
import { ContextService } from "../modules/context/context.service";
import { IngestService } from "../modules/ingest/ingest.service";
import { ObjectStorageService } from "../modules/storage/object-storage.service";

export const apiRoutes = new Hono<{ Bindings: Env }>();

const ContextSearchInputSchema = z.object({
  tenant_id: z.string().min(1),
  project_id: z.string().min(1),
  query: z.string().min(1),
  limit: z.number().int().positive().max(50).optional()
});

const ContextResolveInputSchema = z.object({
  tenant_id: z.string().min(1),
  project_id: z.string().min(1),
  agent: z.string().optional(),
  task: z.string().min(1),
  files: z.array(z.string()).optional(),
  token_budget: z.number().int().positive().optional()
});

function contextService(env: Env): ContextService {
  return new ContextService(new ContextRepository(env.DB), new ContextCache(env.CTX_KV), new ObjectStorageService(env.CTX_BUCKET));
}

function ingestService(env: Env): IngestService {
  return new IngestService(
    new ContextRepository(env.DB),
    new ContextCache(env.CTX_KV),
    new ObjectStorageService(env.CTX_BUCKET),
    new AuditService(new AuditRepository(env.DB))
  );
}

function approvalService(env: Env): ApprovalService {
  const contextRepository = new ContextRepository(env.DB);
  return new ApprovalService(
    new ApprovalRepository(env.DB),
    contextRepository,
    new ContextCache(env.CTX_KV),
    new ObjectStorageService(env.CTX_BUCKET),
    new AuditService(new AuditRepository(env.DB))
  );
}

function jsonError(message: string, status: 400 | 401 | 404 | 500 = 400): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { "content-type": "application/json" }
  });
}

apiRoutes.get("/version", (c) =>
  c.json({
    name: "aictx",
    version: "0.0.1"
  })
);

apiRoutes.use("*", async (c, next) => {
  if (!isApiRequestAuthorized(c.env, c.req.header("x-aictx-secret") ?? null)) {
    const message = c.env.AICTX_SECRET ? "Unauthorized" : "AICTX_SECRET is not configured";
    return jsonError(message, 401);
  }
  await next();
});

apiRoutes.post("/context/resolve", async (c) => {
  try {
    const input = ContextResolveInputSchema.parse(await c.req.json<unknown>());
    return c.json(await contextService(c.env).resolve(input));
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : String(error), 400);
  }
});

apiRoutes.post("/context/search", async (c) => {
  try {
    const input = ContextSearchInputSchema.parse(await c.req.json<unknown>());
    return c.json(await contextService(c.env).search(input));
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : String(error), 400);
  }
});

apiRoutes.post("/ingest/local", async (c) => {
  try {
    const input = await c.req.json<unknown>();
    return c.json(await ingestService(c.env).ingestRepository(input));
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : String(error), 400);
  }
});

apiRoutes.get("/projects/:projectId/documents", async (c) => {
  const documents = await new ContextRepository(c.env.DB).findProjectDocumentsWithLatestVersion(c.req.param("projectId"));
  return c.json({
    documents: documents.map((item) => ({
      document: item.document,
      latest_version: item.latest_version
        ? {
            id: item.latest_version.id,
            object_key: item.latest_version.object_key,
            content_hash: item.latest_version.content_hash,
            size_bytes: item.latest_version.size_bytes,
            created_at: item.latest_version.created_at
          }
        : null
    }))
  });
});

apiRoutes.get("/projects/:projectId/documents/:documentId", async (c) => {
  const document = await new ContextRepository(c.env.DB).getDocumentWithLatestVersion(c.req.param("documentId"));
  if (!document || document.document.project_id !== c.req.param("projectId")) {
    return jsonError("Document not found", 404);
  }
  return c.json({
    document: document.document,
    latest_version: document.version
      ? {
          id: document.version.id,
          object_key: document.version.object_key,
          content_hash: document.version.content_hash,
          size_bytes: document.version.size_bytes,
          created_at: document.version.created_at
        }
      : null
  });
});

apiRoutes.get("/projects/:projectId/documents/:documentId/content", async (c) => {
  const content = await contextService(c.env).getDocumentContent(c.req.param("projectId"), c.req.param("documentId"));
  if (!content) {
    return jsonError("Document content not found", 404);
  }
  return c.json(content);
});

apiRoutes.get("/projects/:projectId/stats", async (c) => {
  return c.json({
    ...(await new ContextRepository(c.env.DB).getProjectStats(c.req.param("projectId"))),
    r2_enabled: true
  });
});

apiRoutes.post("/changes/propose", async (c) => {
  try {
    const input = await c.req.json<unknown>();
    return c.json(await approvalService(c.env).proposeChange(input), 202);
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : String(error), 400);
  }
});

apiRoutes.get("/changes/pending", async (c) => {
  const tenantId = c.req.query("tenant_id") ?? "local";
  const projectId = c.req.query("project_id") ?? "";
  if (!projectId) {
    return jsonError("project_id is required", 400);
  }
  return c.json(await approvalService(c.env).listPendingChanges(tenantId, projectId));
});

apiRoutes.get("/changes/:id", async (c) => {
  try {
    return c.json(await approvalService(c.env).getChangeDetail(c.req.param("id"), c.req.query("include_content") === "true"));
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : String(error), 404);
  }
});

apiRoutes.post("/changes/:id/approve", async (c) => {
  try {
    const input = await c.req.json<unknown>().catch(() => ({}));
    return c.json(await approvalService(c.env).approveChange(c.req.param("id"), input));
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : String(error), 400);
  }
});

apiRoutes.post("/changes/:id/reject", async (c) => {
  try {
    const input = await c.req.json<unknown>().catch(() => ({}));
    return c.json(await approvalService(c.env).rejectChange(c.req.param("id"), input));
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : String(error), 400);
  }
});

apiRoutes.get("/audit/events", async (c) => {
  const tenantId = c.req.query("tenant_id") ?? "local";
  const projectId = c.req.query("project_id") ?? "";
  if (!projectId) {
    return jsonError("project_id is required", 400);
  }
  return c.json({ events: await new AuditRepository(c.env.DB).listAuditEvents(tenantId, projectId) });
});
