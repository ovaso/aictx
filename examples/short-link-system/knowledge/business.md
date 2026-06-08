---
id: shortlink.knowledge.business
kind: knowledge
project: short-link-system
priority: 50
tags:
  - business
visibility: project
---

# Business Context

## Domain

The short link system serves marketing SMS campaigns. Teams create many links for campaigns, partners, and message variants.

## Usage Pattern

Creation volume is high, but visit conversion is comparatively low. Redirect latency matters because every access happens in a user-facing path.

## Reporting

Access logs are used for campaign statistics and analysis. Elasticsearch queries support channel performance, campaign conversion, and anomaly investigation.
