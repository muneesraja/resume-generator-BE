import type { Context } from 'elysia'
import { logger } from '../utils/logger'

export const errorHandler = (error: Error, context: Context) => {
  logger.error('Error occurred:', {
    error: error.message,
    stack: error.stack,
    path: context.path,
    method: context.request.method,
  })

  // Handle different types of errors
  if (error.name === 'ValidationError') {
    return new Response(JSON.stringify({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: error.message,
        details: error.cause || null,
      },
    }), {
      status: 400,
      headers: {
        'Content-Type': 'application/json',
      },
    })
  }

  if (error.name === 'UnauthorizedError') {
    return new Response(JSON.stringify({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
      },
    }), {
      status: 401,
      headers: {
        'Content-Type': 'application/json',
      },
    })
  }

  if (error.name === 'ForbiddenError') {
    return new Response(JSON.stringify({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'Access denied',
      },
    }), {
      status: 403,
      headers: {
        'Content-Type': 'application/json',
      },
    })
  }

  if (error.name === 'NotFoundError') {
    return new Response(JSON.stringify({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: error.message || 'Resource not found',
      },
    }), {
      status: 404,
      headers: {
        'Content-Type': 'application/json',
      },
    })
  }

  // Default error response
  return new Response(JSON.stringify({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error',
    },
  }), {
    status: 500,
    headers: {
      'Content-Type': 'application/json',
    },
  })
}