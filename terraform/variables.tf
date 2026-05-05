# ============================================================================
#  Variables
# ============================================================================

# ---- General ---------------------------------------------------------------
variable "aws_region" {
  description = "AWS region to deploy into"
  type        = string
  default     = "ap-south-1"
}

variable "environment" {
  description = "Deployment environment (dev, staging, prod)"
  type        = string
  default     = "prod"
}

variable "project_name" {
  description = "Project name used for resource naming"
  type        = string
  default     = "dropurl"
}

# ---- Networking ------------------------------------------------------------
variable "vpc_cidr" {
  description = "CIDR block for the VPC"
  type        = string
  default     = "10.0.0.0/16"
}

variable "availability_zones" {
  description = "List of AZs to deploy across"
  type        = list(string)
  default     = ["ap-south-1a", "ap-south-1b"]
}

variable "public_subnet_cidrs" {
  description = "CIDR blocks for public subnets (one per AZ)"
  type        = list(string)
  default     = ["10.0.1.0/24", "10.0.2.0/24"]
}

variable "private_subnet_cidrs" {
  description = "CIDR blocks for private subnets (one per AZ)"
  type        = list(string)
  default     = ["10.0.10.0/24", "10.0.20.0/24"]
}

# ---- Database (RDS) --------------------------------------------------------
variable "db_name" {
  description = "PostgreSQL database name"
  type        = string
  default     = "dropurl"
}

variable "db_username" {
  description = "Database master username"
  type        = string
  default     = "dropurl_admin"
  sensitive   = true
}

variable "db_password" {
  description = "Database master password"
  type        = string
  sensitive   = true
}

variable "db_instance_class" {
  description = "RDS instance type"
  type        = string
  default     = "db.t3.micro"
}

# ---- ECS ------------------------------------------------------------------
variable "frontend_cpu" {
  description = "CPU units for frontend task (1 vCPU = 1024)"
  type        = number
  default     = 256
}

variable "frontend_memory" {
  description = "Memory (MiB) for frontend task"
  type        = number
  default     = 512
}

variable "backend_cpu" {
  description = "CPU units for backend task"
  type        = number
  default     = 512
}

variable "backend_memory" {
  description = "Memory (MiB) for backend task"
  type        = number
  default     = 1024
}

variable "frontend_desired_count" {
  description = "Number of frontend task replicas"
  type        = number
  default     = 2
}

variable "backend_desired_count" {
  description = "Number of backend task replicas"
  type        = number
  default     = 2
}

variable "frontend_image" {
  description = "Docker image for frontend (ECR URI or GHCR)"
  type        = string
  default     = ""
}

variable "backend_image" {
  description = "Docker image for backend (ECR URI or GHCR)"
  type        = string
  default     = ""
}
