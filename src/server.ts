import { Elysia } from 'elysia'
import { cors } from '@elysiajs/cors'
import { jwt } from '@elysiajs/jwt'
import { swagger } from '@elysiajs/swagger'
import { serverConfig } from './config/server.config'
import { authRoutes } from './routes/auth.routes'
import { userRoutes } from './routes/user.routes'
import { authMiddleware, cleanupAuthContext } from './middleware/auth.middleware'
import { errorHandler } from './middleware/error.middleware'
import { logger } from './utils/logger'

const app = new Elysia({
  serve: {
    maxRequestBodySize: 1024 * 1024 * 5, // 5MB
  },
})

// CORS configuration
app.use(cors({
  origin: serverConfig.cors.origin,
  credentials: serverConfig.cors.credentials,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
}))

// Swagger configuration
app.use(swagger({
  documentation: {
    info: {
      title: 'AI Resume Builder API',
      description: 'Backend API for AI-powered resume creation and management',
      version: '1.0.0',
    },
    tags: [
      { name: 'Health', description: 'Health check endpoints' },
      { name: 'Authentication', description: 'User authentication endpoints' },
      { name: 'Users', description: 'User management endpoints' },
    ],
    security: [
      {
        bearerAuth: [],
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
  },
}))

// JWT configuration
app.use(
  jwt({
    name: 'jwt',
    secret: serverConfig.jwt.secret,
    exp: serverConfig.jwt.expiresIn,
  })
)

// Global error handler
app.onError(errorHandler)

// Add cleanup hook for auth context
app.onAfterHandle(cleanupAuthContext)

// Request logging
app.onRequest(({ request }) => {
  logger.info(`${request.method} ${request.url}`, {
    method: request.method,
    url: request.url,
    userAgent: request.headers.get('user-agent'),
  })
})

// Health check endpoint
app.get('/health', () => ({
  success: true,
  message: 'Server is running',
  timestamp: new Date().toISOString(),
  environment: serverConfig.nodeEnv,
}), {
  detail: {
    tags: ['Health'],
    summary: 'Health check',
    description: 'Check if the server is running and healthy',
    responses: {
      200: {
        description: 'Server is healthy',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                success: { type: 'boolean' },
                message: { type: 'string' },
                timestamp: { type: 'string', format: 'date-time' },
                environment: { type: 'string' },
              },
            },
          },
        },
      },
    },
  },
})

// API routes with prefix
app.group('/api/v1', (app) => {
  // Public routes (no authentication required)
  app.group('/auth', (app) => {
    logger.info('Registering auth routes at /api/v1/auth')
    return app.use(authRoutes)
  })

  // Protected routes (authentication required)
  app.guard(
    {
      beforeHandle: authMiddleware,
    },
    (app) =>
      app
        .group('/users', (app) => app.use(userRoutes))
        // Add more protected route groups here
  )
  return app
})

// Start server
app.listen(serverConfig.port, () => {
  logger.info(`🚀 Server is running on port ${serverConfig.port}`)
  logger.info(`🌍 Environment: ${serverConfig.nodeEnv}`)
  logger.info(`🔧 Development bypass: ${serverConfig.devBypass.enabled ? 'Enabled' : 'Disabled'}`)
})

export type App = typeof app