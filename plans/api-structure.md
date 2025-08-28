# AI Resume Builder MVP V1 - API Structure with Authentication and Protected Endpoints

## Overview

This document outlines the comprehensive API structure for the AI Resume Builder MVP V1, including authentication mechanisms, protected endpoints, request/response formats, and security considerations. The API is designed to be RESTful, stateless, and secure, leveraging Supabase for authentication and authorization.

## API Architecture

```mermaid
graph TB
    subgraph "API Gateway"
        API[API Server - Bun/Elysia]
        AUTH[Authentication Middleware]
        VALID[Validation Middleware]
        ERROR[Error Handler]
    end
    
    subgraph "Public Endpoints"
        PUB_AUTH[Public Auth Endpoints]
        PUB_TEMPLATES[Public Template Endpoints]
    end
    
    subgraph "Protected Endpoints"
        PROT_USERS[Protected User Endpoints]
        PROT_RESUMES[Protected Resume Endpoints]
        PROT_FILES[Protected File Endpoints]
    end
    
    subgraph "External Services"
        SUPABASE[Supabase Auth]
        STORAGE[Supabase Storage]
        QUEUE[BullMQ Queue]
    end
    
    API --> AUTH
    API --> VALID
    API --> ERROR
    AUTH --> SUPABASE
    VALID --> PUB_AUTH
    VALID --> PUB_TEMPLATES
    AUTH --> PROT_USERS
    AUTH --> PROT_RESUMES
    AUTH --> PROT_FILES
    PROT_RESUMES --> QUEUE
    PROT_FILES --> STORAGE
```

## Base URL and Versioning

- **Base URL**: `https://api.airesume.app/v1`
- **API Version**: `v1`
- **Content-Type**: `application/json`

## Authentication Flow

### 1. Google OAuth Authentication

```mermaid
sequenceDiagram
    participant C as Client
    participant A as API Server
    participant S as Supabase
    participant G as Google
    
    C->>A: POST /auth/google
    A->>S: Initiate OAuth
    S->>G: Redirect to Google
    G->>C: Google Auth Page
    C->>G: User credentials
    G->>S: Authorization code
    S->>S: Exchange for tokens
    S->>A: Return user data + JWT
    A->>C: Return auth response
```

### Authentication Endpoints

#### POST /auth/google
Initiate Google OAuth authentication flow.

**Request:**
```json
{
  "redirect_url": "https://app.airesume.com/auth/callback"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "oauth_url": "https://accounts.google.com/o/oauth2/auth?...",
    "state": "random_state_string"
  }
}
```

#### POST /auth/callback
Handle Google OAuth callback.

**Request:**
```json
{
  "code": "authorization_code_from_google",
  "state": "state_string_from_initiation"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "display_name": "John Doe",
      "avatar_url": "https://example.com/avatar.jpg",
      "created_at": "2023-01-01T00:00:00Z",
      "is_active": true
    },
    "tokens": {
      "access_token": "jwt_access_token",
      "refresh_token": "jwt_refresh_token",
      "expires_in": 3600
    }
  }
}
```

#### POST /auth/refresh
Refresh JWT access token.

**Request:**
```json
{
  "refresh_token": "jwt_refresh_token"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "access_token": "new_jwt_access_token",
    "expires_in": 3600
  }
}
```

#### POST /auth/logout
Terminate user session.

**Request:**
```json
{
  "refresh_token": "jwt_refresh_token"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Successfully logged out"
}
```

## Public Endpoints

### Template Endpoints

#### GET /templates
List all available templates.

**Query Parameters:**
- `category` (optional): Filter by category
- `is_premium` (optional): Filter by premium status
- `limit` (optional): Number of results per page (default: 20)
- `offset` (optional): Offset for pagination (default: 0)

**Response:**
```json
{
  "success": true,
  "data": {
    "templates": [
      {
        "id": "uuid",
        "name": "Modern Professional",
        "description": "Clean and modern design",
        "category": "professional",
        "preview_url": "https://example.com/preview.jpg",
        "is_premium": false,
        "created_at": "2023-01-01T00:00:00Z"
      }
    ],
    "pagination": {
      "total": 25,
      "limit": 20,
      "offset": 0,
      "has_more": true
    }
  }
}
```

#### GET /templates/{id}
Get specific template details.

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "Modern Professional",
    "description": "Clean and modern design",
    "category": "professional",
    "preview_url": "https://example.com/preview.jpg",
    "is_premium": false,
    "template_config": {
      "layout": {...},
      "typography": {...},
      "sections": {...}
    },
    "created_at": "2023-01-01T00:00:00Z",
    "updated_at": "2023-01-01T00:00:00Z"
  }
}
```

#### POST /templates/{id}/preview
Generate template preview with sample data.

**Request:**
```json
{
  "data": {
    "personal_info": {...},
    "sections": [...]
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "preview_url": "https://example.com/preview/uuid",
    "expires_at": "2023-01-01T01:00:00Z"
  }
}
```

## Protected Endpoints

All protected endpoints require a valid JWT token in the Authorization header:

```
Authorization: Bearer <jwt_token>
```

### User Endpoints

#### GET /users/profile
Get current user profile.

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "email": "user@example.com",
    "display_name": "John Doe",
    "avatar_url": "https://example.com/avatar.jpg",
    "profile": {
      "first_name": "John",
      "last_name": "Doe",
      "phone": "+1-555-0123",
      "location": "New York, NY",
      "bio": "Software engineer with 5 years of experience",
      "social_links": {
        "linkedin": "https://linkedin.com/in/johndoe",
        "github": "https://github.com/johndoe"
      }
    },
    "preferences": {
      "theme_settings": {...},
      "notification_settings": {...},
      "export_settings": {...}
    },
    "created_at": "2023-01-01T00:00:00Z",
    "updated_at": "2023-01-01T00:00:00Z"
  }
}
```

#### PUT /users/profile
Update user profile.

**Request:**
```json
{
  "profile": {
    "first_name": "John",
    "last_name": "Doe",
    "phone": "+1-555-0123",
    "location": "New York, NY",
    "bio": "Software engineer with 5 years of experience",
    "social_links": {
      "linkedin": "https://linkedin.com/in/johndoe",
      "github": "https://github.com/johndoe"
    }
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "email": "user@example.com",
    "display_name": "John Doe",
    "avatar_url": "https://example.com/avatar.jpg",
    "profile": {
      "first_name": "John",
      "last_name": "Doe",
      "phone": "+1-555-0123",
      "location": "New York, NY",
      "bio": "Software engineer with 5 years of experience",
      "social_links": {
        "linkedin": "https://linkedin.com/in/johndoe",
        "github": "https://github.com/johndoe"
      }
    },
    "created_at": "2023-01-01T00:00:00Z",
    "updated_at": "2023-01-01T00:00:00Z"
  }
}
```

#### PUT /users/preferences
Update user preferences.

**Request:**
```json
{
  "preferences": {
    "theme_settings": {
      "primary_color": "#3b82f6",
      "secondary_color": "#64748b",
      "font_family": "Inter",
      "font_size": 16
    },
    "notification_settings": {
      "email": true,
      "push": true,
      "resume_generation": true,
      "marketing": false
    },
    "export_settings": {
      "default_format": "pdf",
      "default_quality": "high",
      "include_metadata": true
    }
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "theme_settings": {
      "primary_color": "#3b82f6",
      "secondary_color": "#64748b",
      "font_family": "Inter",
      "font_size": 16
    },
    "notification_settings": {
      "email": true,
      "push": true,
      "resume_generation": true,
      "marketing": false
    },
    "export_settings": {
      "default_format": "pdf",
      "default_quality": "high",
      "include_metadata": true
    },
    "updated_at": "2023-01-01T00:00:00Z"
  }
}
```

#### DELETE /users/account
Delete user account.

**Request:**
```json
{
  "password": "user_password_confirmation"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Account successfully deleted"
}
```

### Resume Endpoints

#### GET /resumes
List user's resumes.

**Query Parameters:**
- `limit` (optional): Number of results per page (default: 20)
- `offset` (optional): Offset for pagination (default: 0)
- `sort_by` (optional): Sort field (default: created_at)
- `sort_order` (optional): Sort order (default: desc)

**Response:**
```json
{
  "success": true,
  "data": {
    "resumes": [
      {
        "id": "uuid",
        "title": "Software Engineer Resume",
        "description": "Resume for software engineering positions",
        "template_id": "uuid",
        "template_name": "Modern Professional",
        "metadata": {
          "last_modified": "2023-01-01T00:00:00Z",
          "version_count": 3,
          "has_generated_files": true
        },
        "created_at": "2023-01-01T00:00:00Z",
        "updated_at": "2023-01-01T00:00:00Z",
        "is_active": true
      }
    ],
    "pagination": {
      "total": 5,
      "limit": 20,
      "offset": 0,
      "has_more": false
    }
  }
}
```

#### POST /resumes
Create new resume.

**Request:**
```json
{
  "title": "Software Engineer Resume",
  "description": "Resume for software engineering positions",
  "template_id": "uuid"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "title": "Software Engineer Resume",
    "description": "Resume for software engineering positions",
    "template_id": "uuid",
    "template_name": "Modern Professional",
    "metadata": {},
    "created_at": "2023-01-01T00:00:00Z",
    "updated_at": "2023-01-01T00:00:00Z",
    "is_active": true
  }
}
```

#### GET /resumes/{id}
Get specific resume.

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "title": "Software Engineer Resume",
    "description": "Resume for software engineering positions",
    "template_id": "uuid",
    "template_name": "Modern Professional",
    "content": {
      "personal_info": {...},
      "sections": [...]
    },
    "metadata": {
      "last_modified": "2023-01-01T00:00:00Z",
      "version_count": 3,
      "has_generated_files": true
    },
    "created_at": "2023-01-01T00:00:00Z",
    "updated_at": "2023-01-01T00:00:00Z",
    "is_active": true
  }
}
```

#### PUT /resumes/{id}
Update resume.

**Request:**
```json
{
  "title": "Updated Software Engineer Resume",
  "description": "Updated resume for software engineering positions",
  "template_id": "uuid",
  "content": {
    "personal_info": {...},
    "sections": [...]
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "title": "Updated Software Engineer Resume",
    "description": "Updated resume for software engineering positions",
    "template_id": "uuid",
    "template_name": "Modern Professional",
    "content": {
      "personal_info": {...},
      "sections": [...]
    },
    "metadata": {
      "last_modified": "2023-01-01T00:00:00Z",
      "version_count": 4,
      "has_generated_files": true
    },
    "created_at": "2023-01-01T00:00:00Z",
    "updated_at": "2023-01-01T00:00:00Z",
    "is_active": true
  }
}
```

#### DELETE /resumes/{id}
Delete resume.

**Response:**
```json
{
  "success": true,
  "message": "Resume successfully deleted"
}
```

#### POST /resumes/{id}/generate
Generate PDF from resume.

**Request:**
```json
{
  "format": "pdf",
  "quality": "high",
  "options": {
    "include_metadata": true,
    "watermark": false
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "job_id": "uuid",
    "status": "queued",
    "estimated_time": 30,
    "message": "Resume generation queued successfully"
  }
}
```

#### GET /resumes/{id}/versions
List resume versions.

**Response:**
```json
{
  "success": true,
  "data": {
    "versions": [
      {
        "id": "uuid",
        "version_number": 1,
        "change_description": "Initial version",
        "created_at": "2023-01-01T00:00:00Z",
        "created_by": "uuid"
      }
    ]
  }
}
```

#### POST /resumes/{id}/versions/{version_id}/restore
Restore resume to specific version.

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "title": "Software Engineer Resume",
    "description": "Resume for software engineering positions",
    "template_id": "uuid",
    "template_name": "Modern Professional",
    "content": {
      "personal_info": {...},
      "sections": [...]
    },
    "metadata": {
      "last_modified": "2023-01-01T00:00:00Z",
      "version_count": 5,
      "has_generated_files": true
    },
    "created_at": "2023-01-01T00:00:00Z",
    "updated_at": "2023-01-01T00:00:00Z",
    "is_active": true
  }
}
```

### File Endpoints

#### GET /files/{file_id}/download
Download generated file.

**Response:**
```
Binary file data with appropriate headers:
- Content-Type: application/pdf
- Content-Disposition: attachment; filename="resume.pdf"
- Content-Length: 123456
```

#### GET /files/{file_id}/info
Get file information.

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "file_name": "software-engineer-resume.pdf",
    "file_type": "pdf",
    "file_size": 123456,
    "file_url": "https://example.com/files/resume.pdf",
    "generation_status": "completed",
    "generation_metadata": {
      "template_id": "uuid",
      "format": "pdf",
      "quality": "high",
      "generated_at": "2023-01-01T00:00:00Z"
    },
    "created_at": "2023-01-01T00:00:00Z",
    "expires_at": "2023-01-02T00:00:00Z"
  }
}
```

### Job Status Endpoints

#### GET /jobs/{job_id}/status
Get job status.

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "job_type": "resume-generation",
    "job_status": "completed",
    "progress": 100,
    "job_result": {
      "file_id": "uuid",
      "file_url": "https://example.com/files/resume.pdf",
      "file_size": 123456
    },
    "error_message": null,
    "retry_count": 0,
    "scheduled_at": "2023-01-01T00:00:00Z",
    "started_at": "2023-01-01T00:00:05Z",
    "completed_at": "2023-01-01T00:00:30Z",
    "created_at": "2023-01-01T00:00:00Z",
    "updated_at": "2023-01-01T00:00:30Z"
  }
}
```

### Notification Endpoints

#### GET /notifications
Get user notifications.

**Query Parameters:**
- `limit` (optional): Number of results per page (default: 20)
- `offset` (optional): Offset for pagination (default: 0)
- `is_read` (optional): Filter by read status

**Response:**
```json
{
  "success": true,
  "data": {
    "notifications": [
      {
        "id": "uuid",
        "notification_type": "resume_generation",
        "title": "Resume Generated",
        "message": "Your resume has been successfully generated",
        "metadata": {
          "resume_id": "uuid",
          "file_id": "uuid"
        },
        "is_read": false,
        "is_delivered": true,
        "read_at": null,
        "delivered_at": "2023-01-01T00:00:30Z",
        "created_at": "2023-01-01T00:00:30Z"
      }
    ],
    "pagination": {
      "total": 10,
      "limit": 20,
      "offset": 0,
      "has_more": false
    }
  }
}
```

#### PUT /notifications/{id}/read
Mark notification as read.

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "is_read": true,
    "read_at": "2023-01-01T00:00:00Z"
  }
}
```

## Error Handling

### Standard Error Response Format

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message",
    "details": {
      "field": "Additional error details"
    }
  }
}
```

### Common Error Codes

| Error Code | HTTP Status | Description |
|-------------|-------------|-------------|
| `UNAUTHORIZED` | 401 | Authentication required or token invalid |
| `FORBIDDEN` | 403 | User does not have permission |
| `NOT_FOUND` | 404 | Resource not found |
| `VALIDATION_ERROR` | 422 | Request validation failed |
| `RATE_LIMITED` | 429 | Too many requests |
| `INTERNAL_ERROR` | 500 | Internal server error |

### Error Examples

#### Authentication Error
```json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Invalid or expired authentication token",
    "details": {
      "token": "JWT token validation failed"
    }
  }
}
```

#### Validation Error
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": {
      "email": "Email is required",
      "password": "Password must be at least 8 characters"
    }
  }
}
```

#### Not Found Error
```json
{
  "success": false,
  "error": {
    "code": "NOT_FOUND",
    "message": "Resource not found",
    "details": {
      "resource": "Resume",
      "id": "non-existent-uuid"
    }
  }
}
```

## Rate Limiting

### Rate Limit Headers

All API responses include rate limiting headers:

```
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset: 1640995200
```

### Rate Limit Tiers

| Endpoint Type | Limit | Window |
|---------------|-------|--------|
| Public endpoints | 100 requests | 15 minutes |
| Authenticated endpoints | 1000 requests | 15 minutes |
| File download endpoints | 50 requests | 15 minutes |

## Security Considerations

### JWT Token Security

- Token expiration: 1 hour for access tokens, 30 days for refresh tokens
- Token signing: RS256 algorithm
- Token claims: Standard claims plus custom user data
- Token validation: Signature verification and expiration check

### Request Validation

- Input sanitization for all user inputs
- Schema validation using Zod
- SQL injection prevention through parameterized queries
- XSS prevention through proper escaping

### Data Protection

- HTTPS only for all API communications
- Sensitive data never logged
- PII data encrypted at rest
- GDPR compliance for user data

### CORS Configuration

```json
{
  "origin": ["https://app.airesume.com"],
  "methods": ["GET", "POST", "PUT", "DELETE"],
  "allowedHeaders": ["Content-Type", "Authorization"],
  "credentials": true
}
```

## WebSocket Events

### Connection Events

#### connect
Client connects to WebSocket server.

**Client Event:**
```json
{
  "event": "connect",
  "data": {
    "token": "jwt_token"
  }
}
```

**Server Response:**
```json
{
  "event": "connected",
  "data": {
    "user_id": "uuid",
    "connection_id": "uuid"
  }
}
```

### Resume Generation Events

#### resume:generation:start
Notifies client that resume generation has started.

**Server Event:**
```json
{
  "event": "resume:generation:start",
  "data": {
    "job_id": "uuid",
    "resume_id": "uuid",
    "estimated_time": 30
  }
}
```

#### resume:generation:progress
Updates generation progress.

**Server Event:**
```json
{
  "event": "resume:generation:progress",
  "data": {
    "job_id": "uuid",
    "resume_id": "uuid",
    "progress": 50,
    "message": "Processing resume content"
  }
}
```

#### resume:generation:complete
Notifies client that generation is complete.

**Server Event:**
```json
{
  "event": "resume:generation:complete",
  "data": {
    "job_id": "uuid",
    "resume_id": "uuid",
    "file_id": "uuid",
    "file_url": "https://example.com/files/resume.pdf",
    "duration": 30
  }
}
```

#### resume:generation:error
Notifies client of generation error.

**Server Event:**
```json
{
  "event": "resume:generation:error",
  "data": {
    "job_id": "uuid",
    "resume_id": "uuid",
    "error": "Template rendering failed",
    "retry_possible": true
  }
}
```

### AI Chat Events

#### chat:message
Send chat message to AI.

**Client Event:**
```json
{
  "event": "chat:message",
  "data": {
    "message": "How can I improve my resume?",
    "context": {
      "resume_id": "uuid"
    }
  }
}
```

#### chat:response
Receive AI response.

**Server Event:**
```json
{
  "event": "chat:response",
  "data": {
    "message_id": "uuid",
    "response": "You can improve your resume by...",
    "suggestions": [
      "Add more specific achievements",
      "Include relevant keywords",
      "Quantify your accomplishments"
    ]
  }
}
```

#### chat:typing
Typing indicator.

**Server Event:**
```json
{
  "event": "chat:typing",
  "data": {
    "is_typing": true
  }
}
```

This comprehensive API structure provides a solid foundation for the AI Resume Builder MVP V1, ensuring secure, scalable, and maintainable backend services with proper authentication, authorization, and real-time communication capabilities.