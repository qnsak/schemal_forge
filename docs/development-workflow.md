# Development Workflow

## 1. Slice Definition
- Use small vertical slices.
- Define scope before coding:
- user story
- API behavior
- UI behavior
- test coverage
- done criteria

## 2. TDD Order
- Backend first:
- Domain/Application tests
- Integration tests
- Frontend second:
- hook/page tests
- Keep each slice minimal and releasable.

## 3. Implementation Order
1. `api/` (domain -> application -> endpoint -> runtime)
2. `web/` (api client -> hook -> page UI)
3. docs and BDD updates

## 4. Verification Gates
- `cd web && npm test`
- `cd web && npm run build`
- `make api-test`
- Run related BDD manual scenarios

## 5. Commit Rules
- Split commits by layer:
- backend changes in one commit
- frontend changes in one commit
- Keep commit messages scoped to one slice.
- Do not include unrelated files.
- Keep `NOTE.md` untracked.

## 6. BDD Manual Test Rules
- Every slice adds/updates at least one scenario.
- Use `Given / When / Then`.
- Include request and expected response.
- Include expected status code.

## 7. Definition of Done
- Tests pass locally.
- Manual BDD scenarios pass.
- Docs updated:
- `docs/development-log.md`
- related `tests/bdd/*.feature`
