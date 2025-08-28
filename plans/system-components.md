# AI Resume Builder MVP V1 - Detailed System Components and Interactions

## 1. API Server Component

### Overview
The API Server serves as the central gateway for all HTTP requests, built with Bun runtime and Elysia framework for optimal performance and developer experience.

### Core Responsibilities
- Request routing and handling
- Authentication and authorization
- Request validation and transformation
- Business logic orchestration
- Error handling and logging
- Response formatting

### Detailed Architecture

```mermaid
graph TD
    subgraph "API Server"
        MW[Middleware Layer]
        RC[Route Controllers]
        BS[Business Services]
        VL[Validation Layer]
        EH[Error Handler]
    end
    
    MW --> RC
    RC --> VL
    VL --> BS
    BS --> EH
```

#### Middleware Layer
- **Authentication Middleware**: Validates JWT tokens from Supabase
- **CORS Middleware**: Handles cross-origin requests
- **Rate Limiting Middleware**: Prevents API abuse
- **Logging Middleware**: Tracks request/response cycles
- **Request Validation Middleware**: Validates incoming request structure

#### Route Controllers
- **Auth Controller**: `/auth/*` endpoints
  - `POST /auth/google`: Initiate Google OAuth
  - `POST /auth/callback`: Handle OAuth callback
  - `POST /auth/refresh`: Refresh JWT tokens
  - `POST /auth/logout`: Terminate user session

- **User Controller**: `/users/*` endpoints
  - `GET /users/profile`: Get user profile
  - `PUT /users/profile`: Update user profile
  - `DELETE /users/account`: Delete user account

- **Resume Controller**: `/resumes/*` endpoints
  - `GET /resumes`: List user resumes
  - `POST /resumes`: Create new resume
  - `GET /resumes/:id`: Get specific resume
  - `PUT /resumes/:id`: Update resume
  - `DELETE /resumes/:id`: Delete resume
  - `POST /resumes/:id/generate`: Generate PDF
  - `GET /resumes/:id/download`: Download generated PDF

- **Template Controller**: `/templates/*` endpoints
  - `GET /templates`: List available templates
  - `GET /templates/:id`: Get template details
  - `POST /templates/:id/preview`: Preview template with data

#### Business Services
- **AuthService**: Handles authentication logic with Supabase
- **UserService**: Manages user data and operations
- **ResumeService**: Core resume business logic
- **TemplateService**: Template management and rendering
- **FileService**: File upload and download operations

#### Validation Layer
- **Input Validators**: Schema validation using Zod
- **Business Rule Validators**: Custom business logic validation
- **Sanitizers**: Data sanitization for security

#### Error Handler
- **HTTP Error Handling**: Standardized error responses
- **Database Error Handling**: Supabase error translation
- **Validation Error Handling**: Detailed validation error messages
- **Unexpected Error Handling**: Graceful failure with logging

## 2. WebSocket Server Component

### Overview
The WebSocket Server provides real-time communication capabilities using Socket.io, enabling instant status updates and AI chat functionality.

### Core Responsibilities
- Real-time resume generation status updates
- AI chat service communication
- User notifications
- Connection management
- Event broadcasting

### Detailed Architecture

```mermaid
graph TD
    subgraph "WebSocket Server"
        CM[Connection Manager]
        EM[Event Manager]
        RM[Room Manager]
        AH[Authentication Handler]
        NM[Notification Manager]
    end
    
    CM --> AH
    AH --> RM
    RM --> EM
    EM --> NM
```

#### Connection Manager
- **Connection Handling**: Manages WebSocket lifecycle
- **Reconnection Logic**: Handles automatic reconnection
- **Heartbeat Monitoring**: Keeps connections alive
- **Connection Pooling**: Efficient connection management

#### Event Manager
- **Event Registration**: Defines available events
- **Event Handlers**: Processes incoming events
- **Event Emission**: Sends events to clients
- **Event Validation**: Validates event data

#### Room Manager
- **Room Creation**: Manages user-specific rooms
- **Room Joining/Leaving**: Handles room membership
- **Room Broadcasting**: Sends messages to room members
- **Private Rooms**: Secure one-to-one communication

#### Authentication Handler
- **JWT Validation**: Authenticates WebSocket connections
- **Session Management**: Tracks user sessions
- **Permission Checking**: Validates event permissions
- **User Context**: Maintains user context in events

#### Notification Manager
- **Notification Types**: Defines notification categories
- **Notification Formatting**: Formats notification messages
- **Notification Delivery**: Ensures reliable delivery
- **Notification History**: Tracks notification history

### WebSocket Events
- **Resume Generation Events**:
  - `resume:generation:start`: Notifies start of generation
  - `resume:generation:progress`: Updates generation progress
  - `resume:generation:complete`: Notifies successful completion
  - `resume:generation:error`: Notifies generation failure

- **AI Chat Events**:
  - `chat:message`: Send chat message
  - `chat:response`: Receive AI response
  - `chat:typing`: Typing indicator
  - `chat:error`: Chat error notification

- **System Events**:
  - `system:notification`: General system notifications
  - `system:maintenance`: Maintenance notifications
  - `system:update`: System update notifications

## 3. Authentication Service Component

### Overview
The Authentication Service handles all user authentication operations, integrating with Supabase for Google OAuth and session management.

### Core Responsibilities
- Google OAuth integration
- JWT token management
- User session handling
- Passwordless authentication
- Security enforcement

### Detailed Architecture

```mermaid
graph TD
    subgraph "Authentication Service"
        OA[OAuth Handler]
        TM[Token Manager]
        SM[Session Manager]
        UM[User Manager]
        SC[Security Controller]
    end
    
    OA --> TM
    TM --> SM
    SM --> UM
    UM --> SC
```

#### OAuth Handler
- **Google OAuth**: Integrates with Google authentication
- **OAuth Flow**: Manages complete OAuth flow
- **Callback Handling**: Processes OAuth callbacks
- **Error Handling**: Handles OAuth errors gracefully

#### Token Manager
- **JWT Generation**: Creates secure JWT tokens
- **JWT Validation**: Verifies token authenticity
- **Token Refresh**: Handles token refresh logic
- **Token Revocation**: Manages token invalidation

#### Session Manager
- **Session Creation**: Creates user sessions
- **Session Validation**: Validates active sessions
- **Session Termination**: Ends user sessions
- **Session Tracking**: Monitors session activity

#### User Manager
- **User Creation**: Creates new user records
- **User Retrieval**: Fetches user data
- **User Updates**: Modifies user information
- **User Deletion**: Handles user account deletion

#### Security Controller
- **Security Policies**: Enforces security policies
- **Rate Limiting**: Prevents brute force attacks
- **IP Monitoring**: Tracks suspicious activity
- **Audit Logging**: Maintains security logs

## 4. Resume Service Component

### Overview
The Resume Service manages all resume-related operations, including CRUD operations, content validation, and business logic enforcement.

### Core Responsibilities
- Resume data management
- Content validation
- Version history
- Template application
- Export coordination

### Detailed Architecture

```mermaid
graph TD
    subgraph "Resume Service"
        DM[Data Manager]
        CV[Content Validator]
        VH[Version Handler]
        TA[Template Applicator]
        EC[Export Coordinator]
    end
    
    DM --> CV
    CV --> VH
    VH --> TA
    TA --> EC
```

#### Data Manager
- **CRUD Operations**: Basic resume data operations
- **Data Persistence**: Saves resume data to database
- **Data Retrieval**: Fetches resume data
- **Data Deletion**: Removes resume data

#### Content Validator
- **Structure Validation**: Validates resume structure
- **Content Validation**: Checks content quality
- **Business Rules**: Enforces business rules
- **Formatting Rules**: Validates formatting requirements

#### Version Handler
- **Version Creation**: Creates resume versions
- **Version Comparison**: Compares resume versions
- **Version Restoration**: Restores previous versions
- **Version History**: Maintains version history

#### Template Applicator
- **Template Selection**: Applies selected templates
- **Style Application**: Applies template styles
- **Layout Management**: Manages resume layout
- **Preview Generation**: Generates resume previews

#### Export Coordinator
- **Export Requests**: Handles export requests
- **Format Selection**: Manages export formats
- **Quality Control**: Ensures export quality
- **Delivery Management**: Manages file delivery

## 5. Template Service Component

### Overview
The Template Service manages resume templates, including storage, rendering, and customization options.

### Core Responsibilities
- Template management
- Template rendering
- Style customization
- Asset management
- Preview generation

### Detailed Architecture

```mermaid
graph TD
    subgraph "Template Service"
        TM[Template Manager]
        TR[Template Renderer]
        SC[Style Customizer]
        AM[Asset Manager]
        PG[Preview Generator]
    end
    
    TM --> TR
    TR --> SC
    SC --> AM
    AM --> PG
```

#### Template Manager
- **Template Storage**: Stores template definitions
- **Template Retrieval**: Fetches template data
- **Template Updates**: Modifies template data
- **Template Versioning**: Manages template versions

#### Template Renderer
- **HTML Generation**: Generates HTML from templates
- **CSS Processing**: Processes template styles
- **Data Binding**: Binds resume data to templates
- **Output Optimization**: Optimizes rendered output

#### Style Customizer
- **Color Management**: Manages color customization
- **Font Management**: Handles font selection and sizing
- **Layout Management**: Controls layout customization
- **Spacing Management**: Manages spacing options

#### Asset Manager
- **Asset Storage**: Stores template assets
- **Asset Retrieval**: Fetches template assets
- **Asset Optimization**: Optimizes asset files
- **Asset Versioning**: Manages asset versions

#### Preview Generator
- **Preview Creation**: Generates template previews
- **Preview Caching**: Caches preview images
- **Preview Updates**: Updates previews on changes
- **Preview Delivery**: Delivers preview images

## 6. Job Queue Service Component

### Overview
The Job Queue Service manages asynchronous job processing using BullMQ, handling resume generation and other background tasks.

### Core Responsibilities
- Job queue management
- Job processing
- Job prioritization
- Job monitoring
- Error handling

### Detailed Architecture

```mermaid
graph TD
    subgraph "Job Queue Service"
        JM[Job Manager]
        JP[Job Processor]
        JS[Job Scheduler]
        JH[Job Handler]
        EM[Error Manager]
    end
    
    JM --> JP
    JP --> JS
    JS --> JH
    JH --> EM
```

#### Job Manager
- **Queue Creation**: Creates job queues
- **Job Submission**: Submits jobs to queues
- **Job Retrieval**: Fetches job information
- **Job Cancellation**: Cancels pending jobs

#### Job Processor
- **Job Execution**: Processes queued jobs
- **Job Prioritization**: Manages job priorities
- **Job Throttling**: Controls job processing rate
- **Job Batching**: Processes jobs in batches

#### Job Scheduler
- **Job Scheduling**: Schedules delayed jobs
- **Job Recurrence**: Manages recurring jobs
- **Job Dependencies**: Handles job dependencies
- **Job Timing**: Manages job timing

#### Job Handler
- **Job Types**: Defines different job types
- **Job Logic**: Implements job processing logic
- **Job Results**: Handles job results
- **Job Cleanup**: Performs post-job cleanup

#### Error Manager
- **Error Detection**: Detects job errors
- **Error Logging**: Logs job errors
- **Error Recovery**: Handles error recovery
- **Error Notification**: Notifies about errors

### Job Types
- **Resume Generation Jobs**: `resume-generation`
  - Input: Resume ID, Template ID, Export Options
  - Processing: HTML/CSS to PDF conversion
  - Output: Generated PDF file path

- **Notification Jobs**: `notification`
  - Input: User ID, Notification Type, Message
  - Processing: Notification delivery
  - Output: Delivery status

- **Cleanup Jobs**: `cleanup`
  - Input: Resource Type, Resource ID
  - Processing: Resource cleanup
  - Output: Cleanup status

## 7. Puppeteer Microservice Component

### Overview
The Puppeteer Microservice handles PDF generation using headless Chrome, providing high-quality resume document creation.

### Core Responsibilities
- PDF generation
- HTML rendering
- Document optimization
- Error handling
- Performance monitoring

### Detailed Architecture

```mermaid
graph TD
    subgraph "Puppeteer Microservice"
        BM[Browser Manager]
        PM[Page Manager]
        RG[Renderer Generator]
        DO[Document Optimizer]
        PMT[Performance Monitor]
    end
    
    BM --> PM
    PM --> RG
    RG --> DO
    DO --> PMT
```

#### Browser Manager
- **Browser Instance**: Manages Chrome browser instances
- **Browser Configuration**: Configures browser settings
- **Browser Pooling**: Maintains browser pool
- **Browser Health**: Monitors browser health

#### Page Manager
- **Page Creation**: Creates browser pages
- **Page Navigation**: Navigates to content
- **Page Interaction**: Interacts with page content
- **Page Cleanup**: Cleans up page resources

#### Renderer Generator
- **HTML Loading**: Loads HTML content
- **CSS Processing**: Processes CSS styles
- **PDF Generation**: Generates PDF documents
- **Quality Control**: Ensures output quality

#### Document Optimizer
- **Size Optimization**: Optimizes document size
- **Performance Optimization**: Optimizes rendering performance
- **Quality Optimization**: Optimizes output quality
- **Format Optimization**: Optimizes document format

#### Performance Monitor
- **Performance Tracking**: Tracks rendering performance
- **Resource Monitoring**: Monitors resource usage
- **Error Tracking**: Tracks rendering errors
- **Metrics Collection**: Collects performance metrics

## Component Interactions

### Authentication Flow
1. **Client → API Server**: Initiate Google OAuth
2. **API Server → Authentication Service**: Process OAuth request
3. **Authentication Service → Supabase**: Handle OAuth flow
4. **Supabase → Authentication Service**: Return user data and tokens
5. **Authentication Service → API Server**: Process authentication response
6. **API Server → Client**: Return authentication result

### Resume Creation Flow
1. **Client → API Server**: Create resume request
2. **API Server → Resume Service**: Process resume creation
3. **Resume Service → Template Service**: Apply template
4. **Template Service → Resume Service**: Return styled resume
5. **Resume Service → Supabase**: Store resume data
6. **Resume Service → API Server**: Return creation result
7. **API Server → Client**: Return resume data

### Resume Generation Flow
1. **Client → API Server**: Generate PDF request
2. **API Server → Resume Service**: Validate resume data
3. **Resume Service → Job Queue Service**: Submit generation job
4. **Job Queue Service → WebSocket Server**: Notify job start
5. **WebSocket Server → Client**: Send generation start notification
6. **Job Queue Service → Puppeteer Microservice**: Process generation job
7. **Puppeteer Microservice → Supabase Storage**: Store generated PDF
8. **Puppeteer Microservice → Job Queue Service**: Return generation result
9. **Job Queue Service → WebSocket Server**: Notify job completion
10. **WebSocket Server → Client**: Send generation completion notification
11. **Client → API Server**: Download PDF request
12. **API Server → Supabase Storage**: Retrieve PDF file
13. **API Server → Client**: Return PDF file

### Real-time Communication Flow
1. **Client → WebSocket Server**: Establish connection
2. **WebSocket Server → Authentication Service**: Validate connection
3. **Authentication Service → WebSocket Server**: Return validation result
4. **WebSocket Server → Client**: Confirm connection
5. **Job Queue Service → WebSocket Server**: Send job status update
6. **WebSocket Server → Client**: Forward status update
7. **Client → WebSocket Server**: Send chat message
8. **WebSocket Server → AI Service**: Process chat message
9. **AI Service → WebSocket Server**: Return chat response
10. **WebSocket Server → Client**: Forward chat response

This detailed component architecture provides a comprehensive understanding of how each system component functions and interacts with others, ensuring a robust, scalable, and maintainable backend for the AI Resume Builder MVP V1.