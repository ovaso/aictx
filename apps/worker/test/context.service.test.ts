import { describe, expect, it } from "vitest";
import { ContextService } from "../src/modules/context/context.service";

function serviceWith(options: {
  cached?: unknown;
  r2?: string | null;
  legacy?: string;
}) {
  const repository = {
    async getDocumentWithLatestVersion() {
      return {
        document: { id: "doc", project_id: "short-link-system" },
        version: {
          id: "ver_1",
          object_key: "objects/doc.md",
          content_hash: "hash",
          body: options.legacy ?? "legacy body"
        }
      };
    }
  };
  const cache = {
    async getLatestDocument() {
      return options.cached ?? null;
    },
    async putBundle() {
      return undefined;
    }
  };
  const storage = {
    reads: 0,
    async getText() {
      this.reads += 1;
      return options.r2 ?? null;
    }
  };
  return {
    storage,
    service: new ContextService(repository as never, cache as never, storage as never)
  };
}

describe("ContextService document content", () => {
  it("prefers KV latest cache", async () => {
    const { service, storage } = serviceWith({
      cached: {
        document_id: "doc",
        version_id: "ver_cache",
        object_key: "objects/cache.md",
        content_hash: "hash",
        body: "cached body"
      },
      r2: "r2 body"
    });

    await expect(service.getDocumentContent("short-link-system", "doc")).resolves.toMatchObject({
      content: "cached body"
    });
    expect(storage.reads).toBe(0);
  });

  it("falls back to R2 then legacy body", async () => {
    await expect(serviceWith({ r2: "r2 body" }).service.getDocumentContent("short-link-system", "doc")).resolves.toMatchObject({
      content: "r2 body"
    });
    await expect(
      serviceWith({ r2: null, legacy: "legacy body" }).service.getDocumentContent("short-link-system", "doc")
    ).resolves.toMatchObject({
      content: "legacy body"
    });
  });
});
