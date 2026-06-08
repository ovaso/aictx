import { aictxTools } from "@aictx/mcp";
import { describe, expect, it } from "vitest";
import app, { type Env } from "../src/index";

function env(overrides: Partial<Env> = {}): Env {
  return {
    AICTX_ENV: "production",
    AICTX_SECRET: "secret",
    DB: {} as D1Database,
    CTX_KV: {} as KVNamespace,
    CTX_BUCKET: {} as R2Bucket,
    ...overrides
  };
}

function rpc(method: string, params: unknown = {}): RequestInit {
  return {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-aictx-secret": "secret"
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method,
      params
    })
  };
}

describe("MCP route", () => {
  it("rejects unauthenticated production requests", async () => {
    const response = await app.request(
      "/mcp",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" })
      },
      env()
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({
      jsonrpc: "2.0",
      error: { message: "Unauthorized" }
    });
  });

  it("supports MCP initialize", async () => {
    const response = await app.request("/mcp", rpc("initialize"), env());

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      jsonrpc: "2.0",
      id: 1,
      result: {
        protocolVersion: "2025-06-18",
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "aictx" }
      }
    });
  });

  it("lists AICTX tools", async () => {
    const response = await app.request("/mcp", rpc("tools/list"), env());
    const body = await response.json<{ result: { tools: Array<{ name: string }> } }>();

    expect(response.status).toBe(200);
    expect(body.result.tools.map((tool) => tool.name)).toEqual(aictxTools.map((tool) => tool.name));
  });
});
