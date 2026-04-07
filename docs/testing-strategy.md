# SchemaForge Testing Strategy

## Philosophy

SchemaForge uses a layered testing strategy aligned with DDD.

Core principle:
- Protect business rules at the domain level
- Validate use cases at the application level
- Verify system wiring at the integration level

Testing is not only for verification.
It is part of the specification.

---

## Test Layers

### 1. Domain Tests

#### Purpose
Validate core business rules and invariants.

#### Scope
- Entities
- Value Objects
- Domain Services

#### Rules
- No database
- No HTTP
- No framework dependencies

#### Examples
- should_reject_empty_route_path
- should_require_field_name
- should_prevent_duplicate_field_names
- should_allow_only_valid_response_shape

---

### 2. Application Tests

#### Purpose
Validate use cases and workflow coordination.

#### Scope
- Application services
- Command handlers
- Query handlers

#### Rules
- Can use fake repositories
- Should not depend on infrastructure details

#### Examples
- should_create_resource_with_valid_route_path
- should_reject_duplicate_field_names
- should_create_record_when_payload_matches_schema
- should_return_first_record_when_response_shape_is_single
- should_return_not_found_when_resource_does_not_exist

---

### 3. Integration Tests

#### Purpose
Verify system wiring and real behavior.

#### Scope
- API endpoints
- Persistence layer
- Serialization
- Runtime engine

#### Rules
- Use real infrastructure (SQLite, etc.)
- Do not mock repositories

#### Examples
- get_mock_article_should_return_200_and_expected_json
- post_resources_should_create_resource
- post_records_should_persist_record

---

### 4. E2E Tests (Later Stage)

#### Purpose
Validate critical user flows.

#### Scope
- frontend + backend integration

#### Rules
- keep minimal
- only test key flows

#### Examples
- create_resource_and_preview_mock
- create_record_and_fetch_mock

---

## TDD Workflow

For core logic (Domain + Application):

1. Write test first
2. Run test (fail)
3. Implement minimal code
4. Run test (pass)
5. Refactor if needed

---

## Test Naming Convention

Use behavior-driven naming:

- should_<expected_behavior>_when_<condition>

Examples:
- should_return_static_body_when_rule_uses_static_source
- should_return_all_records_when_shape_is_list

---

## Test Data Strategy

Prefer builders over raw JSON.

### Example

- ResourceDefinitionBuilder
- FieldDefinitionBuilder
- RecordEntryBuilder
- ResponseRuleBuilder

---

## What NOT to test heavily

- UI layout details
- trivial DTO mapping
- framework behavior

---

## Coverage Strategy

Do NOT aim for high coverage blindly.

Instead:
- maximize domain rule coverage
- ensure critical paths are tested

---

## Architecture Tests (Later Phase)

Enforce boundaries:

- Domain must not depend on Infrastructure
- Application must not depend on Api

---

## Summary

Testing in SchemaForge:

- defines behavior
- protects architecture
- enables safe refactoring
