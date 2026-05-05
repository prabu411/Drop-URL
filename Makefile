# ============================================================================
#  DropURL — Project Makefile
# ============================================================================
#  Usage:  make <target>
#  Run `make help` to see all available targets.
# ============================================================================

# ---- Configuration ---------------------------------------------------------
FRONTEND_DIR   := dropurl
BACKEND_DIR    := dropurl-backend
MIGRATIONS_DIR := $(BACKEND_DIR)/migrations

# Docker image names
FRONTEND_IMAGE := dropurl-frontend
BACKEND_IMAGE  := dropurl-backend

# Database (override via env or CLI: make migrate DB_HOST=myhost)
DB_HOST     ?= localhost
DB_PORT     ?= 5432
DB_NAME     ?= dropurl
DB_USER     ?= suryatk
DB_PASS     ?= qazplm100
DB_URL      := postgresql://$(DB_USER):$(DB_PASS)@$(DB_HOST):$(DB_PORT)/$(DB_NAME)

.PHONY: help
help: ## Show this help message
	@echo ""
	@echo "  DropURL — Available targets"
	@echo "  ═══════════════════════════════════════════════"
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | \
		awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-22s\033[0m %s\n", $$1, $$2}'
	@echo ""

# ============================================================================
#  Development
# ============================================================================

.PHONY: dev-frontend
dev-frontend: ## Start frontend dev server (Vite)
	cd $(FRONTEND_DIR) && bun run dev

.PHONY: dev-backend
dev-backend: ## Start backend dev server (Spring Boot)
	cd $(BACKEND_DIR) && ./mvnw spring-boot:run

.PHONY: dev
dev: ## Start both frontend and backend (requires terminal multiplexer)
	@echo "Starting backend..."
	@cd $(BACKEND_DIR) && ./mvnw spring-boot:run &
	@echo "Starting frontend..."
	@cd $(FRONTEND_DIR) && bun run dev

# ============================================================================
#  Build
# ============================================================================

.PHONY: build-frontend
build-frontend: ## Build frontend for production
	cd $(FRONTEND_DIR) && bun install --frozen-lockfile && bun run build

.PHONY: build-backend
build-backend: ## Build backend JAR (skip tests)
	cd $(BACKEND_DIR) && ./mvnw package -DskipTests -B

.PHONY: build
build: build-frontend build-backend ## Build both frontend and backend

# ============================================================================
#  Docker
# ============================================================================

.PHONY: docker-build-frontend
docker-build-frontend: ## Build frontend Docker image
	docker build -t $(FRONTEND_IMAGE) $(FRONTEND_DIR)

.PHONY: docker-build-backend
docker-build-backend: ## Build backend Docker image
	docker build -t $(BACKEND_IMAGE) $(BACKEND_DIR)

.PHONY: docker-build
docker-build: docker-build-frontend docker-build-backend ## Build all Docker images

.PHONY: docker-run-frontend
docker-run-frontend: ## Run frontend container (port 3000)
	docker run --rm -p 3000:80 $(FRONTEND_IMAGE)

.PHONY: docker-run-backend
docker-run-backend: ## Run backend container (port 8080)
	docker run --rm -p 8080:8080 \
		-e SPRING_DATASOURCE_URL=jdbc:postgresql://host.docker.internal:$(DB_PORT)/$(DB_NAME) \
		-e SPRING_DATASOURCE_USERNAME=$(DB_USER) \
		-e SPRING_DATASOURCE_PASSWORD=$(DB_PASS) \
		$(BACKEND_IMAGE)

.PHONY: docker-stop
docker-stop: ## Stop all DropURL containers
	@docker ps -q --filter "ancestor=$(FRONTEND_IMAGE)" | xargs -r docker stop
	@docker ps -q --filter "ancestor=$(BACKEND_IMAGE)" | xargs -r docker stop

# ============================================================================
#  Database Migrations (Goose)
# ============================================================================

.PHONY: migrate
migrate: ## Run all pending migrations
	goose -dir $(MIGRATIONS_DIR) postgres "$(DB_URL)" up

.PHONY: migrate-down
migrate-down: ## Rollback the last migration
	goose -dir $(MIGRATIONS_DIR) postgres "$(DB_URL)" down

.PHONY: migrate-status
migrate-status: ## Show migration status
	goose -dir $(MIGRATIONS_DIR) postgres "$(DB_URL)" status

.PHONY: migrate-reset
migrate-reset: ## Rollback all migrations
	goose -dir $(MIGRATIONS_DIR) postgres "$(DB_URL)" reset

.PHONY: migrate-create
migrate-create: ## Create a new migration (usage: make migrate-create NAME=add_column)
	@if [ -z "$(NAME)" ]; then echo "Error: NAME is required. Usage: make migrate-create NAME=add_column"; exit 1; fi
	goose -dir $(MIGRATIONS_DIR) create $(NAME) sql

# ============================================================================
#  Testing & Quality
# ============================================================================

.PHONY: test-backend
test-backend: ## Run backend tests
	cd $(BACKEND_DIR) && ./mvnw test

.PHONY: lint-frontend
lint-frontend: ## Lint frontend code
	cd $(FRONTEND_DIR) && bun run lint

.PHONY: test
test: test-backend lint-frontend ## Run all tests and linting

# ============================================================================
#  Cleanup
# ============================================================================

.PHONY: clean-frontend
clean-frontend: ## Remove frontend build artifacts
	rm -rf $(FRONTEND_DIR)/dist $(FRONTEND_DIR)/node_modules

.PHONY: clean-backend
clean-backend: ## Remove backend build artifacts
	cd $(BACKEND_DIR) && ./mvnw clean

.PHONY: clean
clean: clean-frontend clean-backend ## Remove all build artifacts

.PHONY: docker-clean
docker-clean: ## Remove DropURL Docker images
	docker rmi -f $(FRONTEND_IMAGE) $(BACKEND_IMAGE) 2>/dev/null || true
