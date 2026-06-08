# Context Schema

## Document Kinds

- `constraint`
- `spec`
- `decision`
- `knowledge`
- `runbook`
- `preference`

## Frontmatter

```yaml
---
id: shortlink.constraint.coding-style
kind: constraint
project: short-link-system
priority: 100
tags:
  - kotlin
visibility: project
---
```

## project.yaml

```yaml
id: short-link-system
name: Short Link System
description: Context example for a marketing short link system.
default_visibility: project
```

## Change Request

A change request describes the target path, change type, title, reason, diff text, author, status, and project scope. Phase 0 stores the shape in D1 and exposes placeholder API routes.
