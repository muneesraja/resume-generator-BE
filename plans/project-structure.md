# AI Resume Builder MVP V1 - Project Structure and Directory Layout

## Overview

This document outlines the comprehensive project structure and directory layout for the AI Resume Builder MVP V1. The structure is designed to support a scalable, maintainable, and modular architecture using Bun as the runtime and package manager.

## Root Directory Structure

```
resume-builder-BE/
├── README.md
├── package.json
├── bun.lockb
├── tsconfig.json
├── .env.example
├── .env.local
├── .gitignore
├── docker-compose.yml
├── Dockerfile
├── .dockerignore
├── docs/
├── src/
├── tests/
├── scripts/
├── config/
├── logs/
├── temp/
└── .github/
```

## Detailed Directory Structure

### 1. Source Code (src/)

```
src/
├── main.ts                 # Application entry point
├── app.ts                  # Main application setup
├── bootstrap.ts            # Bootstrap and initialization
├── constants/              # Application constants
│   ├── index.ts
│   ├── app.constants.ts
│   ├── database.constants.ts
│   ├── queue.constants.ts
│   └── socket.constants.ts
├── config/                 # Configuration files
│   ├── index.ts
│   ├── app.config.ts
│   ├── database.config.ts
│   ├── redis.config.ts
│   ├── supabase.config.ts
│   ├── puppeteer.config.ts
│   ├── socket.config.ts
│   └── queue.config.ts
├── modules/                # Feature modules
│   ├── auth/               # Authentication module
│   │   ├── controllers/
│   │   │   ├── auth.controller.ts
│   │   │   └── index.ts
│   │   ├── services/
│   │   │   ├── auth.service.ts
│   │   │   ├── session.service.ts
│   │   │   └── index.ts
│   │   ├── middleware/
│   │   │   ├── auth.middleware.ts
│   │   │   └── index.ts
│   │   ├── dto/
│   │   │   ├── login.dto.ts
│   │   │   ├── register.dto.ts
│   │   │   └── index.ts
│   │   ├── interfaces/
│   │   │   ├── auth.interface.ts
│   │   │   └── index.ts
│   │   ├── utils/
│   │   │   ├── jwt.utils.ts
│   │   │   └── index.ts
│   │   ├── auth.module.ts
│   │   └── index.ts
│   ├── users/              # Users module
│   │   ├── controllers/
│   │   │   ├── users.controller.ts
│   │   │   └── index.ts
│   │   ├── services/
│   │   │   ├── users.service.ts
│   │   │   └── index.ts
│   │   ├── dto/
│   │   │   ├── create-user.dto.ts
│   │   │   ├── update-user.dto.ts
│   │   │   └── index.ts
│   │   ├── interfaces/
│   │   │   ├── user.interface.ts
│   │   │   └── index.ts
│   │   ├── users.module.ts
│   │   └── index.ts
│   ├── resumes/            # Resumes module
│   │   ├── controllers/
│   │   │   ├── resumes.controller.ts
│   │   │   └── index.ts
│   │   ├── services/
│   │   │   ├── resumes.service.ts
│   │   │   ├── version.service.ts
│   │   │   └── index.ts
│   │   ├── dto/
│   │   │   ├── create-resume.dto.ts
│   │   │   ├── update-resume.dto.ts
│   │   │   └── index.ts
│   │   ├── interfaces/
│   │   │   ├── resume.interface.ts
│   │   │   └── index.ts
│   │   ├── utils/
│   │   │   ├── resume-validator.ts
│   │   │   └── index.ts
│   │   ├── resumes.module.ts
│   │   └── index.ts
│   ├── templates/          # Templates module
│   │   ├── controllers/
│   │   │   ├── templates.controller.ts
│   │   │   └── index.ts
│   │   ├── services/
│   │   │   ├── templates.service.ts
│   │   │   ├── renderer.service.ts
│   │   │   └── index.ts
│   │   ├── dto/
│   │   │   ├── create-template.dto.ts
│   │   │   ├── update-template.dto.ts
│   │   │   └── index.ts
│   │   ├── interfaces/
│   │   │   ├── template.interface.ts
│   │   │   └── index.ts
│   │   ├── utils/
│   │   │   ├── template-parser.ts
│   │   │   └── index.ts
│   │   ├── templates.module.ts
│   │   └── index.ts
│   ├── notifications/      # Notifications module
│   │   ├── controllers/
│   │   │   ├── notifications.controller.ts
│   │   │   └── index.ts
│   │   ├── services/
│   │   │   ├── notifications.service.ts
│   │   │   ├── email.service.ts
│   │   │   └── index.ts
│   │   ├── dto/
│   │   │   ├── create-notification.dto.ts
│   │   │   └── index.ts
│   │   ├── interfaces/
│   │   │   ├── notification.interface.ts
│   │   │   └── index.ts
│   │   ├── notifications.module.ts
│   │   └── index.ts
│   ├── queue/              # Queue module
│   │   ├── controllers/
│   │   │   ├── queue.controller.ts
│   │   │   └── index.ts
│   │   ├── services/
│   │   │   ├── queue-manager.service.ts
│   │   │   ├── queue-scheduler.service.ts
│   │   │   ├── queue-metrics.service.ts
│   │   │   └── index.ts
│   │   ├── processors/
│   │   │   ├── resume-generation.processor.ts
│   │   │   ├── notification.processor.ts
│   │   │   ├── cleanup.processor.ts
│   │   │   ├── email.processor.ts
│   │   │   └── index.ts
│   │   ├── interfaces/
│   │   │   ├── queue.interface.ts
│   │   │   └── index.ts
│   │   ├── queue.module.ts
│   │   └── index.ts
│   ├── socket/             # Socket.io module
│   │   ├── controllers/
│   │   │   ├── socket.controller.ts
│   │   │   └── index.ts
│   │   ├── services/
│   │   │   ├── socketio.service.ts
│   │   │   ├── room-manager.service.ts
│   │   │   ├── event-manager.service.ts
│   │   │   ├── notification-manager.service.ts
│   │   │   ├── connection-manager.service.ts
│   │   │   ├── broadcast-manager.service.ts
│   │   │   └── index.ts
│   │   ├── middleware/
│   │   │   ├── socket-auth.middleware.ts
│   │   │   └── index.ts
│   │   ├── interfaces/
│   │   │   ├── socket.interface.ts
│   │   │   └── index.ts
│   │   ├── socket.module.ts
│   │   └── index.ts
│   ├── puppeteer/          # Puppeteer module
│   │   ├── controllers/
│   │   │   ├── puppeteer.controller.ts
│   │   │   └── index.ts
│   │   ├── services/
│   │   │   ├── puppeteer.service.ts
│   │   │   ├── browser-manager.service.ts
│   │   │   ├── page-manager.service.ts
│   │   │   ├── renderer-generator.service.ts
│   │   │   ├── quality-controller.service.ts
│   │   │   ├── cache-manager.service.ts
│   │   │   ├── metrics-tracker.service.ts
│   │   │   └── index.ts
│   │   ├── interfaces/
│   │   │   ├── puppeteer.interface.ts
│   │   │   └── index.ts
│   │   ├── utils/
│   │   │   ├── pdf-utils.ts
│   │   │   ├── html-utils.ts
│   │   │   └── index.ts
│   │   ├── puppeteer.module.ts
│   │   └── index.ts
│   └── health/             # Health check module
│       ├── controllers/
│       │   ├── health.controller.ts
│       │   └── index.ts
│       ├── services/
│       │   ├── health.service.ts
│       │   └── index.ts
│       ├── health.module.ts
│       └── index.ts
├── shared/                 # Shared utilities and types
│   ├── types/              # Type definitions
│   │   ├── index.ts
│   │   ├── app.types.ts
│   │   ├── database.types.ts
│   │   ├── queue.types.ts
│   │   ├── socket.types.ts
│   │   └── http.types.ts
│   ├── interfaces/         # Common interfaces
│   │   ├── index.ts
│   │   ├── app.interface.ts
│   │   ├── database.interface.ts
│   │   └── service.interface.ts
│   ├── decorators/         # Custom decorators
│   │   ├── index.ts
│   │   ├── auth.decorator.ts
│   │   ├── roles.decorator.ts
│   │   └── validate.decorator.ts
│   ├── exceptions/         # Custom exceptions
│   │   ├── index.ts
│   │   ├── http.exception.ts
│   │   ├── database.exception.ts
│   │   └── queue.exception.ts
│   ├── filters/            # Exception filters
│   │   ├── index.ts
│   │   ├── http-exception.filter.ts
│   │   └── all-exception.filter.ts
│   ├── interceptors/       # Interceptors
│   │   ├── index.ts
│   │   ├── logging.interceptor.ts
│   │   ├── transform.interceptor.ts
│   │   └── cache.interceptor.ts
│   ├── guards/             # Guards
│   │   ├── index.ts
│   │   ├── auth.guard.ts
│   │   └── roles.guard.ts
│   ├── pipes/              # Pipes
│   │   ├── index.ts
│   │   ├── validation.pipe.ts
│   │   └── transform.pipe.ts
│   ├── utils/              # Utility functions
│   │   ├── index.ts
│   │   ├── logger.ts
│   │   ├── date.utils.ts
│   │   ├── string.utils.ts
│   │   ├── file.utils.ts
│   │   ├── crypto.utils.ts
│   │   └── validation.utils.ts
│   └── constants/          # Shared constants
│       ├── index.ts
│       ├── error.constants.ts
│       ├── validation.constants.ts
│       └── pagination.constants.ts
├── database/               # Database related files
│   ├── migrations/         # Database migrations
│   │   ├── 001_initial_schema.sql
│   │   ├── 002_add_templates.sql
│   │   ├── 003_add_notifications.sql
│   │   └── 004_add_queue_jobs.sql
│   ├── seeds/              # Database seeds
│   │   ├── initial-data.sql
│   │   ├── templates.sql
│   │   └── test-data.sql
│   ├── types/              # Database type definitions
│   │   ├── index.ts
│   │   ├── user.types.ts
│   │   ├── resume.types.ts
│   │   ├── template.types.ts
│   │   └── notification.types.ts
│   └── utils/              # Database utilities
│       ├── index.ts
│       ├── connection.ts
│       ├── query-builder.ts
│       └── migration-utils.ts
└── storage/                # Storage related files
    ├── templates/          # Template files
    │   ├── modern/
    │   │   ├── template.html
    │   │   ├── styles.css
    │   │   ├── config.json
    │   │   └── assets/
    │   │       ├── fonts/
    │   │       └── images/
    │   ├── classic/
    │   │   ├── template.html
    │   │   ├── styles.css
    │   │   ├── config.json
    │   │   └── assets/
    │   │       ├── fonts/
    │   │       └── images/
    │   └── creative/
    │       ├── template.html
    │       ├── styles.css
    │       ├── config.json
    │       └── assets/
    │           ├── fonts/
    │           └── images/
    └── generated/          # Generated files (gitignored)
        └── resumes/
```

### 2. Tests (tests/)

```
tests/
├── unit/                   # Unit tests
│   ├── auth/
│   │   ├── auth.service.spec.ts
│   │   ├── auth.controller.spec.ts
│   │   └── auth.middleware.spec.ts
│   ├── users/
│   │   ├── users.service.spec.ts
│   │   └── users.controller.spec.ts
│   ├── resumes/
│   │   ├── resumes.service.spec.ts
│   │   └── resumes.controller.spec.ts
│   ├── templates/
│   │   ├── templates.service.spec.ts
│   │   └── templates.controller.spec.ts
│   ├── queue/
│   │   ├── queue-manager.service.spec.ts
│   │   ├── queue-scheduler.service.spec.ts
│   │   └── processors/
│   │       ├── resume-generation.processor.spec.ts
│   │       └── notification.processor.spec.ts
│   ├── socket/
│   │   ├── socketio.service.spec.ts
│   │   ├── room-manager.service.spec.ts
│   │   └── notification-manager.service.spec.ts
│   ├── puppeteer/
│   │   ├── puppeteer.service.spec.ts
│   │   ├── browser-manager.service.spec.ts
│   │   └── renderer-generator.service.spec.ts
│   ├── shared/
│   │   ├── utils/
│   │   │   ├── logger.spec.ts
│   │   │   ├── date.utils.spec.ts
│   │   │   └── validation.utils.spec.ts
│   │   └── filters/
│   │       └── http-exception.filter.spec.ts
│   └── setup.ts            # Test setup file
├── integration/            # Integration tests
│   ├── auth/
│   │   └── auth.integration.spec.ts
│   ├── users/
│   │   └── users.integration.spec.ts
│   ├── resumes/
│   │   └── resumes.integration.spec.ts
│   ├── queue/
│   │   └── queue.integration.spec.ts
│   ├── socket/
│   │   └── socket.integration.spec.ts
│   └── puppeteer/
│       └── puppeteer.integration.spec.ts
├── e2e/                    # End-to-end tests
│   ├── auth.e2e.spec.ts
│   ├── users.e2e.spec.ts
│   ├── resumes.e2e.spec.ts
│   ├── templates.e2e.spec.ts
│   ├── queue.e2e.spec.ts
│   └── socket.e2e.spec.ts
├── fixtures/               # Test fixtures
│   ├── users.json
│   ├── resumes.json
│   ├── templates.json
│   └── notifications.json
├── mocks/                  # Test mocks
│   ├── supabase.mock.ts
│   ├── redis.mock.ts
│   ├── puppeteer.mock.ts
│   └── socket.mock.ts
├── utils/                  # Test utilities
│   ├── test-utils.ts
│   ├── setup-test-db.ts
│   ├── cleanup-test-db.ts
│   └── create-test-user.ts
└── jest.config.js          # Jest configuration
```

### 3. Configuration (config/)

```
config/
├── environments/           # Environment-specific configurations
│   ├── development.ts
│   ├── staging.ts
│   ├── production.ts
│   └── test.ts
├── validation/             # Configuration validation schemas
│   ├── app.schema.ts
│   ├── database.schema.ts
│   ├── redis.schema.ts
│   ├── supabase.schema.ts
│   ├── puppeteer.schema.ts
│   └── socket.schema.ts
├── loaders/                # Configuration loaders
│   ├── env.loader.ts
│   ├── file.loader.ts
│   └── index.ts
└── utils/                  # Configuration utilities
    ├── config.validator.ts
    ├── config.merge.ts
    └── index.ts
```

### 4. Scripts (scripts/)

```
scripts/
├── setup/                  # Setup scripts
│   ├── setup-db.ts
│   ├── setup-redis.ts
│   ├── setup-supabase.ts
│   └── setup-project.ts
├── migration/              # Migration scripts
│   ├── create-migration.ts
│   ├── run-migration.ts
│   ├── rollback-migration.ts
│   └── seed-database.ts
├── deployment/             # Deployment scripts
│   ├── build.ts
│   ├── deploy.ts
│   ├── rollback.ts
│   └── health-check.ts
├── maintenance/            # Maintenance scripts
│   ├── cleanup-logs.ts
│   ├── cleanup-temp-files.ts
│   ├── backup-database.ts
│   └── optimize-database.ts
├── monitoring/             # Monitoring scripts
│   ├── health-check.ts
│   ├── metrics-collector.ts
│   ├── log-analyzer.ts
│   └── performance-test.ts
└── utils/                  # Script utilities
    ├── logger.ts
    ├── file-utils.ts
    └── index.ts
```

### 5. Documentation (docs/)

```
docs/
├── api/                    # API documentation
│   ├── introduction.md
│   ├── authentication.md
│   ├── users.md
│   ├── resumes.md
│   ├── templates.md
│   ├── notifications.md
│   ├── queue.md
│   ├── socket.md
│   └── errors.md
├── architecture/            # Architecture documentation
│   ├── overview.md
│   ├── system-components.md
│   ├── data-flow.md
│   ├── security.md
│   └── scalability.md
├── deployment/             # Deployment documentation
│   ├── getting-started.md
│   ├── environment-setup.md
│   ├── docker-deployment.md
│   ├── kubernetes-deployment.md
│   └── monitoring.md
├── development/            # Development documentation
│   ├── setup.md
│   ├── coding-standards.md
│   ├── testing.md
│   ├── debugging.md
│   └── contributing.md
├── database/               # Database documentation
│   ├── schema.md
│   ├── migrations.md
│   ├── relationships.md
│   └── optimization.md
├── integrations/           # Integration documentation
│   ├── supabase.md
│   ├── redis.md
│   ├── puppeteer.md
│   └── socket.io.md
└── images/                 # Documentation images
    ├── architecture.png
    ├── data-flow.png
    └── deployment.png
```

### 6. GitHub Configuration (.github/)

```
.github/
├── workflows/              # GitHub Actions workflows
│   ├── ci.yml              # Continuous Integration
│   ├── cd.yml              # Continuous Deployment
│   ├── code-quality.yml    # Code Quality Checks
│   ├── security.yml        # Security Scans
│   └── documentation.yml   # Documentation Generation
├── ISSUE_TEMPLATE/         # Issue templates
│   ├── bug_report.yml
│   ├── feature_request.yml
│   └── question.yml
├── PULL_REQUEST_TEMPLATE.md # Pull request template
└── dependabot.yml          # Dependabot configuration
```

### 7. Root Configuration Files

#### package.json
```json
{
  "name": "resume-builder-be",
  "version": "1.0.0",
  "description": "AI Resume Builder Backend - MVP V1",
  "main": "dist/main.js",
  "scripts": {
    "start": "bun run dist/main.js",
    "dev": "bun run --watch src/main.ts",
    "build": "bun build src/main.ts --outdir=dist --target=node",
    "test": "bun test",
    "test:watch": "bun test --watch",
    "test:coverage": "bun test --coverage",
    "test:e2e": "bun test tests/e2e",
    "lint": "bunx eslint src tests --ext .ts",
    "lint:fix": "bunx eslint src tests --ext .ts --fix",
    "format": "bunx prettier src tests --write",
    "format:check": "bunx prettier src tests --check",
    "typecheck": "bunx tsc --noEmit",
    "migrate": "bun run scripts/migration/run-migration.ts",
    "migrate:create": "bun run scripts/migration/create-migration.ts",
    "migrate:rollback": "bun run scripts/migration/rollback-migration.ts",
    "seed": "bun run scripts/migration/seed-database.ts",
    "setup": "bun run scripts/setup/setup-project.ts",
    "docs:generate": "bun run scripts/docs/generate.ts",
    "docs:serve": "bunx docsify serve docs",
    "docker:build": "docker build -t resume-builder-be .",
    "docker:run": "docker run -p 3000:3000 resume-builder-be",
    "docker:compose": "docker-compose up -d",
    "docker:compose:dev": "docker-compose -f docker-compose.dev.yml up -d"
  },
  "dependencies": {
    "@elysiajs/cors": "^0.8.0",
    "@elysiajs/jwt": "^0.8.0",
    "@elysiajs/swagger": "^0.8.0",
    "@supabase/supabase-js": "^2.38.0",
    "@socket.io/redis-adapter": "^8.2.1",
    "bullmq": "^4.12.0",
    "elysia": "^0.8.0",
    "ioredis": "^5.3.2",
    "puppeteer": "^21.5.0",
    "socket.io": "^4.7.3",
    "zod": "^3.22.0",
    "winston": "^3.11.0",
    "winston-daily-rotate-file": "^4.7.1",
    "joi": "^17.11.0",
    "bcrypt": "^5.1.1",
    "uuid": "^9.0.1",
    "date-fns": "^2.30.0",
    "lodash": "^4.17.21",
    "class-transformer": "^0.5.1",
    "class-validator": "^0.14.0",
    "reflect-metadata": "^0.1.13",
    "helmet": "^7.1.0",
    "compression": "^1.7.4",
    "dotenv": "^16.3.1"
  },
  "devDependencies": {
    "@types/node": "^20.8.0",
    "@types/bcrypt": "^5.0.2",
    "@types/uuid": "^9.0.6",
    "@types/lodash": "^4.14.200",
    "@types/compression": "^1.7.5",
    "@typescript-eslint/eslint-plugin": "^6.7.5",
    "@typescript-eslint/parser": "^6.7.5",
    "eslint": "^8.51.0",
    "eslint-config-prettier": "^9.0.0",
    "eslint-plugin-prettier": "^5.0.0",
    "prettier": "^3.0.3",
    "typescript": "^5.2.2",
    "bun-types": "^1.0.0",
    "@types/jest": "^29.5.6",
    "jest": "^29.7.0",
    "ts-jest": "^29.1.1",
    "@types/supertest": "^2.0.16",
    "supertest": "^6.3.3",
    "docsify": "^4.13.0"
  },
  "engines": {
    "node": ">=18.0.0",
    "bun": ">=1.0.0"
  },
  "keywords": [
    "resume",
    "builder",
    "ai",
    "typescript",
    "bun",
    "supabase",
    "puppeteer",
    "socket.io",
    "bullmq"
  ],
  "author": "AI Resume Builder Team",
  "license": "MIT",
  "repository": {
    "type": "git",
    "url": "https://github.com/your-org/resume-builder-BE.git"
  },
  "bugs": {
    "url": "https://github.com/your-org/resume-builder-BE/issues"
  },
  "homepage": "https://github.com/your-org/resume-builder-BE#readme"
}
```

#### tsconfig.json
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "lib": ["ES2022"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "removeComments": true,
    "noImplicitAny": true,
    "noImplicitReturns": true,
    "noImplicitThis": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "exactOptionalPropertyTypes": true,
    "noImplicitOverride": true,
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "paths": {
      "@/*": ["./src/*"],
      "@/modules/*": ["./src/modules/*"],
      "@/shared/*": ["./src/shared/*"],
      "@/config/*": ["./src/config/*"],
      "@/database/*": ["./src/database/*"],
      "@/storage/*": ["./src/storage/*"],
      "@/tests/*": ["./tests/*"]
    }
  },
  "include": [
    "src/**/*"
  ],
  "exclude": [
    "node_modules",
    "dist",
    "tests"
  ],
  "ts-node": {
    "require": ["tsconfig-paths/register"]
  }
}
```

#### .env.example
```env
# Application
NODE_ENV=development
PORT=3000
HOST=localhost
API_VERSION=v1

# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
SUPABASE_JWT_SECRET=your-jwt-secret

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=your-redis-password
REDIS_DB=0

# Queue
QUEUE_PREFIX=resume-builder
QUEUE_DEFAULT_CONCURRENCY=3
QUEUE_MAX_RETRIES=3
QUEUE_BACKOFF_DELAY=2000
QUEUE_REMOVE_ON_COMPLETE=10
QUEUE_REMOVE_ON_FAIL=5

# Socket.io
SOCKET_CORS_ORIGIN=http://localhost:3000
SOCKET_PING_TIMEOUT=60000
SOCKET_PING_INTERVAL=25000
SOCKET_MAX_HTTP_BUFFER_SIZE=1000000

# Puppeteer
PUPPETEER_HEADLESS=true
PUPPETEER_MAX_BROWSERS=3
PUPPETEER_MAX_PAGES_PER_BROWSER=5
PUPPETEER_TIMEOUT=30000
PUPPETEER_CACHE_DIR=./temp/puppeteer-cache

# Storage
STORAGE_BUCKET_NAME=resumes
STORAGE_MAX_FILE_SIZE=10485760
STORAGE_ALLOWED_TYPES=pdf,doc,docx

# Logging
LOG_LEVEL=info
LOG_DIR=./logs
LOG_MAX_SIZE=20m
LOG_MAX_FILES=14d

# Security
JWT_SECRET=your-jwt-secret
JWT_EXPIRES_IN=1h
JWT_REFRESH_EXPIRES_IN=7d
BCRYPT_ROUNDS=12

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=1000

# Monitoring
ENABLE_METRICS=true
METRICS_PORT=9090
HEALTH_CHECK_INTERVAL=30000
```

#### .gitignore
```
# Dependencies
node_modules/
bun.lockb

# Build outputs
dist/
build/

# Environment variables
.env
.env.local
.env.*.local

# Logs
logs/
*.log
npm-debug.log*
yarn-debug.log*
yarn-error.log*
lerna-debug.log*

# Runtime data
pids/
*.pid
*.seed
*.pid.lock

# Coverage directory used by tools like istanbul
coverage/
*.lcov

# nyc test coverage
.nyc_output

# Dependency directories
jspm_packages/

# Optional npm cache directory
.npm

# Optional eslint cache
.eslintcache

# Microbundle cache
.rpt2_cache/
.rts2_cache_cjs/
.rts2_cache_es/
.rts2_cache_umd/

# Optional REPL history
.node_repl_history

# Output of 'npm pack'
*.tgz

# Yarn Integrity file
.yarn-integrity

# dotenv environment variables file
.env
.env.test
.env.production

# parcel-bundler cache (https://parceljs.org/)
.cache
.parcel-cache

# Next.js build output
.next
out

# Nuxt.js build / generate output
.nuxt
dist

# Gatsby files
.cache/
public

# Storybook build outputs
.out
.storybook-out

# Temporary folders
tmp/
temp/

# Editor directories and files
.vscode/
.idea/
*.swp
*.swo
*~

# OS generated files
.DS_Store
.DS_Store?
._*
.Spotlight-V100
.Trashes
ehthumbs.db
Thumbs.db

# Puppeteer cache
temp/puppeteer-cache/

# Generated files
storage/generated/
storage/uploads/

# Database
*.sqlite
*.db

# Test coverage
coverage/

# Docker
.dockerignore
```

### 8. Docker Configuration

#### Dockerfile
```dockerfile
# Use official Node.js runtime as a parent image
FROM node:18-alpine

# Install puppeteer dependencies
RUN apk add --no-cache \
    chromium \
    nss \
    freetype \
    harfbuzz \
    ca-certificates \
    ttf-freefont

# Set puppeteer executable path
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

# Create app directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN bun install --frozen-lockfile --production

# Copy source code
COPY . .

# Build the application
RUN bun run build

# Create non-root user
RUN addgroup -g 1001 -S nodejs
RUN adduser -S appuser -u 1001

# Change ownership
USER appuser

# Create necessary directories
RUN mkdir -p /app/logs /app/temp /app/storage/generated

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:3000/health || exit 1

# Start the application
CMD ["bun", "run", "start"]
```

#### docker-compose.yml
```yaml
version: '3.8'

services:
  app:
    build: .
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
    networks:
      - resume-builder-network

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    command: redis-server --requirepass ${REDIS_PASSWORD}
    volumes:
      - redis_data:/data
    restart: unless-stopped
    networks:
      - resume-builder-network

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

volumes:
  redis_data:

networks:
  resume-builder-network:
    driver: bridge
```

#### docker-compose.dev.yml
```yaml
version: '3.8'

services:
  app:
    build:
      context: .
      dockerfile: Dockerfile.dev
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=development
      - SUPABASE_URL=${SUPABASE_URL}
      - SUPABASE_ANON_KEY=${SUPABASE_ANON_KEY}
      - SUPABASE_SERVICE_ROLE_KEY=${SUPABASE_SERVICE_ROLE_KEY}
      - REDIS_HOST=redis
      - REDIS_PORT=6379
      - REDIS_PASSWORD=${REDIS_PASSWORD}
    depends_on:
      - redis
    volumes:
      - .:/app
      - /app/node_modules
      - /app/dist
      - ./logs:/app/logs
      - ./storage:/app/storage
    restart: unless-stopped
    networks:
      - resume-builder-network

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    command: redis-server --requirepass ${REDIS_PASSWORD}
    volumes:
      - redis_data:/data
    restart: unless-stopped
    networks:
      - resume-builder-network

volumes:
  redis_data:

networks:
  resume-builder-network:
    driver: bridge
```

This comprehensive project structure provides a solid foundation for the AI Resume Builder MVP V1, with clear separation of concerns, modular architecture, and scalability considerations. The structure follows best practices for TypeScript projects and is optimized for development with Bun.