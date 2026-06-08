import { describe, expect, it } from "vitest";
import app from "../src/index";

describe("worker routes", () => {
  it("returns health status", async () => {
    const response = await app.request("/health");

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      service: "aictx-worker"
    });
  });

  it("returns api version", async () => {
    const response = await app.request("/api/version");

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      name: "aictx",
      version: "0.0.1"
    });
  });
});
