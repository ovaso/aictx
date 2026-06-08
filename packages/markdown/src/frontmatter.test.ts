import { describe, expect, it } from "vitest";
import { parseMarkdownDocument } from "./frontmatter";

describe("parseMarkdownDocument", () => {
  it("parses yaml frontmatter and body", () => {
    const parsed = parseMarkdownDocument(`---
id: shortlink.constraint.coding-style
kind: constraint
tags:
  - kotlin
---
# Coding Style

Use small services.`);

    expect(parsed.frontmatter["kind"]).toBe("constraint");
    expect(parsed.frontmatter["tags"]).toEqual(["kotlin"]);
    expect(parsed.body).toContain("Use small services.");
  });
});
