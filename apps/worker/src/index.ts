import { Hono } from "hono";
import { cors } from "hono/cors";
import { apiRoutes } from "./routes/api";
import { adminRoutes } from "./routes/admin";
import { healthRoutes } from "./routes/health";
import { mcpRoutes } from "./routes/mcp";

export type Env = {
  DB: D1Database;
  CTX_KV: KVNamespace;
  CTX_BUCKET: R2Bucket;
  AICTX_ENV: string;
  AICTX_SECRET: string;
};

const app = new Hono<{ Bindings: Env }>();

app.use(
  "*",
  cors({
    origin: ["http://localhost:5173", "http://127.0.0.1:5173"],
    allowHeaders: ["content-type", "x-aictx-secret"],
    allowMethods: ["GET", "POST", "OPTIONS"]
  })
);

app.route("/", healthRoutes);
app.route("/api", apiRoutes);
app.route("/admin", adminRoutes);
app.route("/mcp", mcpRoutes);

export default app;
