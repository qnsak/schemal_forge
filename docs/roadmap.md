# SchemaForge Roadmap

## Vision

SchemaForge aims to be a schema-driven mock backend tool that allows developers to define API behavior through configuration instead of code.

Core idea:
- Control Plane defines the API world
- Runtime Plane serves the API world

---

## Development Strategy

This project follows:

- DDD (Domain-Driven Design)
- TDD (Test-Driven Development for core logic)
- Vertical Slice Development
- Incremental delivery
- Solo-project-first, open-source-ready

---

## Phase 0 — Project Setup (Foundation)

### Goal
Establish a clean, maintainable project structure.

### Scope

- Repo structure:
  - web/
  - api/
  - docs/

- Frontend scaffold:
  - React + Vite + TypeScript
  - Tailwind CSS
  - shadcn/ui
  - TanStack Router
  - TanStack Query
  - basic layout (sidebar + topbar)

- Backend scaffold:
  - ASP.NET Core solution
  - SchemaForge.Api
  - SchemaForge.Application
  - SchemaForge.Domain
  - SchemaForge.Infrastructure

- Basic endpoint:
  - GET /health

- Test projects:
  - SchemaForge.Domain.Tests
  - SchemaForge.Application.Tests
  - SchemaForge.IntegrationTests

- Docs:
  - project-brief.md
  - architecture.md
  - roadmap.md

### Out of scope

- database
- auth
- mock runtime logic
- admin UI logic

### Definition of Done

- web can run (`npm run dev`)
- api can run (`dotnet run`)
- tests project can execute
- docs exist

---

## Phase 1 — First Vertical Slice (Mock Runtime Core)

### Goal

Implement the first meaningful feature:

GET /mock/article returns a valid JSON response.

---

### Scope

#### Domain

- ResourceDefinition
- FieldDefinition
- RecordEntry
- ResponseRule

#### Runtime

- Fixed entrypoint:
  - /mock/{**path}

- Minimal:
  - route matching
  - response building

#### Seed Data

- Resource: /article
- Fields:
  - id
  - name
  - context
  - date
- One record
- One response rule

---

### TDD Strategy

#### Domain tests

- should_reject_empty_route_path
- should_require_field_name
- should_allow_only_single_or_list_response_shape

#### Application tests

- should_return_first_record_when_response_shape_is_single
- should_return_not_found_when_resource_does_not_exist

#### Integration tests

- get_mock_article_should_return_200_and_expected_json

---

### Definition of Done

- GET /mock/article returns expected JSON
- all tests pass
- runtime is not hardcoded per resource

---

## Phase 2 — Admin API (Control Plane)

### Goal

Allow managing resources dynamically instead of using seed data.

---

### Scope

- POST /admin/api/resources
- GET /admin/api/resources
- POST /admin/api/resources/{id}/fields
- POST /admin/api/resources/{id}/records
- POST /admin/api/resources/{id}/rules

---

### TDD Strategy

#### Application tests

- should_create_resource_with_valid_route_path
- should_reject_duplicate_field_names
- should_create_record_when_payload_matches_schema

#### Integration tests

- post_resources_should_create_resource
- post_records_should_persist_record

---

### Definition of Done

- resource can be created via API
- fields can be added
- records can be added
- rules can be configured
- runtime uses stored data instead of seed

---

## Phase 3 — Frontend Admin Workbench

### Goal

Provide a usable UI to manage SchemaForge.

---

### Pages

- Dashboard
- Resource List
- Resource Detail
- Field Editor
- Record Manager
- Rule Editor
- Mock Preview

---

### Scope

- Connect to admin API
- Show resource data
- Create/update/delete resource
- Preview /mock/{resource}

---

### Testing Strategy

- Minimal component tests
- Focus on:
  - hooks
  - data fetching logic

---

### Definition of Done

- user can create article resource via UI
- user can create records via UI
- user can preview mock response

---

## Phase 4 — Enhanced Mock Features

### Goal

Improve realism and flexibility of mock APIs.

---

### Features

- responseShape:
  - single
  - list

- bodySourceType:
  - resource_data
  - static
  - empty

- delayMs

- headers

- request logging (basic)

---

### Tests

- should_return_static_body_when_rule_uses_static_source
- should_return_all_records_when_shape_is_list
- should_apply_delay_when_rule_specifies_delay

---

### Definition of Done

- response behavior configurable
- runtime reflects rule configuration
- tests cover key variations

---

## Phase 5 — Stability & Architecture Enforcement

### Goal

Ensure long-term maintainability.

---

### Scope

- Architecture tests:
  - Domain must not depend on Infrastructure
  - Application must not depend on Api
- Refactoring
- Naming consistency
- Code cleanup

---

### Definition of Done

- architecture rules enforced by tests
- no cross-layer leakage
- codebase is consistent

---

## Phase 6 — Developer Experience

### Goal

Make the tool easier to use and adopt.

---

### Scope

- better error messages
- improved API responses
- better mock preview
- sample templates

---

### Definition of Done

- clear feedback for invalid input
- easier onboarding

---

## Phase 7 — PWA (Optional, Later Stage)

### Goal

Make frontend usable as an installable app.

---

### Scope

- service worker
- offline cache (basic)
- installable UI

---

### Definition of Done

- app can be installed
- basic offline capability works

---

## Phase 8 — Open Source Preparation

### Goal

Prepare SchemaForge for public release.

---

### Scope

- README polish
- CONTRIBUTING.md
- LICENSE
- issue templates
- example projects
- docs refinement

---

### Definition of Done

- repo is understandable without prior context
- onboarding is clear
- examples work out of the box

---

## Future (Not Yet Planned)

- OpenAPI import
- plugin system
- multi-environment support
- multi-tenant support
- advanced routing rules
- scripting / dynamic response logic

---

## Guiding Principles

- Keep core simple
- Build only what is needed now
- Protect domain rules with tests
- Avoid premature abstraction
- Prefer clarity over cleverness