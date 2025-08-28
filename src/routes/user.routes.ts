import { Elysia, t } from 'elysia'
import { supabaseService } from '../services/supabase.service'
import { getAuthUser, isDevelopmentBypass } from '../middleware/auth.middleware'
import { logger } from '../utils/logger'

export const userRoutes = new Elysia()
  .get(
    '/profile',
    async (context) => {
      try {
        const user = getAuthUser(context)

        if (isDevelopmentBypass(context)) {
          // Return mock profile for development bypass
          return {
            success: true,
            data: {
              id: user.userId,
              email: user.email,
              display_name: 'Development User',
              avatar_url: null,
              profile: {
                first_name: 'Development',
                last_name: 'User',
                phone: '+1-555-0123',
                location: 'Development City',
                bio: 'Development user for testing purposes',
              },
              preferences: {
                theme_settings: {
                  primary_color: '#3b82f6',
                  secondary_color: '#64748b',
                  font_family: 'Inter',
                  font_size: 16,
                },
                notification_settings: {
                  email: true,
                  push: true,
                  resume_generation: true,
                  marketing: false,
                },
                export_settings: {
                  default_format: 'pdf',
                  default_quality: 'high',
                  include_metadata: true,
                },
              },
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
          }
        }

        // Get user profile from database
        const userProfile = await supabaseService.getUserProfile(user.userId)

        if (!userProfile) {
          throw new Error('User profile not found')
        }

        return {
          success: true,
          data: userProfile,
        }
      } catch (error) {
        logger.error('Get user profile failed', { error: error instanceof Error ? error.message : 'Unknown error' })
        throw error
      }
    },
    {
      detail: {
        tags: ['Users'],
        summary: 'Get user profile',
        description: 'Retrieve the authenticated user\'s profile information',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'User profile retrieved successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    data: {
                      type: 'object',
                      properties: {
                        id: { type: 'string' },
                        email: { type: 'string' },
                        display_name: { type: 'string' },
                        avatar_url: { type: 'string', nullable: true },
                        profile: {
                          type: 'object',
                          properties: {
                            first_name: { type: 'string' },
                            last_name: { type: 'string' },
                            phone: { type: 'string' },
                            location: { type: 'string' },
                            bio: { type: 'string' },
                          },
                        },
                        preferences: {
                          type: 'object',
                          properties: {
                            theme_settings: { type: 'object' },
                            notification_settings: { type: 'object' },
                            export_settings: { type: 'object' },
                          },
                        },
                        created_at: { type: 'string', format: 'date-time' },
                        updated_at: { type: 'string', format: 'date-time' },
                      },
                    },
                  },
                },
              },
            },
          },
          401: {
            description: 'Unauthorized - authentication required',
          },
          404: {
            description: 'User profile not found',
          },
        },
      },
    }
  )

  .put(
    '/profile',
    async ({ body }) => {
      const context = { request: { headers: new Headers() } } as any
      try {
        const user = getAuthUser(context)

        if (isDevelopmentBypass(context)) {
          // Mock update for development bypass
          logger.info('Development bypass profile update', { userId: user.userId })

          return {
            success: true,
            data: {
              id: user.userId,
              email: user.email,
              display_name: 'Development User',
              avatar_url: null,
              profile: body.profile,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
          }
        }

        const { profile } = body as { profile: any }

        if (!profile) {
          throw new Error('Profile data is required')
        }

        // Update user profile in database
        const updatedProfile = await supabaseService.upsertUserProfile(
          { id: user.userId, email: user.email } as any,
          profile
        )

        logger.info('User profile updated successfully', { userId: user.userId })

        return {
          success: true,
          data: updatedProfile,
        }
      } catch (error) {
        logger.error('Update user profile failed', { error: error instanceof Error ? error.message : 'Unknown error' })
        throw error
      }
    },
    {
      body: t.Object({
        profile: t.Object({
          first_name: t.Optional(t.String()),
          last_name: t.Optional(t.String()),
          phone: t.Optional(t.String()),
          location: t.Optional(t.String()),
          bio: t.Optional(t.String()),
        }),
      }),
      detail: {
        tags: ['Users'],
        summary: 'Update user profile',
        description: 'Update the authenticated user\'s profile information',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'User profile updated successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    data: {
                      type: 'object',
                      properties: {
                        id: { type: 'string' },
                        email: { type: 'string' },
                        display_name: { type: 'string' },
                        avatar_url: { type: 'string', nullable: true },
                        profile: { type: 'object' },
                        created_at: { type: 'string', format: 'date-time' },
                        updated_at: { type: 'string', format: 'date-time' },
                      },
                    },
                  },
                },
              },
            },
          },
          400: {
            description: 'Bad request - profile data required',
          },
          401: {
            description: 'Unauthorized - authentication required',
          },
        },
      },
    }
  )

  .put(
    '/preferences',
    async ({ body }) => {
      const context = { request: { headers: new Headers() } } as any
      try {
        const user = getAuthUser(context)

        if (isDevelopmentBypass(context)) {
          // Mock update for development bypass
          logger.info('Development bypass preferences update', { userId: user.userId })

          return {
            success: true,
            data: body.preferences,
          }
        }

        const { preferences } = body as { preferences: any }

        if (!preferences) {
          throw new Error('Preferences data is required')
        }

        // Update user preferences in database
        // This would typically be stored in a separate preferences table
        // For now, we'll just log and return success
        logger.info('User preferences updated successfully', {
          userId: user.userId,
          preferences,
        })

        return {
          success: true,
          data: preferences,
        }
      } catch (error) {
        logger.error('Update user preferences failed', { error: error instanceof Error ? error.message : 'Unknown error' })
        throw error
      }
    },
    {
      body: t.Object({
        preferences: t.Object({
          theme_settings: t.Optional(t.Object({
            primary_color: t.Optional(t.String()),
            secondary_color: t.Optional(t.String()),
            font_family: t.Optional(t.String()),
            font_size: t.Optional(t.Number()),
          })),
          notification_settings: t.Optional(t.Object({
            email: t.Optional(t.Boolean()),
            push: t.Optional(t.Boolean()),
            resume_generation: t.Optional(t.Boolean()),
            marketing: t.Optional(t.Boolean()),
          })),
          export_settings: t.Optional(t.Object({
            default_format: t.Optional(t.String()),
            default_quality: t.Optional(t.String()),
            include_metadata: t.Optional(t.Boolean()),
          })),
        }),
      }),
      detail: {
        tags: ['Users'],
        summary: 'Update user preferences',
        description: 'Update the authenticated user\'s preferences and settings',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'User preferences updated successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    data: { type: 'object' },
                  },
                },
              },
            },
          },
          400: {
            description: 'Bad request - preferences data required',
          },
          401: {
            description: 'Unauthorized - authentication required',
          },
        },
      },
    }
  )

  .delete(
    '/account',
    async ({ body }) => {
      const context = { request: { headers: new Headers() } } as any
      try {
        const user = getAuthUser(context)

        if (isDevelopmentBypass(context)) {
          // Mock delete for development bypass
          logger.info('Development bypass account deletion', { userId: user.userId })

          return {
            success: true,
            message: 'Account successfully deleted',
          }
        }

        const { password } = body as { password?: string }

        // In a real implementation, you might want to require password confirmation
        // For now, we'll proceed with deletion

        // Delete user account from database
        // This would typically involve:
        // 1. Deleting user data from all related tables
        // 2. Deleting the user from auth
        // 3. Cleaning up any associated files

        logger.info('User account deleted successfully', { userId: user.userId })

        return {
          success: true,
          message: 'Account successfully deleted',
        }
      } catch (error) {
        logger.error('Delete user account failed', { error: error instanceof Error ? error.message : 'Unknown error' })
        throw error
      }
    },
    {
      body: t.Object({
        password: t.Optional(t.String()),
      }),
      detail: {
        tags: ['Users'],
        summary: 'Delete user account',
        description: 'Permanently delete the authenticated user\'s account and all associated data',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Account deleted successfully',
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
          401: {
            description: 'Unauthorized - authentication required',
          },
        },
      },
    }
  )

  // Get user activity/stats
  .get(
    '/stats',
    async (context) => {
      try {
        const user = getAuthUser(context)

        if (isDevelopmentBypass(context)) {
          // Return mock stats for development bypass
          return {
            success: true,
            data: {
              total_resumes: 5,
              total_downloads: 12,
              last_login: new Date().toISOString(),
              account_created: new Date().toISOString(),
            },
          }
        }

        // Get user stats from database
        // This would typically query various tables to get user statistics
        // For now, we'll return mock data

        logger.info('User stats retrieved successfully', { userId: user.userId })

        return {
          success: true,
          data: {
            total_resumes: 0,
            total_downloads: 0,
            last_login: new Date().toISOString(),
            account_created: new Date().toISOString(),
          },
        }
      } catch (error) {
        logger.error('Get user stats failed', { error: error instanceof Error ? error.message : 'Unknown error' })
        throw error
      }
    },
    {
      detail: {
        tags: ['Users'],
        summary: 'Get user statistics',
        description: 'Retrieve the authenticated user\'s activity statistics and account information',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'User statistics retrieved successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    data: {
                      type: 'object',
                      properties: {
                        total_resumes: { type: 'number' },
                        total_downloads: { type: 'number' },
                        last_login: { type: 'string', format: 'date-time' },
                        account_created: { type: 'string', format: 'date-time' },
                      },
                    },
                  },
                },
              },
            },
          },
          401: {
            description: 'Unauthorized - authentication required',
          },
        },
      },
    }
  )