import matter from "gray-matter";

export type ParsedMarkdownDocument = {
  frontmatter: Record<string, unknown>;
  body: string;
  raw: string;
};

export function parseMarkdownDocument(input: string): ParsedMarkdownDocument {
  const parsed = matter(input);
  return {
    frontmatter: parsed.data,
    body: parsed.content.trim(),
    raw: input
  };
}
