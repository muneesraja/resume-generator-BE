import { logger } from '../utils/logger'

export const errorHandler = ({ code, error, request }: any) => {
  logger.error('Error occurred:', {
    error: error?.message || String(error),
    stack: error?.stack,
    path: request?.url || 'unknown',
    method: request?.method || 'unknown',
  })

  // Handle 404 errors
  if (code === 'NOT_FOUND') {
    return new Response(JSON.stringify({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found',
      },
    }), {
      status: 404,
      headers: {
        'Content-Type': 'application/json',
      },
    })
  }

  // Handle validation errors
  if (code === 'VALIDATION') {
    return new Response(JSON.stringify({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: error?.message || 'Validation failed',
        details: error?.all || null,
      },
    }), {
      status: 400,
      headers: {
        'Content-Type': 'application/json',
      },
    })
  }

  // Handle other specific errors
  if (error?.name === 'UnauthorizedError') {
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

  if (error?.name === 'ForbiddenError') {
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

  // Default error response
  return new Response(JSON.stringify({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: process.env.NODE_ENV === 'development' ? (error?.message || String(error)) : 'Internal server error',
    },
  }), {
    status: 500,
    headers: {
      'Content-Type': 'application/json',
    },
  })
}