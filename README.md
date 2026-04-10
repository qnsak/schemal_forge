# SchemaForge

SchemaForge is a schema-driven mock backend tool. This repository currently includes:

- a minimal React workbench in `web/`
- a layered ASP.NET Core solution in `api/`
- planning and progress documents in `docs/`
- a first admin API vertical slice for managing mock resources
- an initial frontend admin workbench slice for resource list/detail and runtime preview

## Repo Structure

- `web/`: React + Vite + TypeScript frontend with Tailwind CSS, shadcn/ui base setup, TanStack Router, and TanStack Query
- `api/`: ASP.NET Core solution with `SchemaForge.Api`, `SchemaForge.Application`, `SchemaForge.Domain`, `SchemaForge.Infrastructure`, and test projects
- `docs/`: project brief, architecture notes, and roadmap

## Run Instructions

### Docker / Makefile Workflow

```bash
make build
make up
```

Run the frontend dev server inside the container:

```bash
make web-install
make web-dev
```

`make web-dev` configures Vite proxy target to `http://api:5000` inside Docker.

Run the API inside the container:

```bash
make api-run
```

Default container ports:

- web: `http://localhost:5090`
- api: `http://localhost:5091`

### Frontend

```bash
cd web
npm install
npm run dev
```

When running frontend locally, Vite proxy defaults to `http://localhost:5091`.

### Backend

```bash
cd api
dotnet build SchemaForge.sln
dotnet run --project src/SchemaForge.Api
```

## Current API Scope

The API currently supports:

- `GET /health`
- `GET /mock/{**path}`
- `POST /admin/api/resources`
- `GET /admin/api/resources`
- `POST /admin/api/resources/{id}/fields`
- `POST /admin/api/resources/{id}/records`
- `POST /admin/api/resources/{id}/rules`

The current Phase 2 vertical slice allows you to:

1. create a resource
2. add fields
3. add records
4. add response rules
5. resolve the resource through `/mock/{path}`

## Current Frontend Scope

The current Phase 3 slice includes:

- `/`: mock endpoint workspace (create and list resources)
- `/{resourceId}`: resource detail workspace
- legacy compatibility redirects:
- `/resources` -> `/`
- `/resources/{resourceId}` -> `/{resourceId}`
- add field / record / rule actions from the detail workspace
- runtime preview (`GET /mock/{path}`) from the detail workspace

## Testing

Run the backend test suite through Docker:

```bash
make api-test
```

Run frontend build validation:

```bash
cd web
npm run build
```

Python API smoke tests live in `tests/api/`.

Install the Python test dependency:

```bash
cd tests/api
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Run the smoke tests against the Docker API:

```bash
cd /Users/thomas/Documents/project/schemal_forge
tests/api/.venv/bin/python -m pytest tests/api -q --base-url http://localhost:5091
```
