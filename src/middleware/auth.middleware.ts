import type { Context } from 'elysia'
import { serverConfig } from '../config/server.config'
import { logger } from '../utils/logger'

export interface AuthContext {
  userId: string
  email: string
  isDevelopmentBypass: boolean
}

// Store to hold user context during request processing
const userContextStore = new Map<string, AuthContext>()

export const authMiddleware = async (context: Context) => {
  const authHeader = context.request.headers.get('authorization')
  
  // Check for development bypass
  if (serverConfig.devBypass.enabled) {
    const bypassToken = authHeader?.replace('Bearer ', '')
    
    if (bypassToken === serverConfig.devBypass.token) {
      logger.info('Development bypass authentication successful', {
        email: serverConfig.devBypass.email,
        path: context.request.url,
      })
      
      // Set user context for development bypass
      const userContext: AuthContext = {
        userId: 'dev-bypass-user-id',
        email: serverConfig.devBypass.email,
        isDevelopmentBypass: true,
      }
      
      // Store user context using request ID as key
      const requestId = context.request.headers.get('x-request-id') || Date.now().toString()
      userContextStore.set(requestId, userContext)
      
      // Add request ID to headers for later retrieval
      context.request.headers.set('x-request-id', requestId)
      
      return
    }
  }
  
  // Regular JWT authentication
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('Authorization header is required')
  }
  
  const token = authHeader.replace('Bearer ', '')
  
  try {
    // For now, we'll use a simple JWT verification
    // In a real implementation, this would use @elysiajs/jwt
    const jwt = require('jsonwebtoken')
    const decoded = jwt.verify(token, serverConfig.jwt.secret)
    
    if (!decoded || typeof decoded !== 'object') {
      throw new Error('Invalid token')
    }
    
    // Set user context
    const userContext: AuthContext = {
      userId: decoded.sub as string,
      email: decoded.email as string,
      isDevelopmentBypass: false,
    }
    
    // Store user context using request ID as key
    const requestId = context.request.headers.get('x-request-id') || Date.now().toString()
    userContextStore.set(requestId, userContext)
    
    // Add request ID to headers for later retrieval
    context.request.headers.set('x-request-id', requestId)
    
    logger.info('JWT authentication successful', {
      userId: decoded.sub,
      email: decoded.email,
      path: context.request.url,
    })
    
  } catch (error) {
    logger.error('Authentication failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
      path: context.request.url,
    })
    
    throw new Error('Invalid or expired token')
  }
}

// Helper function to get authenticated user from context
export const getAuthUser = (context: Context): AuthContext => {
  const requestId = context.request.headers.get('x-request-id')
  
  if (!requestId) {
    throw new Error('User not authenticated')
  }
  
  const user = userContextStore.get(requestId)
  
  if (!user) {
    throw new Error('User not authenticated')
  }
  
  return user
}

// Helper function to check if user is using development bypass
export const isDevelopmentBypass = (context: Context): boolean => {
  try {
    const user = getAuthUser(context)
    return user.isDevelopmentBypass
  } catch {
    return false
  }
}

// Cleanup function to remove user context after request is processed
export const cleanupAuthContext = (context: Context) => {
  const requestId = context.request.headers.get('x-request-id')
  if (requestId) {
    userContextStore.delete(requestId)
  }
}