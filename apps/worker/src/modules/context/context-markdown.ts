import type { ChunkInput, DocumentInput } from "./context.types";

export type ParsedWorkerMarkdown = {
  frontmatter: Record<string, unknown>;
  body: string;
  raw: string;
};

function parseScalar(value: string): string | number {
  const trimmed = value.trim();
  const numeric = Number(trimmed);
  if (trimmed.length > 0 && Number.isFinite(numeric) && String(numeric) === trimmed) {
    return numeric;
  }
  return trimmed.replace(/^["']|["']$/g, "");
}

function parseFrontmatterBlock(block: string): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  const lines = block.split(/\r?\n/);
  let currentListKey: string | null = null;

  for (const line of lines) {
    const listMatch = line.match(/^\s*-\s+(.+)$/);
    if (listMatch && currentListKey) {
      const existing = result[currentListKey];
      const list = Array.isArray(existing) ? existing : [];
      list.push(parseScalar(listMatch[1] ?? ""));
      result[currentListKey] = list;
      continue;
    }

    const keyValueMatch = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!keyValueMatch) {
      continue;
    }

    const key = keyValueMatch[1] ?? "";
    const value = keyValueMatch[2] ?? "";
    if (value.trim().length === 0) {
      currentListKey = key;
      result[key] = [];
      continue;
    }

    currentListKey = null;
    result[key] = parseScalar(value);
  }

  return result;
}

export function parseWorkerMarkdown(input: string): ParsedWorkerMarkdown {
  const match = input.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    throw new Error("Markdown document is missing YAML frontmatter");
  }

  return {
    frontmatter: parseFrontmatterBlock(match[1] ?? ""),
    body: (match[2] ?? "").trim(),
    raw: input
  };
}

function firstTitle(body: string): string | null {
  return body.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? null;
}

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function chunkWorkerMarkdown(body: string, documentId: string): ChunkInput[] {
  const trimmed = body.trim();
  if (!trimmed) {
    return [];
  }

  const sections = trimmed
    .split(/(?=^##\s+)/m)
    .map((section) => section.trim())
    .filter((section) => section.startsWith("## "));
  const source = sections.length > 0 ? sections : [trimmed];

  return source.map((content, ordinal) => ({
    id: `${documentId}:${ordinal}`,
    heading: content.match(/^##\s+(.+)$/m)?.[1] ?? null,
    content,
    ordinal,
    token_estimate: estimateTokens(content)
  }));
}

export function documentInputFromMarkdown(path: string, content: string): DocumentInput {
  const parsed = parseWorkerMarkdown(content);
  const frontmatter = parsed.frontmatter;
  const id = typeof frontmatter["id"] === "string" ? frontmatter["id"] : "";
  const title = typeof frontmatter["title"] === "string" ? frontmatter["title"] : firstTitle(parsed.body) ?? id;
  const tags = Array.isArray(frontmatter["tags"])
    ? frontmatter["tags"].filter((tag): tag is string => typeof tag === "string")
    : [];

  return {
    path,
    frontmatter: {
      id,
      kind: frontmatter["kind"] as DocumentInput["frontmatter"]["kind"],
      project: typeof frontmatter["project"] === "string" ? frontmatter["project"] : "",
      priority: typeof frontmatter["priority"] === "number" ? frontmatter["priority"] : Number(frontmatter["priority"] ?? 0),
      visibility: frontmatter["visibility"] as DocumentInput["frontmatter"]["visibility"],
      title,
      tags,
      status: typeof frontmatter["status"] === "string" ? frontmatter["status"] : "active"
    },
    body: parsed.body,
    raw: parsed.raw,
    chunks: chunkWorkerMarkdown(parsed.body, id)
  };
}
