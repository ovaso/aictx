import { describe, expect, it } from "vitest";
import { buildChangeNewObjectKey, buildDocumentVersionObjectKey } from "./object-keys";

describe("object keys", () => {
  it("builds stable document version keys", () => {
    expect(
      buildDocumentVersionObjectKey({
        tenantId: "local",
        projectId: "short-link-system",
        documentId: "shortlink.spec.architecture",
        versionId: "ver_1"
      })
    ).toBe("tenants/local/projects/short-link-system/documents/shortlink.spec.architecture/versions/ver_1.md");
  });

  it("rejects path traversal-like segments", () => {
    expect(() =>
      buildChangeNewObjectKey({
        tenantId: "local",
        projectId: "../bad",
        changeId: "chg_1"
      })
    ).toThrow("cannot contain");
  });
});
