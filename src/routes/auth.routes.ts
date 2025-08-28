import { Elysia, t } from 'elysia'
import { supabaseService } from '../services/supabase.service'
import { jwtService } from '../services/jwt.service'
import { serverConfig } from '../config/server.config'
import { logger } from '../utils/logger'

export const authRoutes = new Elysia()
  .post(
    '/google',
    async ({ body }) => {
      try {
        const { redirect_url } = body as { redirect_url: string }

        if (!redirect_url) {
          throw new Error('Redirect URL is required')
        }

        const result = await supabaseService.signInWithGoogle(redirect_url)

        return {
          success: true,
          data: {
            oauth_url: result.url,
            provider: 'google',
          },
        }
      } catch (error) {
        logger.error('Google OAuth initiation failed', { error: error instanceof Error ? error.message : 'Unknown error' })
        throw error
      }
    },
    {
      body: t.Object({
        redirect_url: t.String(),
      }),
    }
  )

  .post(
    '/callback',
    async ({ body }) => {
      try {
        const { code, state } = body as { code: string; state?: string }

        if (!code) {
          throw new Error('Authorization code is required')
        }

        // Handle OAuth callback
        const { user, session } = await supabaseService.handleOAuthCallback(code)

        if (!user || !user.email) {
          throw new Error('Failed to get user information from OAuth callback')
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
      } catch (error) {
        logger.error('OAuth callback handling failed', { error: error instanceof Error ? error.message : 'Unknown error' })
        throw error
      }
    },
    {
      body: t.Object({
        code: t.String(),
        state: t.Optional(t.String()),
      }),
    }
  )

  .post(
    '/refresh',
    async ({ body }) => {
      try {
        const { refresh_token } = body as { refresh_token: string }

        if (!refresh_token) {
          throw new Error('Refresh token is required')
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
      } catch (error) {
        logger.error('Token refresh failed', { error: error instanceof Error ? error.message : 'Unknown error' })
        throw error
      }
    },
    {
      body: t.Object({
        refresh_token: t.String(),
      }),
    }
  )

  .post(
    '/logout',
    async ({ body }) => {
      try {
        const { refresh_token } = body as { refresh_token?: string }

        // If refresh token is provided, revoke it
        if (refresh_token) {
          try {
            const decoded = jwtService.verifyRefreshToken(refresh_token)
            logger.info('User logged out', { userId: decoded.sub })
          } catch (error) {
            // Continue with logout even if token verification fails
            logger.warn('Failed to verify refresh token during logout', { error: error instanceof Error ? error.message : 'Unknown error' })
          }
        }

        // Sign out from Supabase if needed
        await supabaseService.signOut()

        return {
          success: true,
          message: 'Successfully logged out',
        }
      } catch (error) {
        logger.error('Logout failed', { error: error instanceof Error ? error.message : 'Unknown error' })
        throw error
      }
    },
    {
      body: t.Object({
        refresh_token: t.Optional(t.String()),
      }),
    }
  )

  // Development bypass endpoint (only available in development mode)
  .post(
    '/dev-bypass',
    async ({ body }) => {
      try {
        if (!serverConfig.devBypass.enabled) {
          throw new Error('Development bypass is not enabled')
        }

        const { bypass_token } = body as { bypass_token: string }

        if (!bypass_token) {
          throw new Error('Bypass token is required')
        }

        if (bypass_token !== serverConfig.devBypass.token) {
          throw new Error('Invalid bypass token')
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
      } catch (error) {
        logger.error('Development bypass authentication failed', { error: error instanceof Error ? error.message : 'Unknown error' })
        throw error
      }
    },
    {
      body: t.Object({
        bypass_token: t.String(),
      }),
    }
  )

  // Verify token endpoint
  .post(
    '/verify',
    async ({ body }) => {
      try {
        const { token } = body as { token: string }

        if (!token) {
          throw new Error('Token is required')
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
      } catch (error) {
        logger.error('Token verification failed', { error: error instanceof Error ? error.message : 'Unknown error' })
        throw error
      }
    },
    {
      body: t.Object({
        token: t.String(),
      }),
    }
  )