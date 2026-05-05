#!/bin/bash
set -e

# Change to the DropURL root directory
cd /home/suryatk/DropURL

echo "================================================="
echo "🚀 STEP 1: Recreating Infrastructure & Getting ECR URLs"
echo "================================================="
cd terraform
terraform init
terraform apply -auto-approve

# Fetch ECR URLs from Terraform outputs
ECR_FRONTEND_URL=$(terraform output -raw ecr_frontend_url)
ECR_BACKEND_URL=$(terraform output -raw ecr_backend_url)
ALB_DNS_NAME=$(terraform output -raw alb_dns_name)

# Extract AWS Account ID and Region from the ECR URL
AWS_ACCOUNT_ID=$(echo $ECR_FRONTEND_URL | cut -d'.' -f1)
REGION=$(echo $ECR_FRONTEND_URL | cut -d'.' -f4)

echo ""
echo "================================================="
echo "🔑 STEP 2: Logging into AWS ECR"
echo "================================================="
aws ecr get-login-password --region $REGION | docker login --username AWS --password-stdin "$AWS_ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com"

echo ""
echo "================================================="
echo "⚙️ STEP 3: Building & Pushing Backend Image"
echo "================================================="
cd ../dropurl-backend
docker build -t dropurl-backend .
docker tag dropurl-backend:latest $ECR_BACKEND_URL:latest
docker push $ECR_BACKEND_URL:latest

echo ""
echo "================================================="
echo "🎨 STEP 4: Building & Pushing Frontend Image"
echo "================================================="
cd ../dropurl
docker build -t dropurl-frontend .
docker tag dropurl-frontend:latest $ECR_FRONTEND_URL:latest
docker push $ECR_FRONTEND_URL:latest

echo ""
echo "================================================="
echo "🔄 STEP 5: Forcing ECS to Start Containers"
echo "================================================="
# Assuming var.project_name is "dropurl"
aws ecs update-service --cluster dropurl-cluster --service dropurl-backend --force-new-deployment --region $REGION
aws ecs update-service --cluster dropurl-cluster --service dropurl-frontend --force-new-deployment --region $REGION

echo ""
echo "================================================="
echo "✅ DEPLOYMENT COMPLETE!"
echo "Give it 3-5 minutes for the health checks to pass."
echo "Your app will be available at: http://$ALB_DNS_NAME"
echo "================================================="