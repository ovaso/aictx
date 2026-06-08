export type JsonSchema = {
  type: "object";
  properties: Record<string, unknown>;
  required?: string[];
  additionalProperties?: boolean;
};

export type AictxToolDefinition = {
  name: string;
  description: string;
  inputSchema: JsonSchema;
};

const projectScope = {
  tenant_id: { type: "string", description: "Tenant id, usually local for development." },
  project_id: { type: "string", description: "AICTX project id." }
} as const;

const reviewer = {
  reviewer_type: { type: "string", enum: ["user", "system"], default: "user" },
  reviewer_name: { type: "string", default: "local-admin" },
  comment: { type: "string" }
} as const;

export const aictxTools: AictxToolDefinition[] = [
  {
    name: "resolve_context",
    description: "Resolve a prioritized context bundle for a coding task. Use before making project changes.",
    inputSchema: {
      type: "object",
      properties: {
        ...projectScope,
        agent: { type: "string", description: "Agent name, for example codex." },
        task: { type: "string", description: "The implementation or investigation task." },
        files: { type: "array", items: { type: "string" } },
        token_budget: { type: "number", default: 8000 }
      },
      required: ["tenant_id", "project_id", "task"],
      additionalProperties: false
    }
  },
  {
    name: "search_context",
    description: "Keyword search active context chunks. Search does not scan R2 raw documents.",
    inputSchema: {
      type: "object",
      properties: {
        ...projectScope,
        query: { type: "string" },
        limit: { type: "number", default: 10 }
      },
      required: ["tenant_id", "project_id", "query"],
      additionalProperties: false
    }
  },
  {
    name: "list_documents",
    description: "List project documents with latest version metadata and R2 object keys.",
    inputSchema: {
      type: "object",
      properties: projectScope,
      required: ["tenant_id", "project_id"],
      additionalProperties: false
    }
  },
  {
    name: "get_doc",
    description: "Get document metadata and latest version pointer by document id.",
    inputSchema: {
      type: "object",
      properties: {
        ...projectScope,
        document_id: { type: "string" }
      },
      required: ["tenant_id", "project_id", "document_id"],
      additionalProperties: false
    }
  },
  {
    name: "get_doc_content",
    description: "Read latest document content through KV, R2, then legacy D1 fallback.",
    inputSchema: {
      type: "object",
      properties: {
        ...projectScope,
        document_id: { type: "string" }
      },
      required: ["tenant_id", "project_id", "document_id"],
      additionalProperties: false
    }
  },
  {
    name: "propose_change",
    description: "Submit a controlled document change proposal. Agents should use this instead of directly changing knowledge.",
    inputSchema: {
      type: "object",
      properties: {
        ...projectScope,
        target_path: { type: "string" },
        change_type: { type: "string", enum: ["create_document", "update_document", "delete_document"] },
        title: { type: "string" },
        reason: { type: "string" },
        author_type: { type: "string", enum: ["agent", "user", "system"], default: "agent" },
        author_name: { type: "string", default: "codex" },
        base_document_id: { type: "string" },
        base_version_id: { type: "string" },
        new_content: { type: "string" },
        diff_text: { type: "string" }
      },
      required: ["tenant_id", "project_id", "target_path", "change_type", "title", "reason", "author_type", "author_name"],
      additionalProperties: false
    }
  },
  {
    name: "list_pending_changes",
    description: "List proposed changes waiting for approval.",
    inputSchema: {
      type: "object",
      properties: projectScope,
      required: ["tenant_id", "project_id"],
      additionalProperties: false
    }
  },
  {
    name: "get_change",
    description: "Get change details and R2-backed diff text. Optionally include base/new content.",
    inputSchema: {
      type: "object",
      properties: {
        change_request_id: { type: "string" },
        include_content: { type: "boolean", default: false }
      },
      required: ["change_request_id"],
      additionalProperties: false
    }
  },
  {
    name: "approve_change",
    description: "Approve a proposed change and apply it to D1/R2/KV/chunks. Use only after human approval.",
    inputSchema: {
      type: "object",
      properties: {
        change_request_id: { type: "string" },
        ...reviewer
      },
      required: ["change_request_id", "reviewer_name"],
      additionalProperties: false
    }
  },
  {
    name: "reject_change",
    description: "Reject a proposed change and record an approval decision plus audit event.",
    inputSchema: {
      type: "object",
      properties: {
        change_request_id: { type: "string" },
        ...reviewer
      },
      required: ["change_request_id", "reviewer_name"],
      additionalProperties: false
    }
  }
];
