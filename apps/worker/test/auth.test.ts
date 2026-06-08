import { describe, expect, it } from "vitest";
import { isApiRequestAuthorized } from "../src/modules/auth/auth.middleware";
import type { Env } from "../src/index";

function env(overrides: Partial<Env>): Env {
  return {
    AICTX_ENV: "production",
    AICTX_SECRET: "",
    DB: {} as D1Database,
    CTX_KV: {} as KVNamespace,
    CTX_BUCKET: {} as R2Bucket,
    ...overrides
  };
}

describe("API auth", () => {
  it("rejects production requests when secret is not configured", () => {
    expect(isApiRequestAuthorized(env({}), null)).toBe(false);
  });

  it("requires a matching secret in production", () => {
    const production = env({ AICTX_SECRET: "secret" });

    expect(isApiRequestAuthorized(production, null)).toBe(false);
    expect(isApiRequestAuthorized(production, "wrong")).toBe(false);
    expect(isApiRequestAuthorized(production, "secret")).toBe(true);
  });

  it("allows local development without a secret", () => {
    expect(isApiRequestAuthorized(env({ AICTX_ENV: "local" }), null)).toBe(true);
  });
});
