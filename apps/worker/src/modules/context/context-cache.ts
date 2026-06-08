import type { DocumentInput } from "./context.types";

export type CachedDocumentBody = {
  document_id: string;
  project_id: string;
  version_id: string;
  object_key?: string | null;
  content_hash?: string | null;
  path: string;
  title: string;
  kind: string;
  body: string;
  frontmatter: Record<string, unknown>;
  updated_at: string;
};

export class ContextCache {
  constructor(private readonly kv: KVNamespace) {}

  async putLatestDocument(
    projectId: string,
    versionId: string,
    document: DocumentInput,
    updatedAt: string,
    object?: { objectKey?: string | null; contentHash?: string | null } | undefined
  ): Promise<void> {
    const value: CachedDocumentBody = {
      document_id: document.frontmatter.id,
      project_id: projectId,
      version_id: versionId,
      object_key: object?.objectKey ?? null,
      content_hash: object?.contentHash ?? null,
      path: document.path,
      title: document.frontmatter.title ?? document.frontmatter.id,
      kind: document.frontmatter.kind,
      body: document.body,
      frontmatter: document.frontmatter,
      updated_at: updatedAt
    };

    await this.kv.put(`doc:${projectId}:${document.frontmatter.id}:latest`, JSON.stringify(value));
  }

  async getLatestDocument(projectId: string, documentId: string): Promise<CachedDocumentBody | null> {
    const value = await this.kv.get(`doc:${projectId}:${documentId}:latest`);
    if (!value) {
      return null;
    }
    return JSON.parse(value) as CachedDocumentBody;
  }

  async putBundle(projectId: string, contextBundleId: string, value: unknown): Promise<void> {
    await this.kv.put(`bundle:${projectId}:${contextBundleId}`, JSON.stringify(value));
  }
}
