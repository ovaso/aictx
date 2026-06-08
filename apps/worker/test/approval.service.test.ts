import { describe, expect, it } from "vitest";
import { ApprovalRepository, type ApprovalInput, type ChangeRequestInput, type ChangeRequestRow } from "../src/modules/approval/approval.repository";
import { ApprovalService } from "../src/modules/approval/approval.service";
import { AuditService } from "../src/modules/audit/audit.service";
import { ContextCache } from "../src/modules/context/context-cache";
import { ContextRepository, type DocumentVersionInput } from "../src/modules/context/context.repository";
import type { ChunkInput, DocumentRow } from "../src/modules/context/context.types";
import { ObjectStorageService } from "../src/modules/storage/object-storage.service";

const updatedContent = `---
id: shortlink.spec.architecture
kind: spec
project: short-link-system
priority: 80
visibility: project
---

# Architecture

## Analytics

Elasticsearch ILM changed.`;

const createContent = `---
id: shortlink.knowledge.ops
kind: knowledge
project: short-link-system
priority: 40
visibility: project
---

# Ops

## Notes

Runbooks are coming.`;

class MockApprovalRepository {
  changes = new Map<string, ChangeRequestRow>();
  approvals: ApprovalInput[] = [];
  statuses: string[] = [];

  async createChangeRequest(input: ChangeRequestInput): Promise<void> {
    this.changes.set(input.id, {
      id: input.id,
      tenant_id: input.tenantId,
      project_id: input.projectId,
      target_path: input.targetPath,
      change_type: input.changeType,
      title: input.title,
      reason: input.reason,
      status: input.status,
      diff_text: input.diffText,
      base_document_id: input.baseDocumentId,
      base_version_id: input.baseVersionId,
      base_content: input.baseContent,
      new_content: input.newContent,
      base_object_key: input.baseObjectKey ?? null,
      new_object_key: input.newObjectKey ?? null,
      diff_object_key: input.diffObjectKey ?? null,
      base_content_hash: input.baseContentHash ?? null,
      new_content_hash: input.newContentHash ?? null,
      diff_content_hash: input.diffContentHash ?? null,
      author_type: input.authorType,
      author_name: input.authorName,
      created_at: input.createdAt,
      updated_at: input.updatedAt
    });
  }

  async getChangeRequestById(id: string): Promise<ChangeRequestRow | null> {
    return this.changes.get(id) ?? null;
  }

  async listPendingChanges(): Promise<ChangeRequestRow[]> {
    return [...this.changes.values()].filter((change) => change.status === "proposed");
  }

  async updateChangeStatus(id: string, status: ChangeRequestRow["status"], updatedAt: string): Promise<void> {
    const change = this.changes.get(id);
    if (change) {
      change.status = status;
      change.updated_at = updatedAt;
      this.statuses.push(status);
    }
  }

  async createApproval(input: ApprovalInput): Promise<void> {
    this.approvals.push(input);
  }
}

class MockContextRepository {
  documents = new Map<string, DocumentRow>();
  versions: DocumentVersionInput[] = [];
  chunks: ChunkInput[] = [];
  deleted: string[] = [];

  constructor() {
    this.documents.set("shortlink.spec.architecture", {
      id: "shortlink.spec.architecture",
      tenant_id: "local",
      project_id: "short-link-system",
      kind: "spec",
      path: "specs/architecture.md",
      title: "Architecture",
      status: "active",
      visibility: "project",
      priority: 80,
      tags_json: "[]",
      created_at: "2026-06-08T00:00:00.000Z",
      updated_at: "2026-06-08T00:00:00.000Z"
    });
  }

  async getDocumentWithLatestVersion(documentId: string): Promise<{
    document: DocumentRow;
    version: { id: string; body: string; object_key: string | null } | null;
  } | null> {
    const document = this.documents.get(documentId);
    return document ? { document, version: { id: "ver_base", body: "old body", object_key: null } } : null;
  }

  async getDocumentById(id: string): Promise<DocumentRow | null> {
    return this.documents.get(id) ?? null;
  }

  async upsertDocument(document: DocumentRow): Promise<void> {
    this.documents.set(document.id, document);
  }

  async applyDocumentVersion(version: DocumentVersionInput): Promise<void> {
    this.versions.push(version);
  }

  async replaceChunks(
    _tenantId: string,
    _projectId: string,
    _documentId: string,
    _versionId: string,
    chunks: ChunkInput[]
  ): Promise<void> {
    this.chunks = chunks;
  }

  async markDocumentDeleted(documentId: string): Promise<void> {
    this.deleted.push(documentId);
  }
}

class MockCache {
  writes = 0;

  async putLatestDocument(): Promise<void> {
    this.writes += 1;
  }
}

class MockAudit {
  actions: string[] = [];

  async record(input: { action: string }): Promise<void> {
    this.actions.push(input.action);
  }
}

class MockStorage {
  objects = new Map<string, string>();
  puts = 0;
  gets = 0;

  async putText(key: string, content: string): Promise<{ key: string; size_bytes: number }> {
    this.objects.set(key, content);
    this.puts += 1;
    return { key, size_bytes: new TextEncoder().encode(content).byteLength };
  }

  async getText(key: string): Promise<string | null> {
    this.gets += 1;
    return this.objects.get(key) ?? null;
  }
}

function service() {
  const approvals = new MockApprovalRepository();
  const context = new MockContextRepository();
  const cache = new MockCache();
  const audit = new MockAudit();
  const storage = new MockStorage();
  const approvalService = new ApprovalService(
    approvals as unknown as ApprovalRepository,
    context as unknown as ContextRepository,
    cache as unknown as ContextCache,
    storage as unknown as ObjectStorageService,
    audit as unknown as AuditService
  );
  return { approvalService, approvals, context, cache, audit, storage };
}

describe("ApprovalService", () => {
  it("creates a proposed change request and audit event", async () => {
    const { approvalService, approvals, audit, storage } = service();
    const result = await approvalService.proposeChange({
      tenant_id: "local",
      project_id: "short-link-system",
      target_path: "specs/architecture.md",
      change_type: "update_document",
      title: "Update architecture",
      reason: "Changed ILM",
      author_type: "agent",
      author_name: "codex",
      base_document_id: "shortlink.spec.architecture",
      new_content: updatedContent
    });

    expect(result.status).toBe("proposed");
    expect(approvals.changes.get(result.change_request_id)?.status).toBe("proposed");
    expect(storage.puts).toBe(3);
    expect(audit.actions).toContain("change.proposed");
  });

  it("approves update_document and creates a new document version", async () => {
    const { approvalService, approvals, context, cache, audit, storage } = service();
    const proposed = await approvalService.proposeChange({
      tenant_id: "local",
      project_id: "short-link-system",
      target_path: "specs/architecture.md",
      change_type: "update_document",
      title: "Update architecture",
      reason: "Changed ILM",
      author_type: "agent",
      author_name: "codex",
      base_document_id: "shortlink.spec.architecture",
      new_content: updatedContent
    });
    const result = await approvalService.approveChange(proposed.change_request_id, {
      reviewer_type: "user",
      reviewer_name: "local-admin"
    });

    expect(result.status).toBe("active");
    expect(approvals.statuses).toEqual(["approved", "applied", "active"]);
    expect(context.versions).toHaveLength(1);
    expect(context.chunks).toHaveLength(1);
    expect(cache.writes).toBe(1);
    expect(storage.gets).toBeGreaterThan(0);
    expect(audit.actions).toContain("document.updated");
  });

  it("approves create_document and creates a document", async () => {
    const { approvalService, context, audit } = service();
    const proposed = await approvalService.proposeChange({
      tenant_id: "local",
      project_id: "short-link-system",
      target_path: "knowledge/ops.md",
      change_type: "create_document",
      title: "Create ops knowledge",
      reason: "Add ops notes",
      author_type: "agent",
      author_name: "codex",
      new_content: createContent
    });
    await approvalService.approveChange(proposed.change_request_id, {
      reviewer_type: "user",
      reviewer_name: "local-admin"
    });

    expect(context.documents.has("shortlink.knowledge.ops")).toBe(true);
    expect(context.versions[0]?.changeRequestId).toBe(proposed.change_request_id);
    expect(audit.actions).toContain("document.created");
  });

  it("rejects a proposed change without applying it", async () => {
    const { approvalService, approvals, context, audit } = service();
    const proposed = await approvalService.proposeChange({
      tenant_id: "local",
      project_id: "short-link-system",
      target_path: "specs/architecture.md",
      change_type: "update_document",
      title: "Update architecture",
      reason: "Changed ILM",
      author_type: "agent",
      author_name: "codex",
      base_document_id: "shortlink.spec.architecture",
      new_content: updatedContent
    });
    const result = await approvalService.rejectChange(proposed.change_request_id, {
      reviewer_type: "user",
      reviewer_name: "local-admin",
      comment: "Needs evidence"
    });

    expect(result.status).toBe("rejected");
    expect(approvals.changes.get(proposed.change_request_id)?.status).toBe("rejected");
    expect(context.versions).toHaveLength(0);
    expect(audit.actions).toContain("change.rejected");
  });
});
