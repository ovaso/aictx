import { AuditRepository } from "./audit.repository";

export class AuditService {
  constructor(private readonly repository: AuditRepository) {}

  async record(input: {
    tenantId: string;
    projectId: string | null;
    subjectType: string;
    subjectName: string;
    action: string;
    resourceType: string;
    resourceId: string | null;
    metadata: Record<string, unknown>;
  }): Promise<void> {
    await this.repository.createAuditEvent({
      id: `aud_${crypto.randomUUID()}`,
      createdAt: new Date().toISOString(),
      ...input
    });
  }
}
