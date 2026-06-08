export type ProjectInput = {
  id: string;
  name: string;
  description?: string | undefined;
  default_visibility?: "public" | "project" | "private" | undefined;
};

export type DocumentInput = {
  path: string;
  frontmatter: {
    id: string;
    kind: "constraint" | "spec" | "decision" | "knowledge" | "runbook" | "preference";
    project: string;
    priority: number;
    visibility: "public" | "project" | "private";
    title?: string | undefined;
    tags: string[];
    status: string;
  };
  body: string;
  raw: string;
  chunks: ChunkInput[];
};

export type ChunkInput = {
  id: string;
  heading: string | null;
  content: string;
  ordinal: number;
  token_estimate: number;
};

export type DocumentRow = {
  id: string;
  tenant_id: string;
  project_id: string;
  kind: string;
  path: string;
  title: string;
  status: string;
  visibility: string;
  priority: number;
  tags_json: string;
  created_at: string;
  updated_at: string;
};

export type ChunkSearchRow = {
  document_id: string;
  chunk_id: string;
  kind: string;
  title: string;
  path: string;
  priority: number;
  tags_json: string;
  content: string;
  heading: string | null;
  token_estimate: number;
};

export type ContextItem = {
  document_id: string;
  chunk_id: string;
  kind: string;
  title: string;
  path: string;
  content: string;
  priority: number;
  token_estimate: number;
};

export type SearchResult = {
  document_id: string;
  chunk_id: string;
  kind: string;
  title: string;
  path: string;
  score: number;
  snippet: string;
};
