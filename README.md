# AI Resume Builder MVP V1 - Authentication System

## Overview

This project implements a robust authentication system for the AI Resume Builder MVP V1, featuring Google OAuth integration, JWT token management, and development bypass functionality.

## Features

### 🔐 Authentication Methods
- **Google OAuth**: Seamless authentication with Google accounts
- **JWT Tokens**: Secure token-based authentication
- **Development Bypass**: Easy testing with development credentials

### 🛡️ Security Features
- **Token Refresh**: Automatic token renewal
- **Protected Routes**: Secure endpoint access
- **Error Handling**: Comprehensive error management
- **CORS Support**: Cross-origin resource sharing

### 🧪 Development Features
- **Development Bypass**: Bypass authentication during development
- **Mock Data**: Development-friendly mock responses
- **Logging**: Comprehensive request/response logging

## Setup

### Prerequisites
- Node.js (v18 or higher)
- Bun runtime
- Supabase account and project

### Environment Variables

Create a `.env` file in the root directory:

```env
# Server Configuration
NODE_ENV=development
PORT=3000

# Supabase Configuration
SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# JWT Configuration
JWT_SECRET=your_jwt_secret_key
JWT_EXPIRES_IN=1h
JWT_REFRESH_EXPIRES_IN=7d

# Development Bypass Configuration
DEV_BYPASS_ENABLED=true
DEV_BYPASS_EMAIL=test@test.com
DEV_BYPASS_TOKEN=dev-bypass-token-123

# CORS Configuration
CORS_ORIGIN=http://localhost:3000
CORS_CREDENTIALS=true
```

### Installation

1. Install dependencies:
```bash
bun install
```

2. Start the development server:
```bash
bun run dev
```

3. Run tests:
```bash
bun test
```

## API Endpoints

### Authentication Endpoints

#### POST /api/v1/auth/google
Initiate Google OAuth authentication flow.

**Request:**
```json
{
  "redirect_url": "http://localhost:3000/auth/callback"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "oauth_url": "https://accounts.google.com/o/oauth2/auth?...",
    "provider": "google"
  }
}
```

#### POST /api/v1/auth/callback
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

#### POST /api/v1/auth/refresh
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

#### POST /api/v1/auth/logout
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

#### POST /api/v1/auth/dev-bypass
Development bypass authentication (only available in development mode).

**Request:**
```json
{
  "bypass_token": "dev-bypass-token-123"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "dev-bypass-user-id",
      "email": "test@test.com",
      "display_name": "Development User",
      "avatar_url": null,
      "created_at": "2023-01-01T00:00:00Z",
      "is_active": true,
      "is_development_bypass": true
    },
    "tokens": {
      "access_token": "jwt_access_token",
      "refresh_token": "jwt_refresh_token",
      "expires_in": 3600
    }
  }
}
```

### User Endpoints

#### GET /api/v1/users/profile
Get current user profile.

**Headers:**
```
Authorization: Bearer <jwt_token>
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
      "bio": "Software engineer with 5 years of experience"
    },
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
    },
    "created_at": "2023-01-01T00:00:00Z",
    "updated_at": "2023-01-01T00:00:00Z"
  }
}
```

#### PUT /api/v1/users/profile
Update user profile.

**Headers:**
```
Authorization: Bearer <jwt_token>
```

**Request:**
```json
{
  "profile": {
    "first_name": "John",
    "last_name": "Doe",
    "phone": "+1-555-0123",
    "location": "New York, NY",
    "bio": "Software engineer with 5 years of experience"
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
      "bio": "Software engineer with 5 years of experience"
    },
    "created_at": "2023-01-01T00:00:00Z",
    "updated_at": "2023-01-01T00:00:00Z"
  }
}
```

## Development Bypass

The development bypass feature allows you to bypass authentication during development. This is useful for testing and development purposes.

### Usage

1. Enable development bypass in your `.env` file:
```env
DEV_BYPASS_ENABLED=true
```

2. Use the development bypass endpoint:
```bash
curl -X POST http://localhost:3000/api/v1/auth/dev-bypass \
  -H "Content-Type: application/json" \
  -d '{"bypass_token": "dev-bypass-token-123"}'
```

3. Use the returned token for authenticated requests:
```bash
curl -X GET http://localhost:3000/api/v1/users/profile \
  -H "Authorization: Bearer <returned_access_token>"
```

### Security Note

Development bypass should only be enabled in development environments. Never enable this feature in production.

## Testing

Run the test suite:

```bash
bun test
```

The test suite includes:
- JWT service tests
- Development bypass tests
- Authentication endpoint tests
- Error handling tests

## Project Structure

```
src/
├── config/
│   ├── database.config.ts    # Supabase configuration
│   └── server.config.ts      # Server configuration
├── middleware/
│   ├── auth.middleware.ts    # Authentication middleware
│   └── error.middleware.ts   # Error handling middleware
├── routes/
│   ├── auth.routes.ts        # Authentication endpoints
│   └── user.routes.ts        # User management endpoints
├── services/
│   ├── jwt.service.ts        # JWT token management
│   └── supabase.service.ts   # Supabase integration
├── tests/
│   └── auth.test.ts          # Authentication tests
├── utils/
│   └── logger.ts             # Logging utility
└── server.ts                 # Main server file
```

## Security Considerations

1. **Environment Variables**: Never commit sensitive information to version control
2. **Token Expiration**: Use appropriate token expiration times
3. **HTTPS**: Always use HTTPS in production
4. **CORS**: Configure CORS properly for your domain
5. **Rate Limiting**: Implement rate limiting for authentication endpoints
6. **Input Validation**: Validate all user inputs
7. **Error Messages**: Use generic error messages for security

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Run the test suite
6. Submit a pull request

## License

This project is licensed under the MIT License.
