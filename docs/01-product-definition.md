# Product Definition

## What AICTX Is

AICTX is a Context Control Plane for AI coding agents. It gives agents a structured way to read project constraints, specifications, decisions, and operational knowledge before making code changes.

## Problem

AI coding agents often miss local project context or rely on stale instructions. AICTX makes context source-backed, queryable, reviewable, and auditable.

## MVP Scope

- Store structured metadata in D1.
- Cache resolved context bundles in KV.
- Use Markdown and YAML as the context source repository.
- Expose a Worker API foundation and placeholder MCP surface.
- Provide a basic admin shell and CLI shell.

## Non-Goals

- No Vectorize integration in Phase 0.
- No real MCP protocol implementation.
- No OAuth.
- No complex approval workflow.
- No React, Vue, NestJS, or Prisma.
