---
id: shortlink.decision.initial-context-control-plane
kind: decision
project: short-link-system
priority: 60
tags:
  - context
  - decision
visibility: project
---

# Initial Context Control Plane

## Platform Decision

Use Cloudflare Workers for the API surface so AICTX can run close to coding agents and expose lightweight HTTP endpoints.

## Storage Decision

D1 stores structured metadata for projects, documents, document versions, chunks, change requests, approvals, and audit events. KV caches latest document bodies and context bundles.

## Retrieval Decision

Vectorize is deferred until semantic retrieval is required. Phase 1 uses keyword search and priority ordering only.

## Agent Control

Agents can propose knowledge updates but cannot directly modify source knowledge. Human review will be added before proposed changes are applied.
