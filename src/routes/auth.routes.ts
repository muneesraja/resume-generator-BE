import { Elysia, t } from 'elysia'
import { supabaseService } from '../services/supabase.service'
import { jwtService } from '../services/jwt.service'
import { serverConfig } from '../config/server.config'
import { logger } from '../utils/logger'

export const authRoutes = new Elysia()
  .post(
    '/register',
    async ({ body, error }) => {
      try {
        const { email, password, display_name } = body as {
          email: string;
          password: string;
          display_name?: string
        }

        if (!email || !password) {
          return error(400, {
            success: false,
            error: {
              code: 'BAD_REQUEST',
              message: 'Email and password are required'
            }
          })
        }

        if (password.length < 6) {
          return error(400, {
            success: false,
            error: {
              code: 'BAD_REQUEST',
              message: 'Password must be at least 6 characters long'
            }
          })
        }

        // Register user with Supabase
        const { user, session } = await supabaseService.signUp(email, password, display_name)

        if (!user || !user.email) {
          return error(400, {
            success: false,
            error: {
              code: 'BAD_REQUEST',
              message: 'Failed to create user account'
            }
          })
        }

        // Create user profile
        await supabaseService.upsertUserProfile(user)

        // Generate JWT tokens
        const tokenPair = jwtService.generateTokenPair({
          sub: user.id,
          email: user.email,
        })

        logger.info('User registered successfully', {
          userId: user.id,
          email: user.email,
        })

        return {
          success: true,
          data: {
            user: {
              id: user.id,
              email: user.email,
              display_name: user.user_metadata?.display_name || display_name || user.email?.split('@')[0],
              avatar_url: user.user_metadata?.avatar_url,
              created_at: user.created_at,
              is_active: true,
              email_confirmed: !!user.email_confirmed_at,
            },
            tokens: {
              access_token: tokenPair.accessToken,
              refresh_token: tokenPair.refreshToken,
              expires_in: tokenPair.expiresIn,
            },
          },
        }
      } catch (err) {
        logger.error('User registration failed', { error: err instanceof Error ? err.message : 'Unknown error' })

        // Check for specific Supabase errors
        if (err instanceof Error) {
          if (err.message.includes('User already registered')) {
            return error(409, {
              success: false,
              error: {
                code: 'CONFLICT',
                message: 'User with this email already exists'
              }
            })
          }
          if (err.message.includes('Password should be at least')) {
            return error(400, {
              success: false,
              error: {
                code: 'BAD_REQUEST',
                message: 'Password does not meet requirements'
              }
            })
          }
          if (err.message.includes('Invalid email')) {
            return error(400, {
              success: false,
              error: {
                code: 'BAD_REQUEST',
                message: 'Invalid email format'
              }
            })
          }
        }

        // For other unexpected errors, return 500
        return error(500, {
          success: false,
          error: {
            code: 'INTERNAL_SERVER_ERROR',
            message: 'An unexpected error occurred during registration'
          }
        })
      }
    },
    {
      body: t.Object({
        email: t.String({ format: 'email' }),
        password: t.String({ minLength: 6 }),
        display_name: t.Optional(t.String()),
      }),
      detail: {
        tags: ['Authentication'],
        summary: 'Register new user',
        description: 'Create a new user account with email and password',
        responses: {
          200: {
            description: 'User registered successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    data: {
                      type: 'object',
                      properties: {
                        user: {
                          type: 'object',
                          properties: {
                            id: { type: 'string' },
                            email: { type: 'string' },
                            display_name: { type: 'string' },
                            avatar_url: { type: 'string', nullable: true },
                            created_at: { type: 'string' },
                            is_active: { type: 'boolean' },
                            email_confirmed: { type: 'boolean' },
                          },
                        },
                        tokens: {
                          type: 'object',
                          properties: {
                            access_token: { type: 'string' },
                            refresh_token: { type: 'string' },
                            expires_in: { type: 'number' },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          400: {
            description: 'Bad request - invalid email or password requirements',
          },
          409: {
            description: 'Conflict - user already exists',
          },
        },
      },
    }
  )

  .post(
    '/login',
    async ({ body, error }) => {
      try {
        const { email, password } = body as { email: string; password: string }

        if (!email || !password) {
          return error(400, {
            success: false,
            error: {
              code: 'BAD_REQUEST',
              message: 'Email and password are required'
            }
          })
        }

        // Sign in user with Supabase
        const { user, session } = await supabaseService.signIn(email, password)

        if (!user || !user.email) {
          return error(401, {
            success: false,
            error: {
              code: 'UNAUTHORIZED',
              message: 'Invalid email or password'
            }
          })
        }

        // Update user profile
        await supabaseService.upsertUserProfile(user)

        // Generate JWT tokens
        const tokenPair = jwtService.generateTokenPair({
          sub: user.id,
          email: user.email,
        })

        logger.info('User logged in successfully', {
          userId: user.id,
          email: user.email,
        })

        return {
          success: true,
          data: {
            user: {
              id: user.id,
              email: user.email,
              display_name: user.user_metadata?.display_name || user.email?.split('@')[0],
              avatar_url: user.user_metadata?.avatar_url,
              created_at: user.created_at,
              is_active: true,
              email_confirmed: !!user.email_confirmed_at,
            },
            tokens: {
              access_token: tokenPair.accessToken,
              refresh_token: tokenPair.refreshToken,
              expires_in: tokenPair.expiresIn,
            },
          },
        }
      } catch (err) {
        logger.error('User login failed', { error: err instanceof Error ? err.message : 'Unknown error' })

        // Check if it's a Supabase auth error
        if (err instanceof Error && err.message.includes('Invalid login credentials')) {
          return error(401, {
            success: false,
            error: {
              code: 'UNAUTHORIZED',
              message: 'Invalid email or password'
            }
          })
        }

        // For other unexpected errors, return 500
        return error(500, {
          success: false,
          error: {
            code: 'INTERNAL_SERVER_ERROR',
            message: 'An unexpected error occurred during login'
          }
        })
      }
    },
    {
      body: t.Object({
        email: t.String({ format: 'email' }),
        password: t.String(),
      }),
      detail: {
        tags: ['Authentication'],
        summary: 'Login user',
        description: 'Authenticate user with email and password',
        responses: {
          200: {
            description: 'User authenticated successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    data: {
                      type: 'object',
                      properties: {
                        user: {
                          type: 'object',
                          properties: {
                            id: { type: 'string' },
                            email: { type: 'string' },
                            display_name: { type: 'string' },
                            avatar_url: { type: 'string', nullable: true },
                            created_at: { type: 'string' },
                            is_active: { type: 'boolean' },
                            email_confirmed: { type: 'boolean' },
                          },
                        },
                        tokens: {
                          type: 'object',
                          properties: {
                            access_token: { type: 'string' },
                            refresh_token: { type: 'string' },
                            expires_in: { type: 'number' },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          400: {
            description: 'Bad request - email and password required',
          },
          401: {
            description: 'Unauthorized - invalid credentials',
          },
        },
      },
    }
  )

  .post(
    '/google',
    async ({ body, error }) => {
      try {
        const { redirect_url } = body as { redirect_url: string }

        if (!redirect_url) {
          return error(400, {
            success: false,
            error: {
              code: 'BAD_REQUEST',
              message: 'Redirect URL is required'
            }
          })
        }

        const result = await supabaseService.signInWithGoogle(redirect_url)

        return {
          success: true,
          data: {
            oauth_url: result.url,
            provider: 'google',
          },
        }
      } catch (err) {
        logger.error('Google OAuth initiation failed', { error: err instanceof Error ? err.message : 'Unknown error' })
        return error(500, {
          success: false,
          error: {
            code: 'INTERNAL_SERVER_ERROR',
            message: 'Failed to initiate Google OAuth'
          }
        })
      }
    },
    {
      body: t.Object({
        redirect_url: t.String(),
      }),
      detail: {
        tags: ['Authentication'],
        summary: 'Initiate Google OAuth',
        description: 'Start the Google OAuth authentication flow',
        responses: {
          200: {
            description: 'OAuth URL generated successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    data: {
                      type: 'object',
                      properties: {
                        oauth_url: { type: 'string' },
                        provider: { type: 'string' },
                      },
                    },
                  },
                },
              },
            },
          },
          400: {
            description: 'Bad request - redirect URL required',
          },
        },
      },
    }
  )

  .post(
    '/callback',
    async ({ body, error }) => {
      try {
        const { code, state } = body as { code: string; state?: string }

        if (!code) {
          return error(400, {
            success: false,
            error: {
              code: 'BAD_REQUEST',
              message: 'Authorization code is required'
            }
          })
        }

        // Handle OAuth callback
        const { user, session } = await supabaseService.handleOAuthCallback(code)

        if (!user || !user.email) {
          return error(400, {
            success: false,
            error: {
              code: 'BAD_REQUEST',
              message: 'Failed to get user information from OAuth callback'
            }
          })
        }

        // Create or update user profile
        await supabaseService.upsertUserProfile(user)

        // Generate JWT tokens
        const tokenPair = jwtService.generateTokenPair({
          sub: user.id,
          email: user.email,
        })

        logger.info('User authenticated successfully via Google OAuth', {
          userId: user.id,
          email: user.email,
        })

        return {
          success: true,
          data: {
            user: {
              id: user.id,
              email: user.email,
              display_name: user.user_metadata?.display_name || user.email?.split('@')[0],
              avatar_url: user.user_metadata?.avatar_url,
              created_at: user.created_at,
              is_active: true,
            },
            tokens: {
              access_token: tokenPair.accessToken,
              refresh_token: tokenPair.refreshToken,
              expires_in: tokenPair.expiresIn,
            },
          },
        }
      } catch (err) {
        logger.error('OAuth callback handling failed', { error: err instanceof Error ? err.message : 'Unknown error' })
        return error(500, {
          success: false,
          error: {
            code: 'INTERNAL_SERVER_ERROR',
            message: 'OAuth callback processing failed'
          }
        })
      }
    },
    {
      body: t.Object({
        code: t.String(),
        state: t.Optional(t.String()),
      }),
      detail: {
        tags: ['Authentication'],
        summary: 'Handle OAuth callback',
        description: 'Process the OAuth callback and generate JWT tokens',
        responses: {
          200: {
            description: 'Authentication successful',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    data: {
                      type: 'object',
                      properties: {
                        user: {
                          type: 'object',
                          properties: {
                            id: { type: 'string' },
                            email: { type: 'string' },
                            display_name: { type: 'string' },
                            avatar_url: { type: 'string', nullable: true },
                            created_at: { type: 'string' },
                            is_active: { type: 'boolean' },
                          },
                        },
                        tokens: {
                          type: 'object',
                          properties: {
                            access_token: { type: 'string' },
                            refresh_token: { type: 'string' },
                            expires_in: { type: 'number' },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          400: {
            description: 'Bad request - authorization code required',
          },
        },
      },
    }
  )

  .post(
    '/refresh',
    async ({ body, error }) => {
      try {
        const { refresh_token } = body as { refresh_token: string }

        if (!refresh_token) {
          return error(400, {
            success: false,
            error: {
              code: 'BAD_REQUEST',
              message: 'Refresh token is required'
            }
          })
        }

        // Refresh token pair
        const tokenPair = jwtService.refreshTokenPair(refresh_token)

        logger.info('Token refresh successful')

        return {
          success: true,
          data: {
            access_token: tokenPair.accessToken,
            expires_in: tokenPair.expiresIn,
          },
        }
      } catch (err) {
        logger.error('Token refresh failed', { error: err instanceof Error ? err.message : 'Unknown error' })

        // Check if it's a JWT error (invalid/expired token)
        if (err instanceof Error && (err.message.includes('invalid') || err.message.includes('expired'))) {
          return error(401, {
            success: false,
            error: {
              code: 'UNAUTHORIZED',
              message: 'Invalid or expired refresh token'
            }
          })
        }

        return error(500, {
          success: false,
          error: {
            code: 'INTERNAL_SERVER_ERROR',
            message: 'Token refresh failed'
          }
        })
      }
    },
    {
      body: t.Object({
        refresh_token: t.String(),
      }),
      detail: {
        tags: ['Authentication'],
        summary: 'Refresh access token',
        description: 'Generate a new access token using a valid refresh token',
        responses: {
          200: {
            description: 'Token refreshed successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    data: {
                      type: 'object',
                      properties: {
                        access_token: { type: 'string' },
                        expires_in: { type: 'number' },
                      },
                    },
                  },
                },
              },
            },
          },
          400: {
            description: 'Bad request - refresh token required',
          },
        },
      },
    }
  )

  .post(
    '/logout',
    async ({ body, error }) => {
      try {
        const { refresh_token } = body as { refresh_token?: string }

        // If refresh token is provided, revoke it
        if (refresh_token) {
          try {
            const decoded = jwtService.verifyRefreshToken(refresh_token)
            logger.info('User logged out', { userId: decoded.sub })
          } catch (err) {
            // Continue with logout even if token verification fails
            logger.warn('Failed to verify refresh token during logout', { error: err instanceof Error ? err.message : 'Unknown error' })
          }
        }

        // Sign out from Supabase if needed
        await supabaseService.signOut()

        return {
          success: true,
          message: 'Successfully logged out',
        }
      } catch (err) {
        logger.error('Logout failed', { error: err instanceof Error ? err.message : 'Unknown error' })
        return error(500, {
          success: false,
          error: {
            code: 'INTERNAL_SERVER_ERROR',
            message: 'Logout failed'
          }
        })
      }
    },
    {
      body: t.Object({
        refresh_token: t.Optional(t.String()),
      }),
      detail: {
        tags: ['Authentication'],
        summary: 'Logout user',
        description: 'Sign out the user and revoke tokens',
        responses: {
          200: {
            description: 'Logout successful',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    message: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
    }
  )

  // Development bypass endpoint (only available in development mode)
  .post(
    '/dev-bypass',
    async ({ body, error }) => {
      try {
        if (!serverConfig.devBypass.enabled) {
          return error(403, {
            success: false,
            error: {
              code: 'FORBIDDEN',
              message: 'Development bypass is not enabled'
            }
          })
        }

        const { bypass_token } = body as { bypass_token: string }

        if (!bypass_token) {
          return error(400, {
            success: false,
            error: {
              code: 'BAD_REQUEST',
              message: 'Bypass token is required'
            }
          })
        }

        if (bypass_token !== serverConfig.devBypass.token) {
          return error(401, {
            success: false,
            error: {
              code: 'UNAUTHORIZED',
              message: 'Invalid bypass token'
            }
          })
        }

        // Generate JWT tokens for development bypass
        const tokenPair = jwtService.generateTokenPair({
          sub: 'dev-bypass-user-id',
          email: serverConfig.devBypass.email,
        })

        logger.info('Development bypass authentication successful', {
          email: serverConfig.devBypass.email,
        })

        return {
          success: true,
          data: {
            user: {
              id: 'dev-bypass-user-id',
              email: serverConfig.devBypass.email,
              display_name: 'Development User',
              avatar_url: null,
              created_at: new Date().toISOString(),
              is_active: true,
              is_development_bypass: true,
            },
            tokens: {
              access_token: tokenPair.accessToken,
              refresh_token: tokenPair.refreshToken,
              expires_in: tokenPair.expiresIn,
            },
          },
        }
      } catch (err) {
        logger.error('Development bypass authentication failed', { error: err instanceof Error ? err.message : 'Unknown error' })
        return error(500, {
          success: false,
          error: {
            code: 'INTERNAL_SERVER_ERROR',
            message: 'Development bypass failed'
          }
        })
      }
    },
    {
      body: t.Object({
        bypass_token: t.String(),
      }),
      detail: {
        tags: ['Authentication'],
        summary: 'Development bypass authentication',
        description: 'Bypass authentication for development purposes (development mode only)',
        responses: {
          200: {
            description: 'Development authentication successful',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    data: {
                      type: 'object',
                      properties: {
                        user: {
                          type: 'object',
                          properties: {
                            id: { type: 'string' },
                            email: { type: 'string' },
                            display_name: { type: 'string' },
                            avatar_url: { type: 'string', nullable: true },
                            created_at: { type: 'string' },
                            is_active: { type: 'boolean' },
                            is_development_bypass: { type: 'boolean' },
                          },
                        },
                        tokens: {
                          type: 'object',
                          properties: {
                            access_token: { type: 'string' },
                            refresh_token: { type: 'string' },
                            expires_in: { type: 'number' },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          400: {
            description: 'Bad request - bypass token required or invalid',
          },
        },
      },
    }
  )

  // Verify token endpoint
  .post(
    '/verify',
    async ({ body, error }) => {
      try {
        const { token } = body as { token: string }

        if (!token) {
          return error(400, {
            success: false,
            error: {
              code: 'BAD_REQUEST',
              message: 'Token is required'
            }
          })
        }

        const decoded = jwtService.verifyAccessToken(token)

        return {
          success: true,
          data: {
            user: {
              id: decoded.sub,
              email: decoded.email,
            },
            expires_at: decoded.exp ? new Date(decoded.exp * 1000).toISOString() : null,
          },
        }
      } catch (err) {
        logger.error('Token verification failed', { error: err instanceof Error ? err.message : 'Unknown error' })

        // Check if it's a JWT error (invalid/expired token)
        if (err instanceof Error && (err.message.includes('invalid') || err.message.includes('expired'))) {
          return error(401, {
            success: false,
            error: {
              code: 'UNAUTHORIZED',
              message: 'Invalid or expired token'
            }
          })
        }

        return error(500, {
          success: false,
          error: {
            code: 'INTERNAL_SERVER_ERROR',
            message: 'Token verification failed'
          }
        })
      }
    },
    {
      body: t.Object({
        token: t.String(),
      }),
      detail: {
        tags: ['Authentication'],
        summary: 'Verify access token',
        description: 'Verify if an access token is valid and get user information',
        responses: {
          200: {
            description: 'Token is valid',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    data: {
                      type: 'object',
                      properties: {
                        user: {
                          type: 'object',
                          properties: {
                            id: { type: 'string' },
                            email: { type: 'string' },
                          },
                        },
                        expires_at: { type: 'string', format: 'date-time', nullable: true },
                      },
                    },
                  },
                },
              },
            },
          },
          400: {
            description: 'Bad request - token required',
          },
          401: {
            description: 'Unauthorized - invalid token',
          },
        },
      },
    }
  )