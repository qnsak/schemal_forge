# SchemaForge Progress

This file tracks the current implementation progress by phase.

Use together with:
- docs/roadmap.md
- docs/current-phase.env

---

## Phase 0 — Project Setup

### Development Environment
- [ ] docker-compose.yml exists
- [ ] docker/web/Dockerfile exists
- [ ] docker/api/Dockerfile exists
- [ ] `make build` works
- [ ] `make up` works
- [ ] `make web-shell` works
- [ ] `make api-shell` works

### Makefile / Scripts
- [ ] `make` shows help by default
- [ ] `make phase` works
- [ ] `make roadmap` works
- [ ] `make progress` works

### Repository Structure
- [ ] `web/` exists
- [ ] `api/` exists
- [ ] `docs/` exists
- [ ] `scripts/` exists

### Frontend Skeleton
- [ ] React + Vite initialized
- [ ] TypeScript enabled
- [ ] Tailwind CSS configured
- [ ] shadcn/ui base setup added
- [ ] TanStack Router added
- [ ] TanStack Query added
- [ ] app shell exists
- [ ] dashboard placeholder exists
- [ ] resources placeholder exists

### Backend Skeleton
- [ ] SchemaForge.sln exists
- [ ] SchemaForge.Api exists
- [ ] SchemaForge.Application exists
- [ ] SchemaForge.Domain exists
- [ ] SchemaForge.Infrastructure exists
- [ ] project references are correctly configured
- [ ] `/health` endpoint exists

### Test Setup
- [ ] SchemaForge.Domain.Tests exists
- [ ] SchemaForge.Application.Tests exists
- [ ] SchemaForge.IntegrationTests exists
- [ ] `dotnet test` runs
- [ ] one example test exists

### Docs
- [ ] AGENTS.md exists
- [ ] docs/project-brief.md exists
- [ ] docs/architecture.md exists
- [ ] docs/roadmap.md exists
- [ ] docs/testing-strategy.md exists
- [ ] docs/api-design.md exists
- [ ] docs/progress.md exists

### Done Criteria
- [ ] web can start manually
- [ ] api can start manually
- [ ] tests can run
- [ ] docker environment is usable
- [ ] repo structure matches plan

---

## Phase 1 — First Vertical Slice

### Domain Model
- [x] ResourceDefinition exists
- [x] FieldDefinition exists
- [x] RecordEntry exists
- [x] ResponseRule exists

### Runtime
- [x] `/mock/{**path}` entrypoint exists
- [x] runtime route matching exists
- [x] response builder exists
- [x] no hardcoded `/article` controller route is used as main design

### Seed Example
- [x] article resource exists
- [x] article fields exist
- [x] article record exists
- [x] article response rule exists

### Behavior
- [x] `GET /mock/article` returns 200
- [x] `GET /mock/article` returns expected JSON
- [x] response comes from configured data/rule
- [x] route is resolved dynamically

### TDD
#### Domain tests
- [x] should_reject_empty_route_path
- [x] should_require_field_name
- [x] should_allow_only_single_or_list_response_shape

#### Application tests
- [x] should_return_first_record_when_response_shape_is_single
- [x] should_return_not_found_when_resource_does_not_exist

#### Integration tests
- [x] get_mock_article_should_return_200_and_expected_json

### Done Criteria
- [x] `/mock/article` works
- [x] tests pass
- [x] runtime behavior matches architecture

---

## Phase 2 — Admin API

### Resource API
- [x] POST /admin/api/resources
- [x] GET /admin/api/resources

### Field API
- [x] POST /admin/api/resources/{id}/fields

### Record API
- [x] POST /admin/api/resources/{id}/records

### Rule API
- [x] POST /admin/api/resources/{id}/rules
- [x] PUT /admin/api/resources/{id}/response

### Persistence
- [x] runtime uses persisted data
- [ ] article no longer depends only on hardcoded seed flow

### TDD
#### Application tests
- [x] should_create_resource_with_valid_route_path
- [x] should_reject_duplicate_field_names
- [x] should_create_record_when_payload_matches_schema

#### Integration tests
- [x] post_resources_should_create_resource
- [x] post_records_should_persist_record
- [x] post_rules_should_persist_rule
- [x] get_mock_dynamic_resource_should_return_created_record_after_rule_is_added
- [x] put_response_should_save_conditional_cases
- [x] get_mock_dynamic_resource_should_return_conditional_template_for_query_match
- [x] get_mock_dynamic_resource_should_use_lower_priority_case_when_multiple_cases_match
- [x] get_mock_dynamic_resource_should_match_when_query_has_multiple_values_for_same_key
- [x] get_mock_dynamic_resource_should_match_case_only_when_all_conditions_match

### Done Criteria
- [x] resources can be created via API
- [x] records can be created via API
- [x] rules can be configured via API
- [x] runtime uses stored data

---

## Phase 3 — Frontend Admin Workbench

### Pages
- [x] Dashboard page
- [x] Resource List page
- [x] Resource Detail page
- [x] Field Editor
- [x] Record Manager
- [x] Rule Editor
- [x] Mock Preview

### Behavior
- [x] UI can list resources
- [x] UI can create resource
- [x] UI can create record
- [x] UI can configure rule
- [x] UI can preview mock result
- [x] UI can edit response template with conflict-safe save
- [x] UI can manage conditional response cases in table mode
- [x] UI can configure multi-condition case matching (AND)
- [x] UI preview shows case mismatch details

### Testing
- [ ] minimal frontend testing strategy established
- [x] critical data hooks verified
- [x] key user flow is testable

### Done Criteria
- [x] article resource can be managed via UI
- [x] mock preview works via UI
- [x] frontend and backend integration works

---

## Future Phases

These are intentionally not detailed yet:
- enhanced mock features
- architecture enforcement
- developer experience improvements
- PWA
- open-source preparation
