import { describe, expect, it } from "vitest";
import { fitContextItems, orderContextItems, scoreSearchRow } from "../src/modules/context/context-ranking";
import type { ChunkSearchRow, ContextItem } from "../src/modules/context/context.types";

function row(overrides: Partial<ChunkSearchRow>): ChunkSearchRow {
  return {
    document_id: "doc",
    chunk_id: "chunk",
    kind: "spec",
    title: "Architecture",
    path: "specs/architecture.md",
    priority: 50,
    tags_json: "[]",
    content: "Elasticsearch ILM stores access logs.",
    heading: "Analytics",
    token_estimate: 10,
    ...overrides
  };
}

describe("context ranking", () => {
  it("scores title, tags, content, constraints, and priority", () => {
    const score = scoreSearchRow(
      row({
        kind: "constraint",
        title: "Elasticsearch rules",
        tags_json: JSON.stringify(["ilm"]),
        priority: 100
      }),
      "elasticsearch ilm"
    );

    expect(score).toBe(36);
  });

  it("orders resolve items by kind before priority", () => {
    const items: ContextItem[] = [
      { document_id: "k", chunk_id: "k:0", kind: "knowledge", title: "Knowledge", path: "k.md", content: "ilm", priority: 100, token_estimate: 1 },
      { document_id: "d", chunk_id: "d:0", kind: "decision", title: "Decision", path: "d.md", content: "ilm", priority: 100, token_estimate: 1 },
      { document_id: "s", chunk_id: "s:0", kind: "spec", title: "Spec", path: "s.md", content: "ilm", priority: 1, token_estimate: 1 },
      { document_id: "c", chunk_id: "c:0", kind: "constraint", title: "Constraint", path: "c.md", content: "ilm", priority: 1, token_estimate: 1 }
    ];

    expect(orderContextItems(items, "ilm").map((item) => item.kind)).toEqual([
      "constraint",
      "spec",
      "decision",
      "knowledge"
    ]);
    expect(fitContextItems(items, 2)).toHaveLength(2);
  });
});
