import { createMiddleware } from "hono/factory";
import type { Env } from "../../index";
import { createAnonymousSubject } from "./subject";

export const authMiddleware = createMiddleware(async (c, next) => {
  c.set("subject", createAnonymousSubject());
  await next();
});

function constantTimeEqual(left: string, right: string): boolean {
  const encoder = new TextEncoder();
  const leftBytes = encoder.encode(left);
  const rightBytes = encoder.encode(right);
  if (leftBytes.length !== rightBytes.length) {
    return false;
  }

  let diff = 0;
  for (let index = 0; index < leftBytes.length; index += 1) {
    diff |= (leftBytes[index] ?? 0) ^ (rightBytes[index] ?? 0);
  }
  return diff === 0;
}

export function isApiRequestAuthorized(env: Env, secretHeader: string | null): boolean {
  if (env.AICTX_ENV === "local" && !env.AICTX_SECRET) {
    return true;
  }

  if (!env.AICTX_SECRET || !secretHeader) {
    return false;
  }

  return constantTimeEqual(env.AICTX_SECRET, secretHeader);
}
