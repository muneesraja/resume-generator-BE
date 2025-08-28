# AI Resume Builder MVP V1 - High-Level Architecture Overview

## System Overview

The AI Resume Builder is a service-oriented backend application designed to provide users with a powerful, intuitive resume creation experience. The system leverages modern technologies to deliver a scalable, maintainable, and performant solution.

### Core Objectives for MVP V1
- Implement user authentication via Google OAuth using Supabase
- Create a robust resume data management system
- Develop a resume generation service using Puppeteer
- Implement real-time status updates via Socket.io
- Establish job queuing with BullMQ for asynchronous processing
- Provide protected API endpoints for resume downloads

## High-Level Architecture

```mermaid
graph TB
    subgraph "Client Layer"
        UI[Web Application]
    end
    
    subgraph "API Gateway Layer"
        API[API Server - Bun/Elysia]
        WS[WebSocket Server - Socket.io]
    end
    
    subgraph "Service Layer"
        AUTH[Authentication Service]
        RESUME[Resume Service]
        TEMPLATE[Template Service]
        QUEUE[Job Queue Service - BullMQ]
    end
    
    subgraph "Processing Layer"
        PUPPETEER[Puppeteer Microservice]
    end
    
    subgraph "Data Layer"
        SUPABASE_DB[(Supabase Database)]
        SUPABASE_STORAGE[(Supabase Storage)]
        REDIS[(Redis - BullMQ)]
    end
    
    UI --> API
    UI --> WS
    API --> AUTH
    API --> RESUME
    API --> TEMPLATE
    API --> QUEUE
    QUEUE --> PUPPETEER
    PUPPETEER --> SUPABASE_STORAGE
    AUTH --> SUPABASE_DB
    RESUME --> SUPABASE_DB
    TEMPLATE --> SUPABASE_DB
    QUEUE --> REDIS
    WS --> QUEUE
```

## Key Components

### 1. Client Layer
- **Web Application**: Frontend interface for resume creation and editing
- **Mobile Responsiveness**: Support for various device sizes

### 2. API Gateway Layer
- **API Server**: Built with Bun runtime and Elysia framework
  - RESTful API endpoints
  - Request validation and transformation
  - Authentication middleware
  - Error handling and logging
- **WebSocket Server**: Socket.io implementation
  - Real-time status updates for resume generation
  - AI chat service communication
  - User notifications

### 3. Service Layer
- **Authentication Service**: 
  - Google OAuth integration via Supabase
  - JWT token management
  - User session handling
- **Resume Service**:
  - CRUD operations for resume data
  - Resume content validation
  - Version history management
- **Template Service**:
  - Template management and storage
  - Template rendering logic
  - Style customization handling
- **Job Queue Service**:
  - BullMQ implementation for async processing
  - Job prioritization and retry logic
  - Status tracking and reporting

### 4. Processing Layer
- **Puppeteer Microservice**:
  - Headless Chrome automation
  - HTML/CSS to PDF conversion
  - Template-based resume generation
  - Performance optimization

### 5. Data Layer
- **Supabase Database**:
  - User profiles and authentication data
  - Resume content and metadata
  - Template definitions
  - Application settings
- **Supabase Storage**:
  - Generated resume files (PDF)
  - Template assets (images, fonts)
  - User uploads
- **Redis**:
  - BullMQ job queue storage
  - Session management
  - Caching layer

## Technology Stack Justification

### Bun Runtime & Package Manager
- **Performance**: Significantly faster startup and execution times
- **All-in-one**: Runtime, package manager, and bundler in one tool
- **Compatibility**: Native support for Node.js APIs and TypeScript
- **Developer Experience**: Hot reloading and built-in test runner

### Supabase
- **Integrated Solution**: Combines PostgreSQL database, authentication, and storage
- **Scalability**: Built on PostgreSQL with automatic scaling
- **Security**: Row-level security (RLS) and built-in authentication
- **Real-time**: Real-time subscriptions and webhooks

### Puppeteer
- **Quality**: High-fidelity PDF generation from HTML/CSS
- **Flexibility**: Full control over page rendering and styling
- **Automation**: Programmatic control over Chrome browser
- **Ecosystem**: Large community and extensive documentation

### BullMQ
- **Reliability**: Built on Redis with persistence and retry mechanisms
- **Performance**: High throughput for job processing
- **Features**: Job prioritization, delays, and rate limiting
- **Monitoring**: Built-in UI for queue management

### Socket.io
- **Real-time**: Bidirectional communication between client and server
- **Reliability**: Automatic reconnection and fallback mechanisms
- **Scalability**: Support for horizontal scaling with adapters
- **Features**: Rooms, namespaces, and acknowledgments

## Data Flow Overview

### User Authentication Flow
1. User initiates Google OAuth login from frontend
2. Frontend redirects to Google authentication
3. Google redirects back to Supabase authentication endpoint
4. Supabase creates/updates user record and generates JWT
5. JWT is returned to frontend and stored securely
6. Subsequent API requests include JWT for authorization

### Resume Creation Flow
1. User creates new resume via frontend
2. Frontend sends resume data to API server
3. API server validates and stores data in Supabase
4. User requests resume generation
5. API server creates job in BullMQ queue
6. WebSocket notifies client of job status
7. Puppeteer microservice processes job
8. Generated PDF is stored in Supabase Storage
9. WebSocket notifies client of completion
10. Client can download protected PDF via API endpoint

### Template Management Flow
1. Admin uploads template assets to Supabase Storage
2. Template metadata is stored in Supabase Database
3. Templates are associated with rendering logic
4. Users can browse and select templates
5. Selected template is applied to resume content
6. Template assets are used during PDF generation

## Security Considerations

### Authentication & Authorization
- JWT-based authentication with secure token handling
- Role-based access control (RBAC) for future expansion
- Secure password practices (handled by Supabase)
- Session management with configurable expiration

### Data Protection
- Row-level security (RLS) in Supabase
- Encrypted storage for sensitive data
- Secure file upload handling
- Input validation and sanitization

### API Security
- Rate limiting to prevent abuse
- CORS configuration for cross-origin requests
- Request validation middleware
- Secure headers implementation

## Scalability Strategy

### Horizontal Scaling
- Stateless API servers for easy scaling
- Redis cluster for BullMQ at scale
- Database connection pooling
- Load balancing considerations

### Performance Optimization
- Caching strategies for frequently accessed data
- Database query optimization
- Asset compression and CDN integration
- Efficient job processing with BullMQ

### Monitoring & Observability
- Application performance monitoring
- Queue processing metrics
- Database performance tracking
- Error tracking and alerting

## Deployment Architecture

### Development Environment
- Local development with Docker Compose
- Hot reload for rapid iteration
- Local Supabase instance or development project
- Shared Redis instance for queue testing

### Production Environment
- Containerized deployment with Docker
- Orchestration with Kubernetes or similar
- Managed Supabase instance
- Managed Redis service
- CI/CD pipeline for automated deployments

This architecture provides a solid foundation for the AI Resume Builder MVP V1, with clear separation of concerns, scalability considerations, and a focus on delivering a robust user experience.