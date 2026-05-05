#!/bin/bash
set -e

# ---- Build the Goose connection string from Spring datasource env vars ----
# SPRING_DATASOURCE_URL format: jdbc:postgresql://host:port/dbname
# Strip "jdbc:" prefix to get a standard URI for Goose
GOOSE_DBSTRING=$(echo "$SPRING_DATASOURCE_URL" | sed 's|^jdbc:||')

# Inject credentials into the connection string
# postgresql://host:port/dbname → postgresql://user:pass@host:port/dbname
GOOSE_DBSTRING=$(echo "$GOOSE_DBSTRING" | sed "s|postgresql://|postgresql://${SPRING_DATASOURCE_USERNAME}:${SPRING_DATASOURCE_PASSWORD}@|")

echo "==> Running Goose migrations..."
goose -dir /app/migrations postgres "$GOOSE_DBSTRING" up

echo "==> Starting Spring Boot application..."
exec java -jar /app/app.jar
