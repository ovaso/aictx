export type MarkdownChunk = {
  id: string;
  heading: string | null;
  content: string;
  ordinal: number;
  token_estimate: number;
};

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

function createChunk(documentId: string, ordinal: number, content: string, heading: string | null): MarkdownChunk {
  return {
    id: `${documentId}:${ordinal}`,
    heading,
    content,
    ordinal,
    token_estimate: estimateTokens(content)
  };
}

export function chunkMarkdownDocument(input: string, documentId = "doc", maxLength = 1200): MarkdownChunk[] {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return [];
  }

  const secondLevelSections = trimmed
    .split(/(?=^##\s+)/m)
    .map((section) => section.trim())
    .filter((section) => section.length > 0 && section.startsWith("## "));

  if (secondLevelSections.length > 0) {
    return secondLevelSections.map((section, index) => {
      const heading = section.match(/^##\s+(.+)$/m)?.[1] ?? null;
      return createChunk(documentId, index, section, heading);
    });
  }

  const chunks: MarkdownChunk[] = [];
  for (let offset = 0; offset < trimmed.length; offset += maxLength) {
    chunks.push(createChunk(documentId, chunks.length, trimmed.slice(offset, offset + maxLength).trim(), null));
  }
  return chunks;
}

export function chunkMarkdown(input: string, maxLength = 1200): MarkdownChunk[] {
  return chunkMarkdownDocument(input, "doc", maxLength);
}
