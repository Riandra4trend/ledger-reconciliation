.DEFAULT_GOAL := help
.PHONY: help setup env seed samples dev-api dev-web build start preview lint lint-fix format typecheck test test-e2e screenshots ci docker-config

help: ## List every target
	@awk 'BEGIN {FS = ":.*## "} /^[a-z-]+:.*## / {printf "  %-14s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

setup: ## Install dependencies and write .env with random local secrets
	npm run setup

env: ## Write .env from .env.example with random local secrets
	npm run env

seed: ## Rebuild the synthetic data set into .data/demo.tar
	npm run seed

samples: ## Write the synthetic statement and settlement files into samples/
	npm run samples

dev-api: ## Run the API on port 8787 with reload
	npm run dev:api

dev-web: ## Run the web app on port 5173, proxying /api to the API
	npm run dev:web

build: ## Production build of the web app and the API bundle
	npm run build

start: ## Serve the built app and API on port 8787
	npm start

preview: ## Build, then serve
	npm run preview

lint: ## Biome plus the em and en dash check
	npm run lint

lint-fix: ## Apply safe Biome fixes and formatting
	npm run lint:fix

format: ## Format with Biome
	npm run format

typecheck: ## TypeScript for the server packages, the web app and the e2e suite
	npm run typecheck

test: ## Vitest with at most two workers
	npm test

test-e2e: ## Playwright smoke run against the production build
	npm run test:e2e

screenshots: ## Recapture docs/screenshots
	npm run screenshots

ci: ## Lint, typecheck, test and build, as CI runs them
	npm run ci

docker-config: ## Validate docker-compose.yml without starting a container
	docker compose config --quiet
