import { describe, expect, it } from "vitest";
import { chunkMarkdownDocument } from "./chunker";

describe("chunkMarkdownDocument", () => {
  it("splits by second-level headings", () => {
    const chunks = chunkMarkdownDocument(`# Title

## First

One.

## Second

Two.`, "doc_1");

    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toMatchObject({
      id: "doc_1:0",
      heading: "First",
      ordinal: 0
    });
    expect(chunks[1]?.heading).toBe("Second");
  });
});
