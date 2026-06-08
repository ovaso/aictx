import { chunkMarkdown, type MarkdownChunk } from "./chunker.js";
import { parseMarkdownDocument, type ParsedMarkdownDocument } from "./frontmatter.js";

export type ParsedContextMarkdown = ParsedMarkdownDocument & {
  chunks: MarkdownChunk[];
};

export function parseContextMarkdown(input: string): ParsedContextMarkdown {
  const parsed = parseMarkdownDocument(input);
  return {
    ...parsed,
    chunks: chunkMarkdown(parsed.body)
  };
}
