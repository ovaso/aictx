---
name: aictx-context
description: Use when working in a project connected to AICTX, resolving coding-agent context, searching project constraints/specs/decisions/knowledge, proposing controlled context changes, or reviewing AICTX change proposals through the Worker MCP/API.
---

# AICTX Context

Use AICTX before changing code in a connected project. AICTX stores project constraints, specs, decisions, and operational knowledge, then exposes them through a Worker MCP endpoint.

## Environment

Expected variables:

```sh
export AICTX_URL="https://your-worker.workers.dev"
export AICTX_SECRET="your-secret-value"
export AICTX_TENANT="local"
export AICTX_PROJECT="short-link-system"
```

Always send `x-aictx-secret`. Do not print or persist the secret in project files.

## Workflow

1. Resolve task context before implementation:
   - Use MCP tool `resolve_context`.
   - Include the project id, tenant id, task, relevant files, and token budget.
2. Search targeted terms when the resolved bundle is incomplete:
   - Use MCP tool `search_context`.
3. Read full source context only when needed:
   - Use `list_documents`, `get_doc`, and `get_doc_content`.
4. Do not directly mutate AICTX knowledge from an agent task:
   - Use `propose_change` with the exact Markdown content that should become active.
   - A human should approve or reject through Admin/API unless the user explicitly tells the agent to approve.
5. After approval, resolve context again to verify the new active document version is used.

## MCP Curl Fallback

Initialize:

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

Resolve context:

```sh
curl -s "$AICTX_URL/mcp" \
  -H "content-type: application/json" \
  -H "x-aictx-secret: $AICTX_SECRET" \
  -d "{\"jsonrpc\":\"2.0\",\"id\":3,\"method\":\"tools/call\",\"params\":{\"name\":\"resolve_context\",\"arguments\":{\"tenant_id\":\"$AICTX_TENANT\",\"project_id\":\"$AICTX_PROJECT\",\"agent\":\"codex\",\"task\":\"implement the requested code change\",\"files\":[],\"token_budget\":8000}}}"
```

Propose a context change:

```sh
curl -s "$AICTX_URL/mcp" \
  -H "content-type: application/json" \
  -H "x-aictx-secret: $AICTX_SECRET" \
  -d "{\"jsonrpc\":\"2.0\",\"id\":4,\"method\":\"tools/call\",\"params\":{\"name\":\"propose_change\",\"arguments\":{\"tenant_id\":\"$AICTX_TENANT\",\"project_id\":\"$AICTX_PROJECT\",\"target_path\":\"knowledge/example.md\",\"change_type\":\"create_document\",\"title\":\"Add project note\",\"reason\":\"Capture verified project knowledge\",\"author_type\":\"agent\",\"author_name\":\"codex\",\"new_content\":\"---\\nid: example.note\\nproject: $AICTX_PROJECT\\nkind: knowledge\\ntitle: Example note\\nvisibility: internal\\npriority: 50\\ntags: [example]\\n---\\n\\n# Example note\\n\\nVerified project knowledge.\"}}}"
```

## REST API Fallback

Resolve context:

```sh
curl -s "$AICTX_URL/api/context/resolve" \
  -H "content-type: application/json" \
  -H "x-aictx-secret: $AICTX_SECRET" \
  -d "{\"tenant_id\":\"$AICTX_TENANT\",\"project_id\":\"$AICTX_PROJECT\",\"agent\":\"codex\",\"task\":\"implement the requested code change\",\"files\":[],\"token_budget\":8000}"
```

List pending changes:

```sh
curl -s "$AICTX_URL/api/changes/pending?tenant_id=$AICTX_TENANT&project_id=$AICTX_PROJECT" \
  -H "x-aictx-secret: $AICTX_SECRET"
```
