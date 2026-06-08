import { Hono } from "hono";
import type { Env } from "../index";

export const adminRoutes = new Hono<{ Bindings: Env }>();

adminRoutes.get("/", (c) =>
  c.json({
    ok: true,
    area: "admin",
    message: "Admin UI is served by apps/admin during Phase 0."
  })
);
