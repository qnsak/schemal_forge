# BDD Manual Test Guide

Use BDD scenarios to describe manual API checks in a readable format.

## Writing Rules
- Use `Feature`, `Scenario`, `Given`, `When`, `Then`.
- Keep one behavior per scenario.
- Include:
- request path/method
- request body (if any)
- expected status code
- expected response body key fields

## Suggested Files
- `tests/bdd/edit-response.feature`
- `tests/bdd/conditional-response.feature`

## Execution Style (Manual)
1. Start services (`make up` or team standard command).
2. Follow scenario steps with `curl` or Control Plane.
3. Mark pass/fail in scenario checklist.
