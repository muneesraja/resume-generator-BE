# AI Resume Builder MVP V1 - Supabase Integration Strategy

## Overview

This document outlines the comprehensive integration strategy for Supabase within the AI Resume Builder MVP V1. Supabase serves as our primary backend-as-a-service solution, providing authentication, database, storage, and real-time capabilities. This strategy covers authentication implementation, database management, storage integration, and security considerations.

## Integration Architecture

```mermaid
graph TB
    subgraph "Client Application"
        UI[Web Application]
        AUTH_CLIENT[Supabase Auth Client]
        DB_CLIENT[Supabase DB Client]
        STORAGE_CLIENT[Supabase Storage Client]
    end
    
    subgraph "Backend Services"
        API[API Server]
        WS[WebSocket Server]
        QUEUE[Job Queue Service]
        PUPPETEER[Puppeteer Microservice]
    end
    
    subgraph "Supabase Services"
        SUPABASE_AUTH[Supabase Auth]
        SUPABASE_DB[Supabase Database]
        SUPABASE_STORAGE[Supabase Storage]
        SUPABASE_REALTIME[Supabase Realtime]
    end
    
    UI --> AUTH_CLIENT
    UI --> DB_CLIENT
    UI --> STORAGE_CLIENT
    AUTH_CLIENT --> SUPABASE_AUTH
    DB_CLIENT --> SUPABASE_DB
    STORAGE_CLIENT --> SUPABASE_STORAGE
    API --> SUPABASE_AUTH
    API --> SUPABASE_DB
    API --> SUPABASE_STORAGE
    WS --> SUPABASE_REALTIME
    QUEUE --> SUPABASE_DB
    PUPPETEER --> SUPABASE_STORAGE
```

## 1. Authentication Integration

### Google OAuth Implementation

#### Configuration Setup

```typescript
// supabase.config.ts
export const supabaseConfig = {
  url: process.env.SUPABASE_URL!,
  key: process.env.SUPABASE_ANON_KEY!,
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
  },
}
```

#### Client-Side Authentication

```typescript
// services/auth.service.ts
import { createClient } from '@supabase/supabase-js'

export class AuthService {
  private supabase = createClient(supabaseConfig.url, supabaseConfig.key)

  async signInWithGoogle() {
    const { data, error } = await this.supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        },
      },
    })

    if (error) throw error
    return data
  }

  async handleAuthCallback() {
    const { data, error } = await this.supabase.auth.getSession()
    
    if (error) throw error
    return data.session
  }

  async getCurrentUser() {
    const { data, error } = await this.supabase.auth.getUser()
    
    if (error) throw error
    return data.user
  }

  async signOut() {
    const { error } = await this.supabase.auth.signOut()
    
    if (error) throw error
    return true
  }

  onAuthStateChange(callback: (event: string, session: any) => void) {
    return this.supabase.auth.onAuthStateChange(callback)
  }
}
```

#### Server-Side Authentication

```typescript
// middleware/auth.middleware.ts
import { createClient } from '@supabase/supabase-js'
import { verify } from 'jsonwebtoken'

export class AuthMiddleware {
  private supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  async authenticate(req: any, res: any, next: any) {
    try {
      const authHeader = req.headers.authorization
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Missing or invalid authorization header',
          },
        })
      }

      const token = authHeader.substring(7)
      
      // Verify JWT token
      const decoded = verify(token, process.env.SUPABASE_JWT_SECRET!)
      
      // Get user from Supabase
      const { data: user, error } = await this.supabase.auth.admin.getUserById(decoded.sub)
      
      if (error || !user) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Invalid or expired token',
          },
        })
      }

      // Attach user to request
      req.user = user.user
      next()
    } catch (error) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication failed',
          details: error.message,
        },
      })
    }
  }

  async authorize(req: any, res: any, next: any, requiredRole?: string) {
    try {
      // First authenticate
      await this.authenticate(req, res, async () => {
        const user = req.user
        
        // Check if user is active
        if (!user.user_metadata?.is_active) {
          return res.status(403).json({
            success: false,
            error: {
              code: 'FORBIDDEN',
              message: 'User account is not active',
            },
          })
        }

        // Role-based authorization (if needed)
        if (requiredRole) {
          const userRole = user.user_metadata?.role
          if (userRole !== requiredRole) {
            return res.status(403).json({
              success: false,
              error: {
                code: 'FORBIDDEN',
                message: 'Insufficient permissions',
              },
            })
          }
        }

        next()
      })
    } catch (error) {
      return res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Authorization failed',
          details: error.message,
        },
      })
    }
  }
}
```

### Session Management

```typescript
// services/session.service.ts
import { createClient } from '@supabase/supabase-js'

export class SessionService {
  private supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  async createSession(userId: string, metadata: any = {}) {
    const { data, error } = await this.supabase.auth.admin.createUser({
      email: metadata.email,
      password: metadata.password,
      email_confirm: true,
      user_metadata: {
        ...metadata,
        created_at: new Date().toISOString(),
      },
    })

    if (error) throw error
    return data.user
  }

  async updateSession(userId: string, updates: any) {
    const { data, error } = await this.supabase.auth.admin.updateUserById(
      userId,
      updates
    )

    if (error) throw error
    return data.user
  }

  async terminateSession(userId: string) {
    const { error } = await this.supabase.auth.admin.deleteUser(userId)
    
    if (error) throw error
    return true
  }

  async getUserSessions(userId: string) {
    const { data, error } = await this.supabase
      .from('user_sessions')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })

    if (error) throw error
    return data
  }

  async cleanupExpiredSessions() {
    const { error } = await this.supabase
      .from('user_sessions')
      .update({ is_active: false })
      .lt('expires_at', new Date().toISOString())
      .eq('is_active', true)

    if (error) throw error
    return true
  }
}
```

## 2. Database Integration

### Database Client Setup

```typescript
// services/database.service.ts
import { createClient } from '@supabase/supabase-js'

export class DatabaseService {
  private supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  // Generic CRUD operations
  async create(table: string, data: any) {
    const { data: result, error } = await this.supabase
      .from(table)
      .insert(data)
      .select()
      .single()

    if (error) throw error
    return result
  }

  async find(table: string, query: any = {}) {
    let builder = this.supabase.from(table).select('*')

    // Apply filters
    if (query.filters) {
      Object.entries(query.filters).forEach(([key, value]) => {
        builder = builder.eq(key, value)
      })
    }

    // Apply ordering
    if (query.orderBy) {
      builder = builder.order(query.orderBy, {
        ascending: query.orderDirection !== 'desc',
      })
    }

    // Apply pagination
    if (query.limit) {
      builder = builder.limit(query.limit)
    }

    if (query.offset) {
      builder = builder.range(query.offset, query.offset + query.limit - 1)
    }

    const { data, error } = await builder

    if (error) throw error
    return data
  }

  async findById(table: string, id: string) {
    const { data, error } = await this.supabase
      .from(table)
      .select('*')
      .eq('id', id)
      .single()

    if (error) throw error
    return data
  }

  async update(table: string, id: string, data: any) {
    const { data: result, error } = await this.supabase
      .from(table)
      .update(data)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return result
  }

  async delete(table: string, id: string) {
    const { error } = await this.supabase
      .from(table)
      .delete()
      .eq('id', id)

    if (error) throw error
    return true
  }

  // Resume-specific operations
  async getUserResumes(userId: string, options: any = {}) {
    let query = this.supabase
      .from('resumes')
      .select(`
        *,
        template:templates(name, category, preview_url),
        generated_files(count)
      `)
      .eq('user_id', userId)
      .eq('is_active', true)

    if (options.limit) {
      query = query.limit(options.limit)
    }

    if (options.offset) {
      query = query.range(options.offset, options.offset + options.limit - 1)
    }

    if (options.orderBy) {
      query = query.order(options.orderBy, {
        ascending: options.orderDirection !== 'desc',
      })
    }

    const { data, error } = await query

    if (error) throw error
    return data
  }

  async createResumeVersion(resumeId: string, content: any, changeDescription?: string) {
    const { data: version, error } = await this.supabase.rpc(
      'create_resume_version',
      {
        p_resume_id: resumeId,
        p_content: content,
        p_change_description: changeDescription,
      }
    )

    if (error) throw error
    return version
  }

  // Template-specific operations
  async getTemplates(options: any = {}) {
    let query = this.supabase
      .from('templates')
      .select(`
        *,
        template_assets(asset_name, asset_type, asset_url),
        template_styles(style_name, style_type, style_properties)
      `)
      .eq('is_active', true)

    if (options.category) {
      query = query.eq('category', options.category)
    }

    if (options.isPremium !== undefined) {
      query = query.eq('is_premium', options.isPremium)
    }

    const { data, error } = await query

    if (error) throw error
    return data
  }
}
```

### Real-time Subscriptions

```typescript
// services/realtime.service.ts
import { createClient } from '@supabase/supabase-js'

export class RealtimeService {
  private supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_ANON_KEY!
  )

  subscribeToTable(table: string, callback: (payload: any) => void) {
    return this.supabase
      .channel(`${table}-changes`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: table,
        },
        callback
      )
      .subscribe()
  }

  subscribeToUserResumes(userId: string, callback: (payload: any) => void) {
    return this.supabase
      .channel(`user-${userId}-resumes`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'resumes',
          filter: `user_id=eq.${userId}`,
        },
        callback
      )
      .subscribe()
  }

  subscribeToJobStatus(jobId: string, callback: (payload: any) => void) {
    return this.supabase
      .channel(`job-${jobId}-status`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'jobs',
          filter: `id=eq.${jobId}`,
        },
        callback
      )
      .subscribe()
  }

  unsubscribe(channelName: string) {
    return this.supabase.removeChannel(channelName)
  }
}
```

## 3. Storage Integration

### Storage Client Setup

```typescript
// services/storage.service.ts
import { createClient } from '@supabase/supabase-js'

export class Storage