import { ContextCache } from "./context-cache";
import { ContextRepository } from "./context.repository";
import { fitContextItems, orderContextItems, toContextItem, toSearchResult } from "./context-ranking";
import type { ContextItem, SearchResult } from "./context.types";
import { ObjectStorageService } from "../storage/object-storage.service";

export type ContextSearchInput = {
  tenant_id: string;
  project_id: string;
  query: string;
  limit?: number | undefined;
};

export type ContextResolveInput = {
  tenant_id: string;
  project_id: string;
  agent?: string | undefined;
  task: string;
  files?: string[] | undefined;
  token_budget?: number | undefined;
};

export type ContextResolveResponse = {
  context_bundle_id: string;
  project_id: string;
  token_budget: number;
  rules: ContextItem[];
  specs: ContextItem[];
  decisions: ContextItem[];
  knowledge: ContextItem[];
  warnings: string[];
};

async function shortHash(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(digest)]
    .slice(0, 8)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function groupResolveItems(items: ContextItem[]): Pick<
  ContextResolveResponse,
  "rules" | "specs" | "decisions" | "knowledge"
> {
  return {
    rules: items.filter((item) => item.kind === "constraint"),
    specs: items.filter((item) => item.kind === "spec"),
    decisions: items.filter((item) => item.kind === "decision"),
    knowledge: items.filter((item) => item.kind === "knowledge")
  };
}

export class ContextService {
  constructor(
    private readonly repository: ContextRepository,
    private readonly cache: ContextCache,
    private readonly storage: ObjectStorageService
  ) {}

  async search(input: ContextSearchInput): Promise<{ results: SearchResult[] }> {
    const queryTerms = input.query
      .split(/\s+/)
      .map((term) => term.trim())
      .filter((term) => term.length > 0);
    const rowsByTerm = await Promise.all(
      queryTerms.map((term) => this.repository.findChunksByKeyword(input.project_id, term, input.limit ?? 10))
    );
    const rows = [...new Map(rowsByTerm.flat().map((row) => [row.chunk_id, row])).values()];
    const results = rows
      .map((row) => toSearchResult(row, input.query))
      .sort((left, right) => right.score - left.score)
      .slice(0, input.limit ?? 10);
    return { results };
  }

  async resolve(input: ContextResolveInput): Promise<ContextResolveResponse> {
    const tokenBudget = input.token_budget ?? 8000;
    const byKind = await Promise.all([
      this.repository.findHardRules(input.project_id),
      this.repository.findChunksByKind(input.project_id, "spec"),
      this.repository.findChunksByKind(input.project_id, "decision"),
      this.repository.findChunksByKind(input.project_id, "knowledge")
    ]);
    const items = byKind.flat().map(toContextItem);
    const selected = fitContextItems(orderContextItems(items, input.task), tokenBudget);
    const contextBundleId = `ctx_${input.project_id}_${await shortHash(`${input.task}:${Date.now()}`)}`;
    const response: ContextResolveResponse = {
      context_bundle_id: contextBundleId,
      project_id: input.project_id,
      token_budget: tokenBudget,
      ...groupResolveItems(selected),
      warnings: []
    };

    await this.cache.putBundle(input.project_id, contextBundleId, response);
    return response;
  }

  async getDocumentContent(projectId: string, documentId: string): Promise<{
    document_id: string;
    version_id: string;
    object_key: string | null;
    content_hash: string | null;
    content: string;
  } | null> {
    const cached = await this.cache.getLatestDocument(projectId, documentId);
    if (cached) {
      return {
        document_id: cached.document_id,
        version_id: cached.version_id,
        object_key: cached.object_key ?? null,
        content_hash: cached.content_hash ?? null,
        content: cached.body
      };
    }

    const record = await this.repository.getDocumentWithLatestVersion(documentId);
    if (!record || record.document.project_id !== projectId || !record.version) {
      return null;
    }

    if (record.version.object_key) {
      const content = await this.storage.getText(record.version.object_key);
      if (content !== null) {
        return {
          document_id: documentId,
          version_id: record.version.id,
          object_key: record.version.object_key,
          content_hash: record.version.content_hash,
          content
        };
      }
    }

    return {
      document_id: documentId,
      version_id: record.version.id,
      object_key: record.version.object_key,
      content_hash: record.version.content_hash,
      content: record.version.body
    };
  }
}
