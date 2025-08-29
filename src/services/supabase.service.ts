import { createClient } from '@supabase/supabase-js'
import type { User } from '@supabase/supabase-js'
import { supabaseConfig, createSupabaseClient, createSupabaseServiceClient } from '../config/database.config'
import { logger } from '../utils/logger'

export interface UserProfile {
  id: string
  email: string
  display_name?: string
  avatar_url?: string
  created_at: string
  updated_at: string
  is_active: boolean
  profile?: {
    first_name?: string
    last_name?: string
    phone?: string
    location?: string
    bio?: string
  }
}

export class SupabaseService {
  private client = createSupabaseClient()
  private serviceClient = createSupabaseServiceClient()

  /**
   * Sign up a new user with email and password
   */
  async signUp(email: string, password: string, displayName?: string) {
    try {
      const { data, error } = await this.client.auth.signUp({
        email,
        password,
        options: {
          data: {
            display_name: displayName,
          },
        },
      })

      if (error) {
        logger.error('Supabase sign up error:', { error: error.message, email })
        throw new Error(error.message)
      }

      logger.info('User signed up successfully', { email, userId: data.user?.id })

      return {
        user: data.user,
        session: data.session,
      }
    } catch (error) {
      logger.error('Sign up failed:', { error: error instanceof Error ? error.message : 'Unknown error', email })
      throw error
    }
  }

  /**
   * Sign in a user with email and password
   */
  async signIn(email: string, password: string) {
    try {
      const { data, error } = await this.client.auth.signInWithPassword({
        email,
        password,
      })

      if (error) {
        logger.error('Supabase sign in error:', { error: error.message, email })
        throw new Error(error.message)
      }

      logger.info('User signed in successfully', { email, userId: data.user?.id })

      return {
        user: data.user,
        session: data.session,
      }
    } catch (error) {
      logger.error('Sign in failed:', { error: error instanceof Error ? error.message : 'Unknown error', email })
      throw error
    }
  }

  /**
   * Sign in with Google OAuth
   */
  async signInWithGoogle(redirectUrl: string) {
    try {
      const { data, error } = await this.client.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
        },
      })

      if (error) {
        logger.error('Supabase Google OAuth error:', { error: error.message })
        throw new Error(error.message)
      }

      return data
    } catch (error) {
      logger.error('Google OAuth failed:', { error: error instanceof Error ? error.message : 'Unknown error' })
      throw error
    }
  }

  /**
   * Handle OAuth callback
   */
  async handleOAuthCallback(code: string) {
    try {
      const { data, error } = await this.client.auth.exchangeCodeForSession(code)

      if (error) {
        logger.error('Supabase OAuth callback error:', { error: error.message })
        throw new Error(error.message)
      }

      logger.info('OAuth callback handled successfully', { userId: data.user?.id })

      return {
        user: data.user,
        session: data.session,
      }
    } catch (error) {
      logger.error('OAuth callback failed:', { error: error instanceof Error ? error.message : 'Unknown error' })
      throw error
    }
  }

  /**
   * Refresh user session
   */
  async refreshSession(refreshToken: string) {
    try {
      const { data, error } = await this.client.auth.refreshSession({
        refresh_token: refreshToken,
      })

      if (error) {
        logger.error('Supabase refresh session error:', { error: error.message })
        throw new Error(error.message)
      }

      logger.info('Session refreshed successfully', { userId: data.user?.id })

      return {
        user: data.user,
        session: data.session,
      }
    } catch (error) {
      logger.error('Session refresh failed:', { error: error instanceof Error ? error.message : 'Unknown error' })
      throw error
    }
  }

  /**
   * Sign out user
   */
  async signOut() {
    try {
      const { error } = await this.client.auth.signOut()

      if (error) {
        logger.error('Supabase sign out error:', { error: error.message })
        throw new Error(error.message)
      }

      logger.info('User signed out successfully')
    } catch (error) {
      logger.error('Sign out failed:', { error: error instanceof Error ? error.message : 'Unknown error' })
      throw error
    }
  }

  /**
   * Get current user
   */
  async getCurrentUser() {
    try {
      const { data: { user }, error } = await this.client.auth.getUser()

      if (error) {
        logger.error('Supabase get user error:', { error: error.message })
        throw new Error(error.message)
      }

      return user
    } catch (error) {
      logger.error('Get current user failed:', { error: error instanceof Error ? error.message : 'Unknown error' })
      throw error
    }
  }

  /**
   * Get user profile from database
   */
  async getUserProfile(userId: string): Promise<UserProfile | null> {
    try {
      const { data, error } = await this.serviceClient
        .from('users')
        .select(`
          *,
          profiles (
            first_name,
            last_name,
            phone,
            location,
            bio
          )
        `)
        .eq('id', userId)
        .single()

      if (error) {
        logger.warn('Users table may not exist, returning null:', { error: error.message, userId })
        return null
      }

      return data
    } catch (error) {
      logger.warn('Get user profile failed, returning null:', { error: error instanceof Error ? error.message : 'Unknown error', userId })
      return null
    }
  }

  /**
   * Create or update user profile
   */
  async upsertUserProfile(user: User, profileData?: Partial<UserProfile['profile']>) {
    try {
      const userProfile: Partial<UserProfile> = {
        id: user.id,
        email: user.email || '',
        display_name: user.user_metadata?.display_name || user.email?.split('@')[0],
        avatar_url: user.user_metadata?.avatar_url,
        created_at: user.created_at,
        updated_at: new Date().toISOString(),
        is_active: true,
      }

      // Try to upsert user - if table doesn't exist, continue gracefully
      try {
        const { error: userError } = await this.serviceClient
          .from('users')
          .upsert(userProfile)
          .select()
          .single()

        if (userError) {
          logger.warn('Users table may not exist, skipping user profile upsert:', { error: userError.message, userId: user.id })
        } else {
          logger.info('User profile upserted successfully', { userId: user.id })
        }
      } catch (dbError) {
        logger.warn('Database operation failed, continuing with auth-only profile:', { error: dbError instanceof Error ? dbError.message : 'Unknown error', userId: user.id })
      }

      // Try to upsert profile if data provided - if table doesn't exist, continue gracefully
      if (profileData && Object.keys(profileData).length > 0) {
        try {
          const profileWithUserId = {
            ...profileData,
            user_id: user.id,
            updated_at: new Date().toISOString(),
          }

          const { error: profileError } = await this.serviceClient
            .from('profiles')
            .upsert(profileWithUserId)

          if (profileError) {
            logger.warn('Profiles table may not exist, skipping profile upsert:', { error: profileError.message, userId: user.id })
          }
        } catch (dbError) {
          logger.warn('Profile database operation failed, continuing:', { error: dbError instanceof Error ? dbError.message : 'Unknown error', userId: user.id })
        }
      }

      // Return user profile from Supabase Auth (always available)
      return userProfile as UserProfile
    } catch (error) {
      logger.error('Upsert user profile failed:', { error: error instanceof Error ? error.message : 'Unknown error', userId: user.id })
      // Return basic profile from auth data as fallback
      return {
        id: user.id,
        email: user.email || '',
        display_name: user.user_metadata?.display_name || user.email?.split('@')[0],
        avatar_url: user.user_metadata?.avatar_url,
        created_at: user.created_at,
        updated_at: new Date().toISOString(),
        is_active: true,
      }
    }
  }

  /**
   * Verify JWT token
   */
  async verifyJwtToken(token: string) {
    try {
      const { data, error } = await this.client.auth.getUser(token)

      if (error) {
        logger.error('Supabase verify JWT error:', { error: error.message })
        throw new Error(error.message)
      }

      return data.user
    } catch (error) {
      logger.error('JWT verification failed:', { error: error instanceof Error ? error.message : 'Unknown error' })
      throw error
    }
  }
}

export const supabaseService = new SupabaseService()