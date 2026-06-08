import path from "node:path";
import { describe, expect, it } from "vitest";
import { validateRepository } from "./validation";

describe("validateRepository", () => {
  it("validates the short-link-system example", async () => {
    const root = path.resolve("../../examples/short-link-system");
    const summary = await validateRepository(root);

    expect(summary.repository.project.id).toBe("short-link-system");
    expect(summary.documents).toBe(4);
    expect(summary.chunks).toBeGreaterThanOrEqual(4);
  });
});
