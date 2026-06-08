# Architecture

## Cloudflare Worker

The Worker hosts the API surface for health checks, version metadata, context resolution, search, change proposals, approvals, and a placeholder MCP endpoint.

## D1

D1 stores tenants, projects, documents, versions, chunks, context bundles, change requests, approvals, audit events, agent clients, and API tokens.

## KV

KV is reserved for cached context bundles and lightweight lookup data that can tolerate eventual consistency.

## Future Vectorize

Vectorize is intentionally out of scope for Phase 0. Later phases can add embeddings and retrieval over chunks.

## MCP

The MCP package currently exports tool metadata placeholders. Real protocol handling is deferred.

## Skill

AICTX context documents can guide agent behavior by providing constraints, specs, decisions, knowledge, runbooks, and preferences.
