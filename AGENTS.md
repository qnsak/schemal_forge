# AGENTS.md

## Project
SchemaForge is a schema-driven mock backend tool.

## Repo structure
- web/: React + Vite frontend
- api/: ASP.NET Core backend
- docs/: architecture and planning docs

## Frontend stack
- React
- Vite
- TypeScript
- Tailwind CSS
- shadcn/ui
- TanStack Router
- TanStack Query

## Backend stack
- ASP.NET Core
- C#
- DDD-style layering:
  - SchemaForge.Api
  - SchemaForge.Application
  - SchemaForge.Domain
  - SchemaForge.Infrastructure

## Development principles
- Work in small vertical slices
- Do not implement the whole product at once
- Prefer long-term maintainable structure over quick hacks
- Use TDD for Domain and Application core logic
- Add integration tests for key API/runtime behavior
- Keep implementation minimal
- Avoid speculative abstractions

## Do not add yet
- Authentication
- Docker
- CI/CD
- OpenAPI import
- plugin system
- advanced PWA features
- advanced route templates unless explicitly requested

## Task execution rules
- First read docs/project-brief.md and docs/architecture.md
- When handling run/build/test questions, check `Makefile`, `docker-compose.yml`, and `README.md` first
- Prefer project `make` targets when they exist
- Before coding, propose a short plan
- Add tests first when implementing core behavior
- Run relevant verification commands before finishing
- Summarize changed files and test results
