export type AuditEventInput = {
  id: string;
  tenantId: string;
  projectId: string | null;
  subjectType: string;
  subjectName: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
};

export type AuditEventRow = {
  id: string;
  tenant_id: string;
  project_id: string | null;
  subject_type: string;
  subject_name: string;
  action: string;
  resource_type: string;
  resource_id: string | null;
  metadata_json: string;
  created_at: string;
};

export class AuditRepository {
  constructor(private readonly db: D1Database) {}

  async createAuditEvent(input: AuditEventInput): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO audit_events
           (id, tenant_id, project_id, subject_type, subject_name, action, resource_type, resource_id, metadata_json, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)`
      )
      .bind(
        input.id,
        input.tenantId,
        input.projectId,
        input.subjectType,
        input.subjectName,
        input.action,
        input.resourceType,
        input.resourceId,
        JSON.stringify(input.metadata),
        input.createdAt
      )
      .run();
  }

  async listAuditEvents(tenantId: string, projectId: string): Promise<AuditEventRow[]> {
    const result = await this.db
      .prepare(
        `SELECT * FROM audit_events
         WHERE tenant_id = ?1 AND project_id = ?2
         ORDER BY created_at DESC
         LIMIT 100`
      )
      .bind(tenantId, projectId)
      .all<AuditEventRow>();
    return result.results;
  }
}
