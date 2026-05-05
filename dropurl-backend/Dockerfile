# ---- Stage 1: Build ----
FROM eclipse-temurin:21-jdk AS builder

WORKDIR /app

# Copy Maven wrapper and POM first for dependency caching
COPY mvnw ./
COPY .mvn .mvn
COPY pom.xml ./

# Make the Maven wrapper executable
RUN chmod +x mvnw

# Download dependencies (cached unless pom.xml changes)
RUN ./mvnw dependency:go-offline -B

# Copy the source code
COPY src src

# Build the application JAR (skip tests for faster builds)
RUN ./mvnw package -DskipTests -B

# ---- Stage 2: Run ----
FROM eclipse-temurin:21-jre AS production

WORKDIR /app

# Install Goose for database migrations
RUN apt-get update && \
    apt-get install -y --no-install-recommends curl && \
    curl -fsSL https://raw.githubusercontent.com/pressly/goose/master/install.sh | sh && \
    apt-get purge -y curl && \
    apt-get autoremove -y && \
    rm -rf /var/lib/apt/lists/*

# Copy migration files
COPY migrations/ /app/migrations/

# Copy the built JAR from the builder stage
COPY --from=builder /app/target/*.jar app.jar

# Copy entrypoint script
COPY entrypoint.sh /app/entrypoint.sh
RUN chmod +x /app/entrypoint.sh

# Spring Boot default port
EXPOSE 8080

# Use environment variables for database config (override at runtime)
ENV SPRING_DATASOURCE_URL=jdbc:postgresql://host.docker.internal:5432/dropurl
ENV SPRING_DATASOURCE_USERNAME=suryatk
ENV SPRING_DATASOURCE_PASSWORD=qazplm100

ENTRYPOINT ["/app/entrypoint.sh"]
