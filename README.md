# AICTX

AICTX is a Context Control Plane for AI coding agents. It provides a TypeScript monorepo with a Cloudflare Worker API, D1/KV/R2 storage, a vanilla Vite admin shell, a CLI, shared schema/core packages, and an MCP-compatible JSON-RPC endpoint for coding agents.

## Quick Start

```sh
pnpm install
pnpm typecheck
pnpm test
pnpm build
```

Run the Worker locally:

```sh
pnpm dev:worker
```

Run the Admin UI locally:

```sh
pnpm dev:admin
```

CLI help:

```sh
pnpm exec aictx --help
```

## Phase 1 Local Ingest

Apply local D1 migrations and start the Worker:

```sh
pnpm db:migrate:local
pnpm dev:worker
```

Validate the example context repository:

```sh
pnpm aictx validate examples/short-link-system
```

Sync local Markdown/YAML context into the local Worker:

```sh
pnpm aictx sync examples/short-link-system --endpoint http://localhost:8787 --tenant local
```

Check the API:

```sh
curl http://localhost:8787/health
```

```sh
curl -X POST http://localhost:8787/api/context/search \
  -H "content-type: application/json" \
  -d '{"tenant_id":"local","project_id":"short-link-system","query":"elasticsearch ilm","limit":10}'
```

```sh
curl -X POST http://localhost:8787/api/context/resolve \
  -H "content-type: application/json" \
  -d '{"tenant_id":"local","project_id":"short-link-system","agent":"codex","task":"implement elasticsearch ilm config","files":[],"token_budget":8000}'
```

Project data endpoints:

```sh
curl http://localhost:8787/api/projects/short-link-system/stats
curl http://localhost:8787/api/projects/short-link-system/documents
```

## Phase 2 Change Proposal And Approval

Start the Worker, migrate D1, and sync the example context:

```sh
pnpm db:migrate:local
pnpm dev:worker
pnpm aictx sync examples/short-link-system --endpoint http://localhost:8787 --tenant local
```

Edit a Markdown document, then propose the change:

```sh
pnpm aictx propose examples/short-link-system/specs/architecture.md \
  --endpoint http://localhost:8787 \
  --tenant local \
  --project short-link-system \
  --reason "Update architecture spec"
```

Review pending changes:

```sh
curl "http://localhost:8787/api/changes/pending?tenant_id=local&project_id=short-link-system"
```

Open the Admin UI and use the Changes page:

```sh
pnpm dev:admin
```

```text
http://localhost:5173/#/changes
```

After approving a change, call resolve again and confirm the active context uses the approved document version:

```sh
curl -X POST http://localhost:8787/api/context/resolve \
  -H "content-type: application/json" \
  -d '{"tenant_id":"local","project_id":"short-link-system","agent":"codex","task":"implement elasticsearch ilm config","files":[],"token_budget":8000}'
```

## Phase 3 R2 Raw Document Store

The Worker now stores raw Markdown snapshots and change proposal blobs in R2 through the `CTX_BUCKET` binding. R2 is not public; the CLI still sends content to the Worker, and the Worker writes R2, D1, KV, and audit events.

`apps/worker/wrangler.toml` includes:

```toml
[[r2_buckets]]
binding = "CTX_BUCKET"
bucket_name = "aictx-context"
preview_bucket_name = "aictx-context-preview"
```

Run the local flow:

```sh
pnpm db:migrate:local
pnpm dev:worker
pnpm aictx sync examples/short-link-system --endpoint http://localhost:8787 --tenant local
```

Verify document metadata and content:

```sh
curl http://localhost:8787/api/projects/short-link-system/documents
curl http://localhost:8787/api/projects/short-link-system/documents/shortlink.spec.architecture/content
```

R2-backed behavior:

- Raw Markdown document versions are written to R2.
- `document_versions` stores `object_key`, `content_hash`, and `size_bytes`.
- KV stores the latest document cache with `object_key` and `content_hash`.
- Change proposals store base/new/diff blobs in R2 and D1 stores their object keys.

## Phase 4 MCP And Skill

The Worker exposes an MCP-compatible JSON-RPC endpoint at:

```text
$AICTX_URL/mcp
```

Production requests require the same header as the REST API:

```text
x-aictx-secret: $AICTX_SECRET
```

Initialize MCP:

```sh
curl -s "$AICTX_URL/mcp" \
  -H "content-type: application/json" \
  -H "x-aictx-secret: $AICTX_SECRET" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"0"}}}'
```

List tools:

```sh
curl -s "$AICTX_URL/mcp" \
  -H "content-type: application/json" \
  -H "x-aictx-secret: $AICTX_SECRET" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}'
```

Resolve context through MCP:

```sh
curl -s "$AICTX_URL/mcp" \
  -H "content-type: application/json" \
  -H "x-aictx-secret: $AICTX_SECRET" \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"resolve_context","arguments":{"tenant_id":"local","project_id":"short-link-system","agent":"codex","task":"implement elasticsearch ilm config","files":[],"token_budget":8000}}}'
```

Available MCP tools:

- `resolve_context`
- `search_context`
- `list_documents`
- `get_doc`
- `get_doc_content`
- `propose_change`
- `list_pending_changes`
- `get_change`
- `approve_change`
- `reject_change`

Install the included Codex skill locally:

```sh
mkdir -p ~/.codex/skills
cp -R skills/aictx-context ~/.codex/skills/
```

Then provide the Worker settings to the agent environment:

```sh
export AICTX_URL="https://your-worker.workers.dev"
export AICTX_SECRET="your-secret-value"
export AICTX_TENANT="local"
export AICTX_PROJECT="short-link-system"
```

## Phase 0 Scope

- Worker API skeleton using Hono
- D1 migration and KV binding sample
- Vanilla TypeScript admin UI
- Commander-based CLI skeleton
- Zod schemas for context metadata
- Markdown frontmatter parsing and simple chunking
- MCP-compatible JSON-RPC tool definitions and Worker endpoint
- Local Markdown/YAML ingest into D1 and KV
- Keyword search and basic context resolve
- CLI validate and sync commands

Vectorize, OAuth, complex approval flows, and full UI workflows are intentionally deferred.
