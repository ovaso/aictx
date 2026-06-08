import { describe, expect, it } from "vitest";
import { createSimpleDiff } from "./diff";

describe("createSimpleDiff", () => {
  it("marks added and removed lines", () => {
    const diff = createSimpleDiff("a\nb", "a\nc\nnew");

    expect(diff).toContain("  a");
    expect(diff).toContain("- b");
    expect(diff).toContain("+ c");
    expect(diff).toContain("+ new");
  });
});
