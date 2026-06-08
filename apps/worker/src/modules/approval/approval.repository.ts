export type ChangeStatus = "draft" | "proposed" | "approved" | "rejected" | "applied" | "indexed" | "active" | "apply_failed";

export type ChangeRequestInput = {
  id: string;
  tenantId: string;
  projectId: string;
  targetPath: string;
  changeType: string;
  title: string;
  reason: string;
  status: ChangeStatus;
  diffText: string;
  baseDocumentId: string | null;
  baseVersionId: string | null;
  baseContent: string | null;
  newContent: string;
  baseObjectKey?: string | null | undefined;
  newObjectKey?: string | null | undefined;
  diffObjectKey?: string | null | undefined;
  baseContentHash?: string | null | undefined;
  newContentHash?: string | null | undefined;
  diffContentHash?: string | null | undefined;
  authorType: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
};

export type ChangeRequestRow = {
  id: string;
  tenant_id: string;
  project_id: string;
  target_path: string;
  change_type: string;
  title: string;
  reason: string;
  status: ChangeStatus;
  diff_text: string;
  base_document_id: string | null;
  base_version_id: string | null;
  base_content: string | null;
  new_content: string | null;
  base_object_key: string | null;
  new_object_key: string | null;
  diff_object_key: string | null;
  base_content_hash: string | null;
  new_content_hash: string | null;
  diff_content_hash: string | null;
  author_type: string;
  author_name: string;
  created_at: string;
  updated_at: string;
};

export type ApprovalInput = {
  id: string;
  tenantId: string;
  projectId: string;
  changeRequestId: string;
  reviewerType: string;
  reviewerName: string;
  decision: "approved" | "rejected";
  comment: string | null;
  createdAt: string;
};

export class ApprovalRepository {
  constructor(private readonly db: D1Database) {}

  async createChangeRequest(input: ChangeRequestInput): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO change_requests
           (id, tenant_id, project_id, target_path, change_type, title, reason, status, diff_text,
            base_document_id, base_version_id, base_content, new_content,
            base_object_key, new_object_key, diff_object_key, base_content_hash, new_content_hash, diff_content_hash,
            author_type, author_name, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22, ?23)`
      )
      .bind(
        input.id,
        input.tenantId,
        input.projectId,
        input.targetPath,
        input.changeType,
        input.title,
        input.reason,
        input.status,
        input.diffText,
        input.baseDocumentId,
        input.baseVersionId,
        input.baseContent,
        input.newContent,
        input.baseObjectKey ?? null,
        input.newObjectKey ?? null,
        input.diffObjectKey ?? null,
        input.baseContentHash ?? null,
        input.newContentHash ?? null,
        input.diffContentHash ?? null,
        input.authorType,
        input.authorName,
        input.createdAt,
        input.updatedAt
      )
      .run();
  }

  async getChangeRequestById(id: string): Promise<ChangeRequestRow | null> {
    return this.db.prepare("SELECT * FROM change_requests WHERE id = ?1").bind(id).first<ChangeRequestRow>();
  }

  async listPendingChanges(tenantId: string, projectId: string): Promise<ChangeRequestRow[]> {
    const result = await this.db
      .prepare(
        `SELECT * FROM change_requests
         WHERE tenant_id = ?1 AND project_id = ?2 AND status = 'proposed'
         ORDER BY created_at DESC`
      )
      .bind(tenantId, projectId)
      .all<ChangeRequestRow>();
    return result.results;
  }

  async updateChangeStatus(id: string, status: ChangeStatus, updatedAt: string): Promise<void> {
    await this.db
      .prepare("UPDATE change_requests SET status = ?1, updated_at = ?2 WHERE id = ?3")
      .bind(status, updatedAt, id)
      .run();
  }

  async createApproval(input: ApprovalInput): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO approvals
           (id, tenant_id, project_id, change_request_id, approver_type, approver_name, status, note,
            reviewer_type, reviewer_name, decision, comment, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?5, ?6, ?9, ?10, ?11, ?11)`
      )
      .bind(
        input.id,
        input.tenantId,
        input.projectId,
        input.changeRequestId,
        input.reviewerType,
        input.reviewerName,
        input.decision,
        input.comment,
        input.decision,
        input.comment,
        input.createdAt
      )
      .run();
  }
}
