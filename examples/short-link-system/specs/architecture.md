---
id: shortlink.spec.architecture
kind: spec
project: short-link-system
priority: 80
tags:
  - architecture
visibility: project
---

# Architecture

## Traffic Flow

External traffic enters through F5, then Nginx forwards requests to the access service. The access service resolves slugs, applies redirect rules, and returns the final destination URL.

## Logging And Compensation

Redirect access logs are written through MQ so the user-facing redirect path stays fast. A compensation job retries failed log writes and reconciles delayed access events.

## Analytics

Elasticsearch stores access logs for statistics and analysis. ILM configuration should keep hot data queryable while moving older logs to cheaper storage.

## Caching

Redis caches slug-to-destination mappings. Cache invalidation must happen when a campaign link is updated or disabled.
