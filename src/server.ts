import { Elysia } from 'elysia'
import { cors } from '@elysiajs/cors'
import { jwt } from '@elysiajs/jwt'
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
}))

// API routes with prefix
app.group('/api/v1', (app) => {
  // Public routes (no authentication required)
  app.group('/auth', (app) => app.use(authRoutes))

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