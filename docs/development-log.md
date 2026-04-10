# Development Log

## Template

### Date
- YYYY-MM-DD

### Slice
- Name:
- Goal:

### Changes
- Backend:
- Frontend:
- Docs/BDD:

### Verification
- `web npm test`: pass/fail
- `web npm run build`: pass/fail
- `make api-test`: pass/fail
- Manual BDD scenarios:

### Risks / Notes
- 

### Next Step
- 

---

## 2026-04-09

### Slice
- Name: Edit Response Template
- Goal: Support editable response template and runtime template output.

### Changes
- Backend:
- Added `PUT /admin/api/resources/{id}/response`
- Added response template shape validation (`single` object, `list` array)
- Runtime returns saved template when available
- Frontend:
- Replaced Add Rule flow with Edit Response JSON editor
- Added save/format/generate actions for template editing
- Docs/BDD:
- Initial workflow/log/bdd docs scaffold created

### Verification
- `web npm test`: pass
- `web npm run build`: pass
- `make api-test`: pass
- Manual BDD scenarios: pending update in feature files

### Risks / Notes
- Field type persistence is not yet implemented in backend detail model.

### Next Step
- Add conditional response matching by query/header/path.

### Slice
- Name: Conditional Response Cases and UX hardening
- Goal: Support conditional response cases with conflict-safe save, better edit UX, and clear preview diagnostics.

### Changes
- Backend:
- Added response version conflict protection (`expectedVersion` + `409`).
- Runtime query matching supports multi-value query parameters.
- Added multi-condition case matching (AND) while keeping legacy `queryKey/queryValue` compatibility.
- Added integration/application coverage for priority, multi-value query, and multi-condition matching.
- Frontend:
- Edit Response supports case reorder with auto-priority normalization.
- Added row-level validation for case errors.
- Reworked Conditional Cases into table mode with copy-query action.
- Added case match preview and mismatch diagnostics.
- Added case presets and per-case JSON formatting.
- Added multi-condition case editing in Control Plane.
- Docs/BDD:
- Updated progress/log entries.
- Added/updated manual BDD scenarios for conditional and multi-condition response behavior.

### Verification
- `web npm test`: pass
- `web npm run build`: pass
- `make api-test`: pass
- Manual BDD scenarios: updated in `tests/bdd/edit-response.feature`

### Risks / Notes
- API currently keeps both `conditions[]` and legacy `queryKey/queryValue` for backward compatibility.
- A later cleanup slice should deprecate legacy fields after UI/API clients are fully migrated.

### Next Step
- Add docs for API contract deprecation plan (`queryKey/queryValue` -> `conditions[]`).

## 2026-04-10

### Slice
- Name: Resource Workspace As Home
- Goal: Make mock endpoint workspace the default entry and remove non-functional topbar actions.

### Changes
- Backend:
- No backend changes.
- Frontend:
- Home route now serves the resource workspace (`/`).
- Resource detail route now uses root param path (`/{resourceId}`).
- Added legacy route compatibility redirects:
- `/resources` -> `/`
- `/resources/{resourceId}` -> `/{resourceId}`
- Updated resource/detail links and route params to new paths.
- Simplified topbar by removing placeholder actions (search/runtime preview/alerts).
- Docs/BDD:
- Updated `README.md` frontend scope route documentation.

### Verification
- `web npm test`: not run
- `web npm run build`: pass
- `make api-test`: not run
- Manual BDD scenarios: not run

### Risks / Notes
- Sidebar component currently remains in the codebase but is not rendered in app shell.

### Next Step
- Re-design the left navigation from a clean baseline and decide whether to remove deprecated sidebar code.
