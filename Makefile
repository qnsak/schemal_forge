.DEFAULT_GOAL := help

COMPOSE := docker compose

.PHONY: help build up down restart ps logs phase roadmap progress web-shell api-shell web-install web-npm-install web-dev web-build api-restore api-build api-test api-run

help:
	@echo "Available commands:"
	@echo "  make build            Build web and api images"
	@echo "  make up               Start idle containers"
	@echo "  make down             Stop containers"
	@echo "  make restart          Restart containers"
	@echo "  make ps               Show container status"
	@echo "  make logs             Show container logs"
	@echo "  make phase            Show the current development phase"
	@echo "  make roadmap          Show the lightweight roadmap view"
	@echo "  make progress         Show the current progress log"
	@echo "  make web-shell        Enter the web container"
	@echo "  make api-shell        Enter the api container"
	@echo "  make web-install      Run npm install in the web container"
	@echo "  make web-npm-install  Alias for make web-install"
	@echo "  make web-dev          Run the Vite dev server manually"
	@echo "  make web-build        Run the frontend build manually"
	@echo "  make api-restore      Run dotnet restore manually"
	@echo "  make api-build        Run dotnet build manually"
	@echo "  make api-test         Run dotnet test manually"
	@echo "  make api-run          Run the API manually"

build:
	$(COMPOSE) build

up:
	$(COMPOSE) up -d

down:
	$(COMPOSE) down

restart:
	$(COMPOSE) down
	$(COMPOSE) up -d

ps:
	$(COMPOSE) ps

logs:
	$(COMPOSE) logs

phase:
	sh scripts/phase.sh

roadmap:
	sh scripts/roadmap.sh

progress:
	sh scripts/progress.sh

web-shell:
	$(COMPOSE) exec web sh

api-shell:
	$(COMPOSE) exec api bash

web-install:
	$(COMPOSE) exec web npm install

web-npm-install: web-install

web-dev:
	$(COMPOSE) exec web sh -lc 'VITE_API_PROXY_TARGET=http://api:5000 npm run dev -- --host 0.0.0.0'

web-build:
	$(COMPOSE) exec web npm run build

api-restore:
	$(COMPOSE) exec api dotnet restore SchemaForge.sln

api-build:
	$(COMPOSE) exec api dotnet build SchemaForge.sln

api-test:
	$(COMPOSE) exec api dotnet test SchemaForge.sln

api-run:
	$(COMPOSE) exec api dotnet run --project src/SchemaForge.Api --urls http://0.0.0.0:5000
