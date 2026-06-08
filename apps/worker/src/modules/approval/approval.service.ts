import {
  buildChangeBaseObjectKey,
  buildChangeDiffObjectKey,
  buildChangeNewObjectKey,
  buildDocumentVersionObjectKey,
  createSimpleDiff,
  sha256Text
} from "@aictx/core";
import { ContextDocumentSchema } from "@aictx/schema";
import { z } from "zod";
import { AuditService } from "../audit/audit.service";
import { ContextCache } from "../context/context-cache";
import { documentInputFromMarkdown } from "../context/context-markdown";
import { ContextRepository } from "../context/context.repository";
import type { DocumentInput } from "../context/context.types";
import { ObjectStorageService } from "../storage/object-storage.service";
import { ApprovalRepository, type ChangeRequestRow } from "./approval.repository";

const ChangeTypeSchema = z.enum(["create_document", "update_document", "delete_document"]);

export const ProposeChangeInputSchema = z.object({
  tenant_id: z.string().min(1),
  project_id: z.string().min(1),
  target_path: z.string().min(1),
  change_type: ChangeTypeSchema,
  title: z.string().min(1),
  reason: z.string().min(1),
  author_type: z.enum(["agent", "user", "system"]),
  author_name: z.string().min(1),
  base_document_id: z.string().min(1).optional(),
  base_version_id: z.string().min(1).optional(),
  new_content: z.string().optional(),
  diff_text: z.string().optional()
});

const ReviewerSchema = z.object({
  reviewer_type: z.enum(["user", "system"]).default("user"),
  reviewer_name: z.string().min(1).default("local-admin"),
  comment: z.string().optional()
});

export type ProposeChangeInput = z.infer<typeof ProposeChangeInputSchema>;
export type ReviewerInput = z.infer<typeof ReviewerSchema>;

export class ApprovalService {
  constructor(
    private readonly approvalRepository: ApprovalRepository,
    private readonly contextRepository: ContextRepository,
    private readonly cache: ContextCache,
    private readonly storage: ObjectStorageService,
    private readonly audit: AuditService
  ) {}

  async proposeChange(rawInput: unknown): Promise<{ change_request_id: string; status: "proposed" }> {
    const input = ProposeChangeInputSchema.parse(rawInput);
    if (input.change_type !== "delete_document" && !input.new_content) {
      throw new Error("new_content is required for create_document and update_document");
    }

    const base = input.base_document_id
      ? await this.contextRepository.getDocumentWithLatestVersion(input.base_document_id)
      : null;
    if (input.change_type === "update_document" && !base) {
      throw new Error("base_document_id does not exist");
    }

    let parsedDocument: DocumentInput | null = null;
    if (input.new_content) {
      parsedDocument = documentInputFromMarkdown(input.target_path, input.new_content);
      this.validateDocument(input.tenant_id, input.project_id, parsedDocument);
    }

    const now = new Date().toISOString();
    const changeRequestId = `chg_${crypto.randomUUID()}`;
    const baseContent = base?.version ? await this.readVersionContent(base.version) : null;
    const diffText = input.diff_text ?? createSimpleDiff(baseContent ?? "", input.new_content ?? "");
    const objectKeyInput = {
      tenantId: input.tenant_id,
      projectId: input.project_id,
      changeId: changeRequestId
    };
    const baseObjectKey = buildChangeBaseObjectKey(objectKeyInput);
    const newObjectKey = buildChangeNewObjectKey(objectKeyInput);
    const diffObjectKey = buildChangeDiffObjectKey(objectKeyInput);
    const baseHash = await sha256Text(baseContent ?? "");
    const newHash = await sha256Text(input.new_content ?? "");
    const diffHash = await sha256Text(diffText);

    await this.storage.putText(baseObjectKey, baseContent ?? "", {
      "content-type": "text/markdown; charset=utf-8",
      tenant_id: input.tenant_id,
      project_id: input.project_id,
      change_request_id: changeRequestId,
      content_hash: baseHash
    });
    await this.storage.putText(newObjectKey, input.new_content ?? "", {
      "content-type": "text/markdown; charset=utf-8",
      tenant_id: input.tenant_id,
      project_id: input.project_id,
      change_request_id: changeRequestId,
      content_hash: newHash
    });
    await this.storage.putText(diffObjectKey, diffText, {
      "content-type": "text/plain; charset=utf-8",
      tenant_id: input.tenant_id,
      project_id: input.project_id,
      change_request_id: changeRequestId,
      content_hash: diffHash
    });

    await this.approvalRepository.createChangeRequest({
      id: changeRequestId,
      tenantId: input.tenant_id,
      projectId: input.project_id,
      targetPath: input.target_path,
      changeType: input.change_type,
      title: input.title,
      reason: input.reason,
      status: "proposed",
      diffText,
      baseDocumentId: input.base_document_id ?? parsedDocument?.frontmatter.id ?? null,
      baseVersionId: input.base_version_id ?? base?.version?.id ?? null,
      baseContent,
      newContent: input.new_content ?? "",
      baseObjectKey,
      newObjectKey,
      diffObjectKey,
      baseContentHash: baseHash,
      newContentHash: newHash,
      diffContentHash: diffHash,
      authorType: input.author_type,
      authorName: input.author_name,
      createdAt: now,
      updatedAt: now
    });

    await this.audit.record({
      tenantId: input.tenant_id,
      projectId: input.project_id,
      subjectType: input.author_type,
      subjectName: input.author_name,
      action: "change.proposed",
      resourceType: "change_request",
      resourceId: changeRequestId,
      metadata: this.changeMetadata(changeRequestId, input.target_path, input.change_type, input.base_document_id ?? null)
    });

    return {
      change_request_id: changeRequestId,
      status: "proposed"
    };
  }

  async listPendingChanges(tenantId: string, projectId: string): Promise<{ changes: ChangeRequestRow[] }> {
    return {
      changes: await this.approvalRepository.listPendingChanges(tenantId, projectId)
    };
  }

  async getChangeRequest(id: string): Promise<ChangeRequestRow> {
    const change = await this.approvalRepository.getChangeRequestById(id);
    if (!change) {
      throw new Error("Change request not found");
    }
    return change;
  }

  async getChangeDetail(id: string, includeContent: boolean): Promise<ChangeRequestRow> {
    const change = await this.getChangeRequest(id);
    const diffText = change.diff_object_key ? await this.storage.getText(change.diff_object_key) : null;
    const baseContent = includeContent && change.base_object_key ? await this.storage.getText(change.base_object_key) : null;
    const newContent = includeContent && change.new_object_key ? await this.storage.getText(change.new_object_key) : null;

    return {
      ...change,
      diff_text: diffText ?? change.diff_text,
      base_content: includeContent ? baseContent ?? change.base_content : null,
      new_content: includeContent ? newContent ?? change.new_content : null
    };
  }

  async approveChange(id: string, rawReviewer: unknown): Promise<{ change_request_id: string; status: "active"; applied: true }> {
    const reviewer = ReviewerSchema.parse(rawReviewer);
    const change = await this.getChangeRequest(id);
    if (change.status !== "proposed") {
      throw new Error(`Cannot approve change in status ${change.status}`);
    }

    const now = new Date().toISOString();
    await this.approvalRepository.createApproval({
      id: `apr_${crypto.randomUUID()}`,
      tenantId: change.tenant_id,
      projectId: change.project_id,
      changeRequestId: change.id,
      reviewerType: reviewer.reviewer_type,
      reviewerName: reviewer.reviewer_name,
      decision: "approved",
      comment: reviewer.comment ?? null,
      createdAt: now
    });
    await this.approvalRepository.updateChangeStatus(change.id, "approved", now);
    await this.audit.record({
      tenantId: change.tenant_id,
      projectId: change.project_id,
      subjectType: reviewer.reviewer_type,
      subjectName: reviewer.reviewer_name,
      action: "change.approved",
      resourceType: "change_request",
      resourceId: change.id,
      metadata: this.changeMetadata(change.id, change.target_path, change.change_type, change.base_document_id)
    });

    try {
      await this.applyApprovedChange(change);
      const appliedAt = new Date().toISOString();
      await this.approvalRepository.updateChangeStatus(change.id, "applied", appliedAt);
      await this.audit.record({
        tenantId: change.tenant_id,
        projectId: change.project_id,
        subjectType: "system",
        subjectName: "aictx-worker",
        action: "change.applied",
        resourceType: "change_request",
        resourceId: change.id,
        metadata: this.changeMetadata(change.id, change.target_path, change.change_type, change.base_document_id)
      });
      await this.approvalRepository.updateChangeStatus(change.id, "active", new Date().toISOString());
    } catch (error) {
      await this.approvalRepository.updateChangeStatus(change.id, "apply_failed", new Date().toISOString());
      throw error;
    }

    return {
      change_request_id: change.id,
      status: "active",
      applied: true
    };
  }

  async rejectChange(id: string, rawReviewer: unknown): Promise<{ change_request_id: string; status: "rejected" }> {
    const reviewer = ReviewerSchema.parse(rawReviewer);
    const change = await this.getChangeRequest(id);
    if (change.status !== "proposed") {
      throw new Error(`Cannot reject change in status ${change.status}`);
    }

    const now = new Date().toISOString();
    await this.approvalRepository.createApproval({
      id: `apr_${crypto.randomUUID()}`,
      tenantId: change.tenant_id,
      projectId: change.project_id,
      changeRequestId: change.id,
      reviewerType: reviewer.reviewer_type,
      reviewerName: reviewer.reviewer_name,
      decision: "rejected",
      comment: reviewer.comment ?? null,
      createdAt: now
    });
    await this.approvalRepository.updateChangeStatus(change.id, "rejected", now);
    await this.audit.record({
      tenantId: change.tenant_id,
      projectId: change.project_id,
      subjectType: reviewer.reviewer_type,
      subjectName: reviewer.reviewer_name,
      action: "change.rejected",
      resourceType: "change_request",
      resourceId: change.id,
      metadata: this.changeMetadata(change.id, change.target_path, change.change_type, change.base_document_id)
    });

    return {
      change_request_id: change.id,
      status: "rejected"
    };
  }

  async applyApprovedChange(change: ChangeRequestRow): Promise<void> {
    if (change.change_type === "delete_document") {
      if (!change.base_document_id) {
        throw new Error("base_document_id is required for delete_document");
      }
      await this.contextRepository.markDocumentDeleted(change.base_document_id, new Date().toISOString());
      await this.recordDocumentAudit(change, "document.deleted", change.base_document_id);
      return;
    }

    const newContent = change.new_object_key ? await this.storage.getText(change.new_object_key) : change.new_content;
    if (!newContent) {
      throw new Error("new_content is required");
    }

    const document = documentInputFromMarkdown(change.target_path, newContent);
    this.validateDocument(change.tenant_id, change.project_id, document);

    if (change.change_type === "update_document") {
      const existing = await this.contextRepository.getDocumentById(change.base_document_id ?? document.frontmatter.id);
      if (!existing) {
        throw new Error("base document does not exist");
      }
    }

    const now = new Date().toISOString();
    await this.contextRepository.upsertDocument({
      id: document.frontmatter.id,
      tenant_id: change.tenant_id,
      project_id: change.project_id,
      kind: document.frontmatter.kind,
      path: change.target_path,
      title: document.frontmatter.title ?? document.frontmatter.id,
      status: "active",
      visibility: document.frontmatter.visibility,
      priority: document.frontmatter.priority,
      tags_json: JSON.stringify(document.frontmatter.tags),
      created_at: now,
      updated_at: now
    });

    const versionId = `ver_${crypto.randomUUID()}`;
    const hash = await sha256Text(document.raw);
    const objectKey = buildDocumentVersionObjectKey({
      tenantId: change.tenant_id,
      projectId: change.project_id,
      documentId: document.frontmatter.id,
      versionId
    });
    const put = await this.storage.putText(objectKey, document.raw, {
      "content-type": "text/markdown; charset=utf-8",
      tenant_id: change.tenant_id,
      project_id: change.project_id,
      document_id: document.frontmatter.id,
      change_request_id: change.id,
      content_hash: hash
    });
    await this.contextRepository.applyDocumentVersion({
      id: versionId,
      tenantId: change.tenant_id,
      projectId: change.project_id,
      documentId: document.frontmatter.id,
      contentHash: hash,
      body: document.body,
      frontmatter: document.frontmatter,
      createdAt: now,
      source: "change_request",
      changeRequestId: change.id,
      sourceKind: "change_request",
      sourcePath: change.target_path,
      objectKey,
      sizeBytes: put.size_bytes
    });
    await this.contextRepository.replaceChunks(
      change.tenant_id,
      change.project_id,
      document.frontmatter.id,
      versionId,
      document.chunks,
      now
    );
    await this.cache.putLatestDocument(change.project_id, versionId, document, now, {
      objectKey,
      contentHash: hash
    });
    await this.recordDocumentAudit(
      change,
      change.change_type === "create_document" ? "document.created" : "document.updated",
      document.frontmatter.id
    );
  }

  private validateDocument(tenantId: string, projectId: string, document: DocumentInput): void {
    ContextDocumentSchema.parse({
      id: document.frontmatter.id,
      tenantId,
      projectId,
      kind: document.frontmatter.kind,
      path: document.path,
      title: document.frontmatter.title ?? document.frontmatter.id,
      status: document.frontmatter.status,
      visibility: document.frontmatter.visibility,
      priority: document.frontmatter.priority,
      tags: document.frontmatter.tags,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    if (document.frontmatter.project !== projectId) {
      throw new Error("new_content frontmatter project does not match project_id");
    }
  }

  private changeMetadata(
    changeRequestId: string,
    targetPath: string,
    changeType: string,
    documentId: string | null
  ): Record<string, unknown> {
    return {
      change_request_id: changeRequestId,
      document_id: documentId,
      target_path: targetPath,
      change_type: changeType
    };
  }

  private async recordDocumentAudit(change: ChangeRequestRow, action: string, documentId: string): Promise<void> {
    await this.audit.record({
      tenantId: change.tenant_id,
      projectId: change.project_id,
      subjectType: "system",
      subjectName: "aictx-worker",
      action,
      resourceType: "document",
      resourceId: documentId,
      metadata: this.changeMetadata(change.id, change.target_path, change.change_type, documentId)
    });
  }

  private async readVersionContent(version: {
    object_key: string | null;
    body: string;
  }): Promise<string> {
    if (version.object_key) {
      const text = await this.storage.getText(version.object_key);
      if (text !== null) {
        return text;
      }
    }
    return version.body;
  }
}
