# SchemaForge Project Brief

## What is SchemaForge
SchemaForge is a schema-driven mock backend tool.

It allows developers to:
- define resources
- define fields
- store records
- configure response rules
- expose mock APIs through a fixed runtime entrypoint

## Project structure
- web/: React/Vite frontend workbench
- api/: ASP.NET Core backend
- docs/: project docs

## Product direction
- solo project first
- long-term maintainable structure
- future open-source friendly
- frontend may evolve toward PWA
- developer-tool oriented UI

## Frontend direction
- React
- Vite
- Tailwind CSS
- shadcn/ui
- TanStack Router
- TanStack Query

## Backend direction
- ASP.NET Core
- C#
- DDD-style layering
- fixed mock runtime entrypoint
- admin API + runtime API separation

## Runtime concept
- admin side defines the mock world
- runtime side serves the mock world

## First milestone
The first meaningful vertical slice is:
- one example article resource
- one seeded record
- one response rule
- GET /mock/article returns one article JSON

## Constraints
- keep the first stages small
- avoid unnecessary abstractions
- prefer explicit DTOs and explicit boundaries
- use TDD for core domain/application logic
