# DropURL — AWS Infrastructure Documentation

> Terraform-managed AWS infrastructure for deploying the DropURL URL shortener application using **ECS Fargate**, **RDS PostgreSQL**, and a custom **VPC**.

---

## Table of Contents

- [Architecture Overview](#architecture-overview)
- [Infrastructure Components](#infrastructure-components)
  - [VPC & Networking](#vpc--networking)
  - [Security Groups](#security-groups)
  - [Application Load Balancer](#application-load-balancer)
  - [ECS Fargate](#ecs-fargate)
  - [RDS PostgreSQL](#rds-postgresql)
  - [ECR Repositories](#ecr-repositories)
  - [IAM Roles](#iam-roles)
  - [CloudWatch Logging](#cloudwatch-logging)
- [File Structure](#file-structure)
- [Prerequisites](#prerequisites)
- [Deployment Guide](#deployment-guide)
  - [Step 1: Configure Variables](#step-1-configure-variables)
  - [Step 2: Push Docker Images](#step-2-push-docker-images)
  - [Step 3: Deploy Infrastructure](#step-3-deploy-infrastructure)
  - [Step 4: Run Database Migrations](#step-4-run-database-migrations)
  - [Step 5: Verify Deployment](#step-5-verify-deployment)
- [Configuration Reference](#configuration-reference)
- [Cost Estimation](#cost-estimation)
- [Operational Runbook](#operational-runbook)
- [Tear Down](#tear-down)

---

## Architecture Overview

```
                           ┌──────────────────────────────────────────────────────────┐
                           │                     VPC (10.0.0.0/16)                    │
                           │                                                          │
       Internet            │  ┌─────────── Public Subnets ──────────┐                 │
          │                │  │                                     │                 │
          ▼                │  │  ┌──────────────────────────────┐   │                 │
    ┌───────────┐          │  │  │   Application Load Balancer  │   │                 │
    │   Users   │ ────────►│  │  │   (Internet-facing, HTTP)    │   │                 │
    └───────────┘          │  │  └──────┬──────────────┬────────┘   │                 │
                           │  │         │              │            │                 │
                           │  │  ┌──────┘    ┌─────────┘            │                 │
                           │  │  │           │                      │                 │
                           │  │  │    ┌──────────────┐              │                 │
                           │  │  │    │ NAT Gateway  │──► Internet  │                 │
                           │  │  │    └──────────────┘  (outbound)  │                 │
                           │  └──┼───────────────────────────────────┘                 │
                           │     │           │                                         │
                           │  ┌──┼───────────┼────── Private Subnets ────────────┐     │
                           │  │  │           │                                   │     │
                           │  │  │  /* paths │  /api/* paths                     │     │
                           │  │  ▼           ▼                                   │     │
                           │  │ ┌─────────┐ ┌─────────┐                          │     │
                           │  │ │Frontend │ │Backend  │                          │     │
                           │  │ │ Service │ │ Service │                          │     │
                           │  │ │(Nginx + │ │(Spring  │                          │     │
                           │  │ │ React)  │ │ Boot)   │                          │     │
                           │  │ │ :80     │ │ :8080   │                          │     │
                           │  │ └─────────┘ └────┬────┘                          │     │
                           │  │                  │                               │     │
                           │  │                  │ :5432                         │     │
                           │  │                  ▼                               │     │
                           │  │           ┌─────────────┐                        │     │
                           │  │           │     RDS     │                        │     │
                           │  │           │ PostgreSQL  │                        │     │
                           │  │           │   16.4      │                        │     │
                           │  │           └─────────────┘                        │     │
                           │  └──────────────────────────────────────────────────┘     │
                           └──────────────────────────────────────────────────────────┘
```

**Key Design Decisions:**

| Decision | Rationale |
|---|---|
| **Fargate** (not EC2) | No server management overhead; pay-per-task pricing |
| **Private subnets** for ECS + RDS | No direct internet exposure; all traffic flows through ALB |
| **NAT Gateway** | Allows private subnet tasks to pull Docker images from ECR |
| **Multi-AZ subnets** | High availability across `ap-south-1a` and `ap-south-1b` |
| **Path-based routing** | Single ALB serves both frontend and backend via URL path rules |

---

## Infrastructure Components

### VPC & Networking

**File:** `vpc.tf`

| Resource | Details |
|---|---|
| VPC | `10.0.0.0/16` — 65,536 IP addresses |
| Public Subnet 1 | `10.0.1.0/24` in `ap-south-1a` — ALB, NAT Gateway |
| Public Subnet 2 | `10.0.2.0/24` in `ap-south-1b` — ALB (multi-AZ) |
| Private Subnet 1 | `10.0.10.0/24` in `ap-south-1a` — ECS tasks, RDS |
| Private Subnet 2 | `10.0.20.0/24` in `ap-south-1b` — ECS tasks, RDS (standby) |
| Internet Gateway | Provides internet access to public subnets |
| NAT Gateway | Placed in public subnet 1; enables outbound-only internet for private subnets |
| Route Tables | Public → IGW, Private → NAT GW |

**Traffic Flow:**
```
Inbound:  Internet → IGW → ALB (public) → ECS (private)
Outbound: ECS (private) → NAT GW (public) → IGW → Internet (e.g., ECR pull)
```

---

### Security Groups

**File:** `security-groups.tf`

Implements a layered, least-privilege security model:

```
Internet ──► [ALB SG] ──► [Frontend SG] ──► (no further access)
                    └────► [Backend SG]  ──► [RDS SG]
```

| Security Group | Inbound | Source | Port |
|---|---|---|---|
| `dropurl-alb-sg` | HTTP | `0.0.0.0/0` (public) | 80 |
| `dropurl-alb-sg` | HTTPS | `0.0.0.0/0` (public) | 443 |
| `dropurl-frontend-sg` | HTTP | ALB SG only | 80 |
| `dropurl-backend-sg` | HTTP | ALB SG only | 8080 |
| `dropurl-rds-sg` | PostgreSQL | Backend SG only | 5432 |

> **Note:** RDS is only accessible from backend ECS tasks — never from the internet or frontend.

---

### Application Load Balancer

**File:** `alb.tf`

| Property | Value |
|---|---|
| Type | Internet-facing, Application (Layer 7) |
| Subnets | Both public subnets (multi-AZ) |
| Listener | HTTP on port 80 |

**Routing Rules:**

| Priority | Path Pattern | Target | Port | Health Check |
|---|---|---|---|---|
| Default | `/*` | Frontend service | 80 | `GET /` → 200 |
| 100 | `/api/*` | Backend service | 8080 | `GET /actuator/health` → 200 |

> **Production Tip:** Add an HTTPS listener (port 443) with an ACM certificate and redirect HTTP → HTTPS.

---

### ECS Fargate

**File:** `ecs.tf`

**Cluster:** `dropurl-cluster` with Container Insights enabled.

| Service | CPU | Memory | Replicas | Container Port | Image Source |
|---|---|---|---|---|---|
| Frontend | 256 (0.25 vCPU) | 512 MiB | 2 | 80 | ECR `dropurl-frontend` |
| Backend | 512 (0.5 vCPU) | 1024 MiB | 2 | 8080 | ECR `dropurl-backend` |

**Backend Environment Variables (injected at runtime):**

| Variable | Value |
|---|---|
| `SPRING_DATASOURCE_URL` | `jdbc:postgresql://<rds-endpoint>/dropurl` |
| `SPRING_DATASOURCE_USERNAME` | From `var.db_username` |
| `SPRING_DATASOURCE_PASSWORD` | From `var.db_password` |

Both services run in **private subnets** with no public IP. Traffic reaches them exclusively through the ALB.

---

### RDS PostgreSQL

**File:** `rds.tf`

| Property | Value |
|---|---|
| Engine | PostgreSQL 16.4 |
| Instance Class | `db.t3.micro` (configurable) |
| Storage | 20 GB gp3, auto-scales to 100 GB |
| Encryption | Enabled (at rest) |
| Multi-AZ | Disabled (enable for production HA) |
| Public Access | **Disabled** |
| Backup Retention | 7 days |
| Backup Window | 03:00–04:00 UTC |
| Maintenance Window | Sunday 04:00–05:00 UTC |
| Parameter Group | Custom: connection logging enabled |

---

### ECR Repositories

**File:** `ecr.tf`

| Repository | Scan on Push | Lifecycle Policy |
|---|---|---|
| `dropurl-frontend` | ✅ | Keep last 10 images |
| `dropurl-backend` | ✅ | Keep last 10 images |

Images older than the 10 most recent are automatically expired to reduce storage costs.

---

### IAM Roles

**File:** `iam.tf`

| Role | Purpose | Permissions |
|---|---|---|
| `dropurl-ecs-execution-role` | ECS agent (pull images, push logs) | `AmazonECSTaskExecutionRolePolicy` + SSM read |
| `dropurl-ecs-task-role` | Running container identity | Minimal (extend as needed) |

---

### CloudWatch Logging

**Defined in:** `ecs.tf`

| Log Group | Retention |
|---|---|
| `/ecs/dropurl-frontend` | 30 days |
| `/ecs/dropurl-backend` | 30 days |

All container stdout/stderr is shipped to CloudWatch via the `awslogs` driver.

---

## File Structure

```
terraform/
├── main.tf                    # Provider config, version constraints
├── variables.tf               # All input variables
├── outputs.tf                 # Key resource outputs (ALB DNS, RDS endpoint, etc.)
├── vpc.tf                     # VPC, subnets, IGW, NAT GW, route tables
├── security-groups.tf         # ALB, Frontend, Backend, RDS security groups
├── alb.tf                     # Load balancer, target groups, listener rules
├── ecr.tf                     # Container registries + lifecycle policies
├── iam.tf                     # ECS execution and task roles
├── ecs.tf                     # Fargate cluster, task definitions, services, logs
├── rds.tf                     # PostgreSQL instance + parameter group
├── terraform.tfvars.example   # Template for user-specific configuration
└── .gitignore                 # Prevents state/secrets from being committed
```

---

## Prerequisites

| Tool | Version | Purpose |
|---|---|---|
| [Terraform](https://developer.hashicorp.com/terraform/install) | ≥ 1.5 | Infrastructure provisioning |
| [AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/install-cliv2.html) | v2 | Authentication and ECR push |
| [Docker](https://docs.docker.com/get-docker/) | Latest | Building container images |
| [Goose](https://github.com/pressly/goose) | Latest | Database migrations |

**AWS credentials** must be configured:
```bash
aws configure
# or export AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY
```

---

## Deployment Guide

### Step 1: Configure Variables

```bash
cd terraform
cp terraform.tfvars.example terraform.tfvars
```

Edit `terraform.tfvars` — at minimum, set a **strong database password**:

```hcl
db_password = "YourStrongP@ssw0rd!"
```

### Step 2: Push Docker Images

After Terraform creates the ECR repositories, build and push images:

```bash
# Authenticate Docker with ECR
aws ecr get-login-password --region ap-south-1 | \
  docker login --username AWS --password-stdin <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com

# Build and push frontend
docker build -t <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com/dropurl-frontend:latest ./dropurl
docker push <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com/dropurl-frontend:latest

# Build and push backend
docker build -t <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com/dropurl-backend:latest ./dropurl-backend
docker push <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com/dropurl-backend:latest
```

> Replace `<ACCOUNT_ID>` with your AWS account ID. You can get it with `aws sts get-caller-identity --query Account --output text`.

### Step 3: Deploy Infrastructure

```bash
cd terraform

# Initialize Terraform (downloads providers)
terraform init

# Preview what will be created
terraform plan

# Apply (creates all resources)
terraform apply
```

Terraform will output:
```
alb_dns_name    = "dropurl-alb-XXXXXXXXX.ap-south-1.elb.amazonaws.com"
rds_endpoint    = "dropurl-db.XXXXXXXXX.ap-south-1.rds.amazonaws.com:5432"
ecr_frontend_url = "XXXXXXXXX.dkr.ecr.ap-south-1.amazonaws.com/dropurl-frontend"
ecr_backend_url  = "XXXXXXXXX.dkr.ecr.ap-south-1.amazonaws.com/dropurl-backend"
```

### Step 4: Run Database Migrations

The backend container's `entrypoint.sh` runs Goose migrations automatically on startup. To run them manually:

```bash
goose -dir dropurl-backend/migrations postgres \
  "postgresql://<db_username>:<db_password>@<rds_endpoint>/dropurl" up
```

> **Note:** Since RDS is in a private subnet, you'll need to run this from within the VPC (e.g., via an ECS exec session or a bastion host).

### Step 5: Verify Deployment

1. Open the ALB DNS URL in your browser:
   ```
   http://dropurl-alb-XXXXXXXXX.ap-south-1.elb.amazonaws.com
   ```
2. Verify the frontend loads
3. Test the backend API:
   ```bash
   curl http://<ALB_DNS>/api/health
   ```
4. Check ECS service status:
   ```bash
   aws ecs describe-services \
     --cluster dropurl-cluster \
     --services dropurl-frontend dropurl-backend \
     --query 'services[].{name:serviceName,status:status,running:runningCount,desired:desiredCount}'
   ```

---

## Configuration Reference

| Variable | Default | Description |
|---|---|---|
| `aws_region` | `ap-south-1` | AWS region |
| `environment` | `prod` | Environment tag |
| `project_name` | `dropurl` | Prefix for all resource names |
| `vpc_cidr` | `10.0.0.0/16` | VPC CIDR block |
| `availability_zones` | `[ap-south-1a, ap-south-1b]` | Deployment AZs |
| `db_name` | `dropurl` | PostgreSQL database name |
| `db_username` | `dropurl_admin` | DB master username |
| `db_password` | — | **Required.** DB master password |
| `db_instance_class` | `db.t3.micro` | RDS instance size |
| `frontend_cpu` / `memory` | `256` / `512` | Frontend Fargate sizing |
| `backend_cpu` / `memory` | `512` / `1024` | Backend Fargate sizing |
| `frontend_desired_count` | `2` | Frontend task replicas |
| `backend_desired_count` | `2` | Backend task replicas |

---

## Cost Estimation

Approximate monthly costs for the default configuration (`ap-south-1`):

| Resource | Specification | Estimated Cost |
|---|---|---|
| NAT Gateway | 1 × data processing | ~$35/mo + data |
| ALB | 1 × application LB | ~$18/mo + LCU |
| ECS Fargate (Frontend) | 2 × 0.25 vCPU / 0.5 GB | ~$15/mo |
| ECS Fargate (Backend) | 2 × 0.5 vCPU / 1 GB | ~$30/mo |
| RDS PostgreSQL | 1 × db.t3.micro / 20 GB | ~$15/mo |
| ECR | Image storage | ~$1/mo |
| CloudWatch | Log storage + ingestion | ~$3/mo |
| **Total** | | **~$117/mo** |

> **Cost Reduction Tips:**
> - Use `desired_count = 1` for non-production environments
> - Replace NAT Gateway with a NAT instance (`t3.micro`) to save ~$30/mo
> - Use RDS `db.t3.micro` with single-AZ (already the default)

---

## Operational Runbook

### View Container Logs

```bash
# Frontend logs
aws logs tail /ecs/dropurl-frontend --follow

# Backend logs
aws logs tail /ecs/dropurl-backend --follow
```

### Force New Deployment (pull latest image)

```bash
aws ecs update-service \
  --cluster dropurl-cluster \
  --service dropurl-frontend \
  --force-new-deployment

aws ecs update-service \
  --cluster dropurl-cluster \
  --service dropurl-backend \
  --force-new-deployment
```

### Scale Services

```bash
# Scale backend to 3 replicas
aws ecs update-service \
  --cluster dropurl-cluster \
  --service dropurl-backend \
  --desired-count 3
```

Or update `terraform.tfvars` and re-apply:
```hcl
backend_desired_count = 3
```

### Connect to RDS (via ECS Exec)

```bash
# Enable ECS Exec on the backend service (one-time)
aws ecs update-service \
  --cluster dropurl-cluster \
  --service dropurl-backend \
  --enable-execute-command

# Exec into a running backend task
TASK_ARN=$(aws ecs list-tasks --cluster dropurl-cluster --service dropurl-backend --query 'taskArns[0]' --output text)
aws ecs execute-command \
  --cluster dropurl-cluster \
  --task $TASK_ARN \
  --container backend \
  --interactive \
  --command "/bin/bash"
```

---

## Tear Down

```bash
cd terraform
terraform destroy
```

> **Warning:** This will delete **all resources** including the RDS database and its data. Ensure you have backups before destroying.

---

## Future Enhancements

| Enhancement | Description |
|---|---|
| **HTTPS** | Add ACM certificate + HTTPS listener on ALB |
| **Custom Domain** | Route53 hosted zone + alias record to ALB |
| **Auto Scaling** | ECS service auto-scaling based on CPU/memory |
| **Secrets Manager** | Move DB credentials from env vars to AWS Secrets Manager |
| **S3 Remote State** | Uncomment the S3 backend in `main.tf` for team collaboration |
| **Multi-AZ RDS** | Set `multi_az = true` for production HA |
| **WAF** | Attach AWS WAF to ALB for DDoS/bot protection |
