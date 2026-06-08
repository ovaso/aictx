---
id: shortlink.constraint.coding-style
kind: constraint
project: short-link-system
priority: 100
tags:
  - kotlin
  - spring
  - coding-style
visibility: project
---

# Coding Style

## Kotlin And Spring Constraints

- Keep controller methods thin and move business rules into services.
- Prefer explicit DTOs for API requests and responses.
- Use constructor injection for Spring components.
- Write tests for link expiration, slug conflicts, and redirect behavior.

## Layering Rules

- Do not bypass the service layer when adding or updating short link behavior.
- Repository classes only perform storage access and query mapping.
- Business validation belongs in service classes, not controllers or repositories.

## Context Change Rules

- When changing important project knowledge, use propose_change instead of editing indexed knowledge directly.
- Constraints should be reviewed before they are applied to agent-facing context.
