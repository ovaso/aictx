import { describe, expect, it } from "vitest";
import { ContextDocumentFrontmatterSchema, ContextDocumentSchema, ProjectSchema } from "./index";

describe("schema validation", () => {
  it("validates a context document", () => {
    const parsed = ContextDocumentSchema.parse({
      id: "doc_1",
      tenantId: "tenant_1",
      projectId: "short-link-system",
      kind: "constraint",
      path: "constraints/coding-style.md",
      title: "Coding Style",
      visibility: "project",
      createdAt: "2026-06-08T00:00:00.000Z",
      updatedAt: "2026-06-08T00:00:00.000Z"
    });

    expect(parsed.priority).toBe(0);
    expect(parsed.tags).toEqual([]);
  });

  it("validates a project", () => {
    expect(
      ProjectSchema.parse({
        id: "short-link-system",
        name: "Short Link System"
      }).defaultVisibility
    ).toBe("project");
  });

  it("validates document frontmatter", () => {
    const parsed = ContextDocumentFrontmatterSchema.parse({
      id: "shortlink.constraint.coding-style",
      kind: "constraint",
      project: "short-link-system",
      priority: 100,
      visibility: "project"
    });

    expect(parsed.status).toBe("active");
    expect(parsed.tags).toEqual([]);
  });
});
