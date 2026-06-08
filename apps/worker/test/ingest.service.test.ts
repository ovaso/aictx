import { describe, expect, it } from "vitest";
import { IngestService } from "../src/modules/ingest/ingest.service";

const document = {
  path: "knowledge/r2.md",
  frontmatter: {
    id: "shortlink.knowledge.r2",
    kind: "knowledge" as const,
    project: "short-link-system",
    priority: 10,
    visibility: "project" as const,
    title: "R2",
    tags: [],
    status: "active"
  },
  body: "# R2\n\n## Store\n\nRaw markdown lives in R2.",
  raw: `---
id: shortlink.knowledge.r2
kind: knowledge
project: short-link-system
priority: 10
visibility: project
---

# R2

## Store

Raw markdown lives in R2.`,
  chunks: [
    {
      id: "shortlink.knowledge.r2:0",
      heading: "Store",
      content: "## Store\n\nRaw markdown lives in R2.",
      ordinal: 0,
      token_estimate: 9
    }
  ]
};

describe("IngestService", () => {
  it("writes raw markdown to R2 and saves object metadata", async () => {
    const repository = {
      ensureTenant: async () => undefined,
      upsertProject: async () => undefined,
      upsertDocument: async () => undefined,
      versions: [] as Array<{ objectKey?: string | null; contentHash: string; sizeBytes?: number | null }>,
      async insertDocumentVersion(version: { objectKey?: string | null; contentHash: string; sizeBytes?: number | null }) {
        this.versions.push(version);
      },
      async replaceChunks() {
        return undefined;
      }
    };
    const cache = {
      latest: null as unknown,
      async putLatestDocument(_projectId: string, _versionId: string, _document: unknown, _updatedAt: string, object: unknown) {
        this.latest = object;
      }
    };
    const storage = {
      puts: [] as Array<{ key: string; content: string }>,
      async putText(key: string, content: string) {
        this.puts.push({ key, content });
        return { key, size_bytes: new TextEncoder().encode(content).byteLength };
      }
    };
    const audit = {
      actions: [] as string[],
      async record(input: { action: string }) {
        this.actions.push(input.action);
      }
    };

    const service = new IngestService(repository as never, cache as never, storage as never, audit as never);
    const summary = await service.ingestRepository({
      tenant_id: "local",
      project: { id: "short-link-system", name: "Short Link System" },
      documents: [document]
    });

    expect(summary.documents_inserted).toBe(1);
    expect(storage.puts.some((put) => put.key.includes("/documents/shortlink.knowledge.r2/versions/"))).toBe(true);
    expect(repository.versions[0]?.objectKey).toContain("/documents/shortlink.knowledge.r2/versions/");
    expect(repository.versions[0]?.contentHash).toHaveLength(64);
    expect(repository.versions[0]?.sizeBytes).toBeGreaterThan(0);
    expect(audit.actions).toContain("document.ingested");
  });
});
