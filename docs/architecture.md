# SchemaForge Architecture

## High-level view

SchemaForge has two main planes:

1. Control plane
   - admin API
   - manages resources, fields, records, and response rules

2. Runtime plane
   - fixed endpoint: /mock/{**path}
   - matches incoming request
   - resolves resource + rule + data
   - builds HTTP response

## Core concepts
- ResourceDefinition
- FieldDefinition
- RecordEntry
- ResponseRule

## Response philosophy
Response is not just raw data.

Response is composed from:
- status code
- headers
- body
- behavior such as delay or static body mode

## Architectural boundaries

### web
- admin workbench UI
- resource / field / record / rule management
- mock preview

### api
- admin API
- runtime API
- persistence
- response building

### api internal layering
- SchemaForge.Api
- SchemaForge.Application
- SchemaForge.Domain
- SchemaForge.Infrastructure

## Rules
- keep runtime entrypoint fixed
- do not hardcode one controller per mock route
- keep domain rules inside domain/application
- keep implementation incremental
