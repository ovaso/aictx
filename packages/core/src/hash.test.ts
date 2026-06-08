import { describe, expect, it } from "vitest";
import { sha256Text } from "./hash";

describe("sha256Text", () => {
  it("returns the same hash for the same text", async () => {
    await expect(sha256Text("hello")).resolves.toBe(await sha256Text("hello"));
  });
});
