import type { ChunkInput, ChunkSearchRow, DocumentRow, ProjectInput } from "./context.types";

export type DocumentVersionInput = {
  id: string;
  tenantId: string;
  projectId: string;
  documentId: string;
  contentHash: string;
  body: string;
  frontmatter: Record<string, unknown>;
  createdAt: string;
  source?: string | undefined;
  changeRequestId?: string | null | undefined;
  objectKey?: string | null | undefined;
  sizeBytes?: number | null | undefined;
  sourceKind?: string | null | undefined;
  sourcePath?: string | null | undefined;
};

export type DocumentVersionRow = {
  id: string;
  tenant_id: string;
  project_id: string;
  document_id: string;
  version: number;
  version_number: number | null;
  content_hash: string;
  body: string;
  frontmatter_json: string;
  source: string | null;
  source_kind: string | null;
  source_path: string | null;
  change_request_id: string | null;
  object_key: string | null;
  size_bytes: number | null;
  created_at: string;
  updated_at: string;
};

export type DocumentWithLatestVersion = {
  document: DocumentRow;
  version: DocumentVersionRow | null;
};

export class ContextRepository {
  constructor(private readonly db: D1Database) {}

  async upsertProject(tenantId: string, project: ProjectInput, now: string): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO projects (id, tenant_id, name, description, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?5)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           description = excluded.description,
           updated_at = excluded.updated_at`
      )
      .bind(project.id, tenantId, project.name, project.description ?? null, now)
      .run();
  }

  async ensureTenant(tenantId: string, now: string): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO tenants (id, name, created_at, updated_at)
         VALUES (?1, ?1, ?2, ?2)
         ON CONFLICT(id) DO UPDATE SET updated_at = excluded.updated_at`
      )
      .bind(tenantId, now)
      .run();
  }

  async upsertDocument(document: DocumentRow): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO documents
           (id, tenant_id, project_id, kind, path, title, status, visibility, priority, tags_json, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
         ON CONFLICT(id) DO UPDATE SET
           kind = excluded.kind,
           path = excluded.path,
           title = excluded.title,
           status = excluded.status,
           visibility = excluded.visibility,
           priority = excluded.priority,
           tags_json = excluded.tags_json,
           updated_at = excluded.updated_at`
      )
      .bind(
        document.id,
        document.tenant_id,
        document.project_id,
        document.kind,
        document.path,
        document.title,
        document.status,
        document.visibility,
        document.priority,
        document.tags_json,
        document.created_at,
        document.updated_at
      )
      .run();
  }

  async insertDocumentVersion(version: DocumentVersionInput): Promise<void> {
    const latestVersion = await this.db
      .prepare("SELECT COALESCE(MAX(version), 0) AS version FROM document_versions WHERE document_id = ?1")
      .bind(version.documentId)
      .first<{ version: number }>();

    await this.db
      .prepare(
        `INSERT INTO document_versions
           (id, tenant_id, project_id, document_id, version, version_number, content_hash, body, frontmatter_json,
            source, change_request_id, object_key, size_bytes, source_kind, source_path, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?15)`
      )
      .bind(
        version.id,
        version.tenantId,
        version.projectId,
        version.documentId,
        (latestVersion?.version ?? 0) + 1,
        version.contentHash,
        version.body,
        JSON.stringify(version.frontmatter),
        version.source ?? "ingest",
        version.changeRequestId ?? null,
        version.objectKey ?? null,
        version.sizeBytes ?? null,
        version.sourceKind ?? version.source ?? "ingest",
        version.sourcePath ?? null,
        version.createdAt
      )
      .run();
  }

  async getLatestDocumentVersion(documentId: string): Promise<DocumentVersionRow | null> {
    return this.db
      .prepare(
        `SELECT * FROM document_versions
         WHERE document_id = ?1
         ORDER BY version DESC, created_at DESC
         LIMIT 1`
      )
      .bind(documentId)
      .first<DocumentVersionRow>();
  }

  async applyDocumentVersion(version: DocumentVersionInput): Promise<void> {
    await this.insertDocumentVersion({
      ...version,
      source: version.source ?? "change_request"
    });
  }

  async markDocumentDeleted(documentId: string, updatedAt: string): Promise<void> {
    await this.db
      .prepare("UPDATE documents SET status = 'deleted', updated_at = ?1 WHERE id = ?2")
      .bind(updatedAt, documentId)
      .run();
  }

  async getDocumentWithLatestVersion(documentId: string): Promise<DocumentWithLatestVersion | null> {
    const document = await this.getDocumentById(documentId);
    if (!document) {
      return null;
    }

    return {
      document,
      version: await this.getLatestDocumentVersion(documentId)
    };
  }

  async replaceChunks(
    tenantId: string,
    projectId: string,
    documentId: string,
    versionId: string,
    chunks: ChunkInput[],
    now: string
  ): Promise<void> {
    await this.db.prepare("DELETE FROM chunks WHERE document_id = ?1").bind(documentId).run();

    for (const chunk of chunks) {
      await this.db
        .prepare(
          `INSERT INTO chunks
             (id, tenant_id, project_id, document_id, document_version_id, chunk_index, title, content, created_at, updated_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?9)`
        )
        .bind(chunk.id, tenantId, projectId, documentId, versionId, chunk.ordinal, chunk.heading, chunk.content, now)
        .run();
    }
  }

  async getDocumentById(id: string): Promise<DocumentRow | null> {
    return this.db.prepare("SELECT * FROM documents WHERE id = ?1").bind(id).first<DocumentRow>();
  }

  async searchDocumentsByKeyword(projectId: string, query: string): Promise<DocumentRow[]> {
    const pattern = `%${query.toLowerCase()}%`;
    const result = await this.db
      .prepare(
        `SELECT * FROM documents
         WHERE project_id = ?1
           AND status = 'active'
           AND (LOWER(title) LIKE ?2 OR LOWER(tags_json) LIKE ?2 OR LOWER(kind) LIKE ?2)
         ORDER BY priority DESC, updated_at DESC`
      )
      .bind(projectId, pattern)
      .all<DocumentRow>();
    return result.results;
  }

  async findChunksByKeyword(projectId: string, query: string, limit: number): Promise<ChunkSearchRow[]> {
    const pattern = `%${query.toLowerCase()}%`;
    const result = await this.db
      .prepare(
        `SELECT
           d.id AS document_id,
           c.id AS chunk_id,
           d.kind,
           d.title,
           d.path,
           d.priority,
           d.tags_json,
           c.content,
           c.title AS heading,
           CAST((LENGTH(c.content) + 3) / 4 AS INTEGER) AS token_estimate
         FROM chunks c
         JOIN documents d ON d.id = c.document_id
         WHERE c.project_id = ?1
           AND d.status = 'active'
           AND (LOWER(c.content) LIKE ?2 OR LOWER(c.title) LIKE ?2 OR LOWER(d.title) LIKE ?2 OR LOWER(d.tags_json) LIKE ?2)
         ORDER BY d.priority DESC, c.chunk_index ASC
         LIMIT ?3`
      )
      .bind(projectId, pattern, limit)
      .all<ChunkSearchRow>();
    return result.results;
  }

  async findHardRules(projectId: string): Promise<ChunkSearchRow[]> {
    return this.findChunksByKind(projectId, "constraint");
  }

  async findProjectDocuments(projectId: string): Promise<DocumentRow[]> {
    const result = await this.db
      .prepare("SELECT * FROM documents WHERE project_id = ?1 ORDER BY priority DESC, path ASC")
      .bind(projectId)
      .all<DocumentRow>();
    return result.results;
  }

  async findProjectDocumentsWithLatestVersion(projectId: string): Promise<
    Array<{
      document: DocumentRow;
      latest_version: DocumentVersionRow | null;
    }>
  > {
    const documents = await this.findProjectDocuments(projectId);
    return Promise.all(
      documents.map(async (document) => ({
        document,
        latest_version: await this.getLatestDocumentVersion(document.id)
      }))
    );
  }

  async findChunksByKind(projectId: string, kind: string): Promise<ChunkSearchRow[]> {
    const result = await this.db
      .prepare(
        `SELECT
           d.id AS document_id,
           c.id AS chunk_id,
           d.kind,
           d.title,
           d.path,
           d.priority,
           d.tags_json,
           c.content,
           c.title AS heading,
           CAST((LENGTH(c.content) + 3) / 4 AS INTEGER) AS token_estimate
         FROM chunks c
         JOIN documents d ON d.id = c.document_id
         WHERE c.project_id = ?1 AND d.kind = ?2 AND d.status = 'active'
         ORDER BY d.priority DESC, c.chunk_index ASC`
      )
      .bind(projectId, kind)
      .all<ChunkSearchRow>();
    return result.results;
  }

  async getProjectStats(projectId: string): Promise<{
    project_id: string;
    documents: number;
    chunks: number;
    change_requests: number;
    constraints: number;
    specs: number;
    decisions: number;
    knowledge: number;
  }> {
    const documents = await this.db
      .prepare(
        `SELECT
           COUNT(*) AS documents,
           SUM(CASE WHEN kind = 'constraint' THEN 1 ELSE 0 END) AS constraints,
           SUM(CASE WHEN kind = 'spec' THEN 1 ELSE 0 END) AS specs,
           SUM(CASE WHEN kind = 'decision' THEN 1 ELSE 0 END) AS decisions,
           SUM(CASE WHEN kind = 'knowledge' THEN 1 ELSE 0 END) AS knowledge
         FROM documents
         WHERE project_id = ?1`
      )
      .bind(projectId)
      .first<{ documents: number; constraints: number; specs: number; decisions: number; knowledge: number }>();

    const chunks = await this.db
      .prepare("SELECT COUNT(*) AS chunks FROM chunks WHERE project_id = ?1")
      .bind(projectId)
      .first<{ chunks: number }>();
    const changeRequests = await this.db
      .prepare("SELECT COUNT(*) AS change_requests FROM change_requests WHERE project_id = ?1")
      .bind(projectId)
      .first<{ change_requests: number }>();

    return {
      project_id: projectId,
      documents: documents?.documents ?? 0,
      chunks: chunks?.chunks ?? 0,
      change_requests: changeRequests?.change_requests ?? 0,
      constraints: documents?.constraints ?? 0,
      specs: documents?.specs ?? 0,
      decisions: documents?.decisions ?? 0,
      knowledge: documents?.knowledge ?? 0
    };
  }
}
