import { buildDocumentVersionObjectKey, buildIngestManifestObjectKey, sha256Text } from "@aictx/core";
import { ContextDocumentSchema } from "@aictx/schema";
import { z } from "zod";
import { AuditService } from "../audit/audit.service";
import { ContextCache } from "../context/context-cache";
import { ContextRepository } from "../context/context.repository";
import type { DocumentInput, ProjectInput } from "../context/context.types";
import { ObjectStorageService } from "../storage/object-storage.service";

export const IngestRepositoryInputSchema = z.object({
  tenant_id: z.string().min(1),
  rootDir: z.string().optional(),
  project: z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    description: z.string().optional(),
    default_visibility: z.enum(["public", "project", "private"]).optional()
  }),
  documents: z.array(
    z.object({
      path: z.string().min(1),
      frontmatter: z.object({
        id: z.string().min(1),
        kind: z.enum(["constraint", "spec", "decision", "knowledge", "runbook", "preference"]),
        project: z.string().min(1),
        priority: z.number().int(),
        visibility: z.enum(["public", "project", "private"]),
        title: z.string().min(1).optional(),
        tags: z.array(z.string()).default([]),
        status: z.string().min(1).default("active")
      }),
      body: z.string(),
      raw: z.string(),
      chunks: z.array(
        z.object({
          id: z.string().min(1),
          heading: z.string().nullable(),
          content: z.string(),
          ordinal: z.number().int(),
          token_estimate: z.number().int()
        })
      )
    })
  )
});

export type IngestRepositoryInput = z.infer<typeof IngestRepositoryInputSchema>;

export type IngestSummary = {
  project_id: string;
  ingest_id: string;
  documents_total: number;
  documents_inserted: number;
  chunks_total: number;
  errors: string[];
};

export class IngestService {
  constructor(
    private readonly repository: ContextRepository,
    private readonly cache: ContextCache,
    private readonly storage: ObjectStorageService,
    private readonly audit: AuditService
  ) {}

  async ingestRepository(rawInput: unknown): Promise<IngestSummary> {
    const input = IngestRepositoryInputSchema.parse(rawInput);
    const now = new Date().toISOString();
    const ingestId = `ing_${crypto.randomUUID()}`;
    await this.repository.ensureTenant(input.tenant_id, now);
    await this.ingestProject(input.tenant_id, input.project, now);

    let documentsInserted = 0;
    let chunksTotal = 0;
    const errors: string[] = [];

    for (const document of input.documents) {
      try {
        chunksTotal += document.chunks.length;
        await this.ingestDocument(input.tenant_id, input.project.id, document, now);
        documentsInserted += 1;
      } catch (error) {
        errors.push(`${document.path}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    await this.storage.putText(
      buildIngestManifestObjectKey({
        tenantId: input.tenant_id,
        projectId: input.project.id,
        ingestId
      }),
      JSON.stringify(
        {
          ingest_id: ingestId,
          project_id: input.project.id,
          documents_total: input.documents.length,
          documents_inserted: documentsInserted,
          chunks_total: chunksTotal,
          errors
        },
        null,
        2
      ),
      {
        "content-type": "application/json; charset=utf-8",
        tenant_id: input.tenant_id,
        project_id: input.project.id,
        content_hash: await sha256Text(JSON.stringify(input))
      }
    );

    return {
      project_id: input.project.id,
      ingest_id: ingestId,
      documents_total: input.documents.length,
      documents_inserted: documentsInserted,
      chunks_total: chunksTotal,
      errors
    };
  }

  async ingestProject(tenantId: string, project: ProjectInput, now: string): Promise<void> {
    await this.repository.upsertProject(tenantId, project, now);
  }

  async ingestDocument(tenantId: string, projectId: string, document: DocumentInput, now: string): Promise<void> {
    const title = document.frontmatter.title ?? document.frontmatter.id;
    ContextDocumentSchema.parse({
      id: document.frontmatter.id,
      tenantId,
      projectId,
      kind: document.frontmatter.kind,
      path: document.path,
      title,
      status: document.frontmatter.status,
      visibility: document.frontmatter.visibility,
      priority: document.frontmatter.priority,
      tags: document.frontmatter.tags,
      createdAt: now,
      updatedAt: now
    });

    await this.repository.upsertDocument({
      id: document.frontmatter.id,
      tenant_id: tenantId,
      project_id: projectId,
      kind: document.frontmatter.kind,
      path: document.path,
      title,
      status: document.frontmatter.status,
      visibility: document.frontmatter.visibility,
      priority: document.frontmatter.priority,
      tags_json: JSON.stringify(document.frontmatter.tags),
      created_at: now,
      updated_at: now
    });

    const versionId = `ver_${crypto.randomUUID()}`;
    const hash = await sha256Text(document.raw);
    const objectKey = buildDocumentVersionObjectKey({
      tenantId,
      projectId,
      documentId: document.frontmatter.id,
      versionId
    });
    const put = await this.storage.putText(objectKey, document.raw, {
      "content-type": "text/markdown; charset=utf-8",
      tenant_id: tenantId,
      project_id: projectId,
      document_id: document.frontmatter.id,
      content_hash: hash
    });
    await this.repository.insertDocumentVersion({
      id: versionId,
      tenantId,
      projectId,
      documentId: document.frontmatter.id,
      contentHash: hash,
      body: document.body,
      frontmatter: document.frontmatter,
      createdAt: now,
      source: "ingest",
      sourceKind: "ingest",
      sourcePath: document.path,
      objectKey,
      sizeBytes: put.size_bytes
    });
    await this.repository.replaceChunks(tenantId, projectId, document.frontmatter.id, versionId, document.chunks, now);
    await this.cache.putLatestDocument(projectId, versionId, document, now, {
      objectKey,
      contentHash: hash
    });
    await this.audit.record({
      tenantId,
      projectId,
      subjectType: "system",
      subjectName: "aictx-worker",
      action: "document.ingested",
      resourceType: "document",
      resourceId: document.frontmatter.id,
      metadata: {
        document_id: document.frontmatter.id,
        object_key: objectKey,
        content_hash: hash,
        size_bytes: put.size_bytes
      }
    });
  }
}
