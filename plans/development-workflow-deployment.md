# AI Resume Builder MVP V1 - Development Workflow and Deployment Strategy

## Overview

This document outlines the comprehensive development workflow and deployment strategy for the AI Resume Builder MVP V1. The strategy covers the entire software development lifecycle, from local development setup to production deployment, including CI/CD pipelines, monitoring, and maintenance procedures.

## Development Workflow

### 1. Development Environment Setup

#### Prerequisites
- Node.js 18+ or Bun 1.0+
- Docker and Docker Compose
- Git
- Supabase CLI (optional)
- Redis CLI (optional)

#### Local Development Setup

```bash
# Clone the repository
git clone https://github.com/your-org/resume-builder-BE.git
cd resume-builder-BE

# Install dependencies
bun install

# Copy environment variables
cp .env.example .env.local

# Start local development environment
bun run dev
```

#### Docker-based Development

```bash
# Start all services (app, redis, nginx)
docker-compose -f docker-compose.dev.yml up -d

# View logs
docker-compose -f docker-compose.dev.yml logs -f app

# Stop services
docker-compose -f docker-compose.dev.yml down
```

### 2. Git Workflow

#### Branch Strategy

```mermaid
graph TB
    subgraph "Branch Types"
        main[main/main]
        develop[develop]
        feature[feature/*]
        hotfix[hotfix/*]
        release[release/*]
    end
    
    main -->|Production| develop
    develop -->|Development| feature
    feature -->|Pull Request| develop
    develop -->|Release| release
    release -->|Pull Request| main
    main -->|Hotfix| hotfix
    hotfix -->|Pull Request| main
    hotfix -->|Pull Request| develop
```

#### Branch Naming Conventions

- **main**: Production-ready code (protected branch)
- **develop**: Integration branch for next release
- **feature/**: Feature branches (e.g., `feature/user-authentication`)
- **hotfix/**: Critical bug fixes (e.g., `hotfix/security-patch`)
- **release/**: Release preparation (e.g., `release/v1.0.0`)

#### Commit Message Convention

```
<type>(<scope>): <subject>

<body>

<footer>
```

**Types:**
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes
- `refactor`: Code refactoring
- `perf`: Performance improvements
- `test`: Test changes
- `chore`: Build process or auxiliary tool changes

**Examples:**
```
feat(auth): implement Google OAuth authentication

Add Google OAuth integration using Supabase auth service.
Includes token validation and user session management.

Closes #123
```

```
fix(queue): handle job retry failures properly

Add proper error handling for BullMQ job retries.
Prevents infinite retry loops for failed jobs.

Closes #456
```

### 3. Code Quality and Review Process

#### Pre-commit Hooks

```json
// .husky/pre-commit
#!/bin/sh
. "$(dirname -- "$0")/_/husky.sh"

bun run lint
bun run format
bun run typecheck
bun run test
```

#### Pull Request Process

1. **Create PR**: Create a pull request from feature branch to `develop`
2. **Automated Checks**: CI/CD pipeline runs automatically
3. **Code Review**: At least one team member review required
4. **Approval**: PR must be approved before merging
5. **Merge**: Merge using squash or rebase strategy

#### Pull Request Template

```markdown
## Description
[Describe the changes made in this PR]

## Type of Change
- [ ] Bug fix (non-breaking change which fixes an issue)
- [ ] New feature (non-breaking change which adds functionality)
- [ ] Breaking change (fix or feature that would cause existing functionality to not work as expected)
- [ ] Documentation update

## Checklist
- [ ] My code follows the style guidelines of this project
- [ ] I have performed a self-review of my own code
- [ ] I have commented my code, particularly in hard-to-understand areas
- [ ] I have made corresponding changes to the documentation
- [ ] My changes generate no new warnings
- [ ] I have added tests that prove my fix is effective or that my feature works
- [ ] New and existing unit tests pass locally with my changes
- [ ] Any dependent changes have been merged and published in downstream modules

## Related Issues
Closes #[issue number]
```

### 4. Testing Strategy

#### Test Types

```mermaid
graph TD
    subgraph "Test Pyramid"
        UT[Unit Tests]
        IT[Integration Tests]
        E2E[End-to-End Tests]
    end
    
    UT -->|70%| IT
    IT -->|20%| E2E
    E2E -->|10%| Production
```

#### Test Structure

```
tests/
├── unit/           # Unit tests (70%)
│   ├── auth/
│   ├── users/
│   ├── resumes/
│   ├── queue/
│   ├── socket/
│   └── shared/
├── integration/    # Integration tests (20%)
│   ├── auth/
│   ├── users/
│   ├── resumes/
│   ├── queue/
│   └── socket/
└── e2e/           # End-to-end tests (10%)
    ├── auth.e2e.spec.ts
    ├── users.e2e.spec.ts
    ├── resumes.e2e.spec.ts
    └── api.e2e.spec.ts
```

#### Test Commands

```bash
# Run all tests
bun test

# Run unit tests only
bun test tests/unit

# Run integration tests only
bun test tests/integration

# Run e2e tests only
bun test tests/e2e

# Run tests with coverage
bun test --coverage

# Run tests in watch mode
bun test --watch
```

### 5. Continuous Integration/Continuous Deployment (CI/CD)

#### GitHub Actions Workflows

##### CI Pipeline (.github/workflows/ci.yml)

```yaml
name: Continuous Integration

on:
  push:
    branches: [ main, develop, feature/* ]
  pull_request:
    branches: [ main, develop ]

jobs:
  test:
    runs-on: ubuntu-latest
    
    services:
      redis:
        image: redis:7-alpine
        ports:
          - 6379:6379
        options: --requirepass testpassword
    
    steps:
    - uses: actions/checkout@v3
    
    - name: Setup Bun
      uses: oven-sh/setup-bun@v1
      with:
        bun-version: latest
    
    - name: Install dependencies
      run: bun install --frozen-lockfile
    
    - name: Run linter
      run: bun run lint
    
    - name: Run type check
      run: bun run typecheck
    
    - name: Run unit tests
      run: bun test tests/unit --coverage
      env:
        REDIS_HOST: localhost
        REDIS_PASSWORD: testpassword
        NODE_ENV: test
    
    - name: Run integration tests
      run: bun test tests/integration
      env:
        REDIS_HOST: localhost
        REDIS_PASSWORD: testpassword
        NODE_ENV: test
    
    - name: Upload coverage to Codecov
      uses: codecov/codecov-action@v3
      with:
        file: ./coverage/lcov.info
        flags: unittests
        name: codecov-umbrella
        fail_ci_if_error: true

  security:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v3
    
    - name: Run security audit
      run: bun audit
    
    - name: Run Snyk security scan
      uses: snyk/actions/node@master
      env:
        SNYK_TOKEN: ${{ secrets.SNYK_TOKEN }}
```

##### CD Pipeline (.github/workflows/cd.yml)

```yaml
name: Continuous Deployment

on:
  push:
    branches: [ main ]
  pull_request:
    types: [closed]
    branches: [ main ]

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    if: github.event_name == 'push' || (github.event_name == 'pull_request' && github.event.pull_request.merged == true)
    
    steps:
    - uses: actions/checkout@v3
    
    - name: Setup Bun
      uses: oven-sh/setup-bun@v1
      with:
        bun-version: latest
    
    - name: Install dependencies
      run: bun install --frozen-lockfile
    
    - name: Build application
      run: bun run build
    
    - name: Build Docker image
      run: bun run docker:build
    
    - name: Login to Docker Hub
      uses: docker/login-action@v2
      with:
        username: ${{ secrets.DOCKER_USERNAME }}
        password: ${{ secrets.DOCKER_PASSWORD }}
    
    - name: Tag and push Docker image
      run: |
        docker tag resume-builder-be:latest ${{ secrets.DOCKER_USERNAME }}/resume-builder-be:latest
        docker tag resume-builder-be:latest ${{ secrets.DOCKER_USERNAME }}/resume-builder-be:${{ github.sha }}
        docker push ${{ secrets.DOCKER_USERNAME }}/resume-builder-be:latest
        docker push ${{ secrets.DOCKER_USERNAME }}/resume-builder-be:${{ github.sha }}
    
    - name: Deploy to staging
      if: github.ref == 'refs/heads/main'
      uses: appleboy/ssh-action@v0.1.5
      with:
        host: ${{ secrets.STAGING_HOST }}
        username: ${{ secrets.STAGING_USERNAME }}
        key: ${{ secrets.STAGING_SSH_KEY }}
        script: |
          cd /opt/resume-builder
          docker-compose pull
          docker-compose up -d
          docker system prune -f
    
    - name: Deploy to production
      if: github.ref == 'refs/heads/main' && contains(github.event.head_commit.message, '[release]')
      uses: appleboy/ssh-action@v0.1.5
      with:
        host: ${{ secrets.PRODUCTION_HOST }}
        username: ${{ secrets.PRODUCTION_USERNAME }}
        key: ${{ secrets.PRODUCTION_SSH_KEY }}
        script: |
          cd /opt/resume-builder
          docker-compose pull
          docker-compose up -d
          docker system prune -f
```

### 6. Deployment Strategy

#### Environments

```mermaid
graph LR
    subgraph "Development"
        LD[Local Development]
        DD[Docker Dev]
    end
    
    subgraph "Testing"
        ST[Staging]
        PT[Pre-production]
    end
    
    subgraph "Production"
        PD[Production]
        DR[Disaster Recovery]
    end
    
    LD -->|Git Push| ST
    DD -->|Docker Compose| ST
    ST -->|Manual Approval| PT
    PT -->|Automated| PD
    PD -->|Backup| DR
```

#### Environment Configuration

##### Development Environment
- **Purpose**: Local development and testing
- **Infrastructure**: Local Docker containers
- **Database**: Local Supabase instance or development project
- **Features**: Hot reload, debug mode, verbose logging
- **Access**: All developers

##### Staging Environment
- **Purpose**: Integration testing and QA
- **Infrastructure**: Cloud-based VMs or containers
- **Database**: Staging Supabase project
- **Features**: Production-like configuration, test data
- **Access**: Development team, QA team

##### Pre-production Environment
- **Purpose**: Final testing before production
- **Infrastructure**: Production-like infrastructure
- **Database**: Production data backup (anonymized)
- **Features**: Production configuration, performance testing
- **Access**: Senior developers, QA team, DevOps

##### Production Environment
- **Purpose**: Live application serving users
- **Infrastructure**: High-availability cloud infrastructure
- **Database**: Production Supabase project
- **Features**: Optimized performance, monitoring, alerts
- **Access**: DevOps team only

#### Deployment Methods

##### Blue-Green Deployment

```mermaid
graph TB
    subgraph "Load Balancer"
        LB[Load Balancer]
    end
    
    subgraph "Blue Environment"
        B1[Server 1]
        B2[Server 2]
        B3[Server 3]
    end
    
    subgraph "Green Environment"
        G1[Server 1]
        G2[Server 2]
        G3[Server 3]
    end
    
    LB -->|Current| B1
    LB -->|Current| B2
    LB -->|Current| B3
    
    LB -.->|Switch| G1
    LB -.->|Switch| G2
    LB -.->|Switch| G3
```

##### Canary Deployment

```mermaid
graph TB
    subgraph "Load Balancer"
        LB[Load Balancer]
    end
    
    subgraph "Production Servers"
        P1[Production 1]
        P2[Production 2]
        P3[Production 3]
        P4[Production 4]
    end
    
    subgraph "Canary Servers"
        C1[Canary 1]
        C2[Canary 2]
    end
    
    LB -->|90% Traffic| P1
    LB -->|90% Traffic| P2
    LB -->|90% Traffic| P3
    LB -->|90% Traffic| P4
    
    LB -->|10% Traffic| C1
    LB -->|10% Traffic| C2
```

### 7. Infrastructure as Code (IaC)

#### Docker Compose for Production

```yaml
version: '3.8'

services:
  app:
    image: ${DOCKER_USERNAME}/resume-builder-be:latest
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - SUPABASE_URL=${SUPABASE_URL}
      - SUPABASE_ANON_KEY=${SUPABASE_ANON_KEY}
      - SUPABASE_SERVICE_ROLE_KEY=${SUPABASE_SERVICE_ROLE_KEY}
      - REDIS_HOST=redis
      - REDIS_PORT=6379
      - REDIS_PASSWORD=${REDIS_PASSWORD}
    depends_on:
      - redis
    volumes:
      - ./logs:/app/logs
      - ./storage:/app/storage
    restart: unless-stopped
    deploy:
      replicas: 3
      update_config:
        parallelism: 1
        delay: 10s
      restart_policy:
        condition: on-failure
        max_attempts: 3
        window: 120s
    networks:
      - resume-builder-network
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    command: redis-server --requirepass ${REDIS_PASSWORD} --appendonly yes
    volumes:
      - redis_data:/data
    restart: unless-stopped
    deploy:
      resources:
        limits:
          memory: 512M
        reservations:
          memory: 256M
    networks:
      - resume-builder-network
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 30s
      timeout: 10s
      retries: 3

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/nginx/ssl
    depends_on:
      - app
    restart: unless-stopped
    networks:
      - resume-builder-network

  prometheus:
    image: prom/prometheus:latest
    ports:
      - "9090:9090"
    volumes:
      - ./monitoring/prometheus.yml:/etc/prometheus/prometheus.yml
      - prometheus_data:/prometheus
    command:
      - '--config.file=/etc/prometheus/prometheus.yml'
      - '--storage.tsdb.path=/prometheus'
      - '--web.console.libraries=/etc/prometheus/console_libraries'
      - '--web.console.templates=/etc/prometheus/consoles'
      - '--storage.tsdb.retention.time=200h'
      - '--web.enable-lifecycle'
    networks:
      - resume-builder-network

  grafana:
    image: grafana/grafana:latest
    ports:
      - "3001:3000"
    volumes:
      - grafana_data:/var/lib/grafana
    environment:
      - GF_SECURITY_ADMIN_PASSWORD=${GRAFANA_PASSWORD}
    networks:
      - resume-builder-network

volumes:
  redis_data:
  prometheus_data:
  grafana_data:

networks:
  resume-builder-network:
    driver: bridge
```

#### Kubernetes Deployment

```yaml
# k8s/namespace.yaml
apiVersion: v1
kind: Namespace
metadata:
  name: resume-builder
---
# k8s/configmap.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config
  namespace: resume-builder
data:
  NODE_ENV: "production"
  PORT: "3000"
  API_VERSION: "v1"
---
# k8s/secret.yaml
apiVersion: v1
kind: Secret
metadata:
  name: app-secrets
  namespace: resume-builder
type: Opaque
data:
  SUPABASE_URL: <base64-encoded-url>
  SUPABASE_ANON_KEY: <base64-encoded-key>
  SUPABASE_SERVICE_ROLE_KEY: <base64-encoded-key>
  REDIS_PASSWORD: <base64-encoded-password>
---
# k8s/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: resume-builder-app
  namespace: resume-builder
spec:
  replicas: 3
  selector:
    matchLabels:
      app: resume-builder-app
  template:
    metadata:
      labels:
        app: resume-builder-app
    spec:
      containers:
      - name: app
        image: ${DOCKER_USERNAME}/resume-builder-be:latest
        ports:
        - containerPort: 3000
        env:
        - name: NODE_ENV
          valueFrom:
            configMapKeyRef:
              name: app-config
              key: NODE_ENV
        - name: SUPABASE_URL
          valueFrom:
            secretKeyRef:
              name: app-secrets
              key: SUPABASE_URL
        - name: SUPABASE_ANON_KEY
          valueFrom:
            secretKeyRef:
              name: app-secrets
              key: SUPABASE_ANON_KEY
        - name: SUPABASE_SERVICE_ROLE_KEY
          valueFrom:
            secretKeyRef:
              name: app-secrets
              key: SUPABASE_SERVICE_ROLE_KEY
        - name: REDIS_PASSWORD
          valueFrom:
            secretKeyRef:
              name: app-secrets
              key: REDIS_PASSWORD
        resources:
          requests:
            memory: "256Mi"
            cpu: "250m"
          limits:
            memory: "512Mi"
            cpu: "500m"
        livenessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 5
          periodSeconds: 5
---
# k8s/service.yaml
apiVersion: v1
kind: Service
metadata:
  name: resume-builder-service
  namespace: resume-builder
spec:
  selector:
    app: resume-builder-app
  ports:
  - protocol: TCP
    port: 80
    targetPort: 3000
  type: ClusterIP
---
# k8s/ingress.yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: resume-builder-ingress
  namespace: resume-builder
  annotations:
    nginx.ingress.kubernetes.io/rewrite-target: /
    cert-manager.io/