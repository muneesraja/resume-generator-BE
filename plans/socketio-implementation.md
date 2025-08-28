# AI Resume Builder MVP V1 - Socket.io Implementation for Real-time Status Updates

## Overview

This document outlines the comprehensive implementation plan for Socket.io in the AI Resume Builder MVP V1. Socket.io will enable real-time communication between the server and clients, providing instant updates for resume generation progress, notifications, and other interactive features.

## Architecture Overview

```mermaid
graph TB
    subgraph "Socket.io Server"
        IO[Socket.io Server]
        AM[Authentication Middleware]
        RM[Room Manager]
        EM[Event Manager]
        NM[Notification Manager]
        CM[Connection Manager]
        BM[Broadcast Manager]
    end
    
    subgraph "Client Applications"
        WC[Web Client]
        MC[Mobile Client]
        AC[Admin Client]
    end
    
    subgraph "External Services"
        BQ[BullMQ Queue]
        SS[Supabase Service]
        PS[Puppeteer Service]
        WS[WebSocket Service]
    end
    
    subgraph "Data Stores"
        RD[Redis - Adapter]
        SC[Supabase - User Data]
    end
    
    WC --> IO
    MC --> IO
    AC --> IO
    
    IO --> AM
    AM --> RM
    RM --> EM
    EM --> NM
    NM --> CM
    CM --> BM
    
    EM --> BQ
    EM --> SS
    EM --> PS
    
    IO --> RD
    AM --> SC
```

## Core Components

### 1. Socket.io Server Configuration

```typescript
// config/socket.config.ts
import { ServerOptions } from 'socket.io'
import { createAdapter } from '@socket.io/redis-adapter'
import { createClient } from 'redis'

export const socketConfig: ServerOptions = {
  cors: {
    origin: process.env.CORS_ORIGIN || ['http://localhost:3000', 'http://localhost:3001'],
    methods: ['GET', 'POST'],
    credentials: true,
  },
  transports: ['websocket', 'polling'],
  pingTimeout: 60000,
  pingInterval: 25000,
  maxHttpBufferSize: 1e6, // 1MB
  allowRequest: (req, callback) => {
    const origin = req.headers.origin
    const allowedOrigins = process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3000']
    
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true)
    } else {
      callback(new Error('Origin not allowed'), false)
    }
  },
}

// Redis adapter configuration for horizontal scaling
export const createRedisAdapter = async () => {
  const pubClient = createClient({
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD,
  })

  const subClient = pubClient.duplicate()

  await Promise.all([pubClient.connect(), subClient.connect()])

  return createAdapter(pubClient, subClient)
}
```

### 2. Socket.io Server Service

```typescript
// services/socketio.service.ts
import { Server, Socket } from 'socket.io'
import { Server as HTTPServer } from 'http'
import { DefaultEventsMap } from 'socket.io/dist/typed-events'
import { Logger } from '../utils/logger'
import { AuthService } from '../services/auth.service'
import { SocketAuthMiddleware } from '../middleware/socket-auth.middleware'
import { RoomManager } from './socket/room-manager.service'
import { EventManager } from './socket/event-manager.service'
import { NotificationManager } from './socket/notification-manager.service'
import { ConnectionManager } from './socket/connection-manager.service'
import { BroadcastManager } from './socket/broadcast-manager.service'
import { MetricsService } from '../services/metrics.service'

export interface AuthenticatedSocket extends Socket {
  user?: {
    id: string
    email: string
    role: string
    metadata?: any
  }
  isAuthenticated: boolean
}

export class SocketIOService {
  private io: Server<DefaultEventsMap, DefaultEventsMap, DefaultEventsMap, any>
  private logger: Logger
  private authService: AuthService
  private roomManager: RoomManager
  private eventManager: EventManager
  private notificationManager: NotificationManager
  private connectionManager: ConnectionManager
  private broadcastManager: BroadcastManager
  private metrics: MetricsService

  constructor(server: HTTPServer) {
    this.io = new Server(server, socketConfig)
    this.logger = new Logger('SocketIOService')
    this.authService = new AuthService()
    this.roomManager = new RoomManager(this.io)
    this.eventManager = new EventManager(this.io)
    this.notificationManager = new NotificationManager(this.io)
    this.connectionManager = new ConnectionManager(this.io)
    this.broadcastManager = new BroadcastManager(this.io)
    this.metrics = new MetricsService()
  }

  async initialize(): Promise<void> {
    try {
      // Setup Redis adapter for horizontal scaling
      if (process.env.NODE_ENV === 'production') {
        const redisAdapter = await createRedisAdapter()
        this.io.adapter(redisAdapter)
        this.logger.info('Redis adapter configured for Socket.io')
      }

      // Setup authentication middleware
      this.io.use(SocketAuthMiddleware.authenticate)

      // Setup connection handlers
      this.setupConnectionHandlers()

      // Setup event handlers
      this.setupEventHandlers()

      this.logger.info('Socket.io service initialized successfully')
    } catch (error) {
      this.logger.error('Failed to initialize Socket.io service', error)
      throw error
    }
  }

  private setupConnectionHandlers(): void {
    this.io.on('connection', (socket: AuthenticatedSocket) => {
      this.handleConnection(socket)
    })
  }

  private async handleConnection(socket: AuthenticatedSocket): Promise<void> {
    try {
      const userId = socket.user?.id
      const socketId = socket.id

      this.logger.info(`User connected: ${userId}`, { socketId })

      // Record connection metrics
      this.metrics.recordSocketConnection(userId)

      // Register connection
      await this.connectionManager.registerConnection(userId, socketId, socket)

      // Join user-specific room
      await this.roomManager.joinUserRoom(socket, userId)

      // Join role-based rooms
      if (socket.user?.role) {
        await this.roomManager.joinRoleRoom(socket, socket.user.role)
      }

      // Send welcome message
      socket.emit('connection:established', {
        success: true,
        message: 'Connected to server',
        socketId,
        timestamp: new Date().toISOString(),
      })

      // Setup disconnect handler
      socket.on('disconnect', (reason) => {
        this.handleDisconnection(socket, reason)
      })

      // Setup error handler
      socket.on('error', (error) => {
        this.handleSocketError(socket, error)
      })

      // Notify other users about connection
      await this.broadcastManager.broadcastToUserRooms(userId, {
        event: 'user:connected',
        data: {
          userId,
          timestamp: new Date().toISOString(),
        },
        excludeSocket: socketId,
      })

    } catch (error) {
      this.logger.error('Error handling connection', error)
      socket.emit('connection:error', {
        success: false,
        message: 'Failed to establish connection',
        error: error.message,
      })
    }
  }

  private async handleDisconnection(socket: AuthenticatedSocket, reason: string): Promise<void> {
    try {
      const userId = socket.user?.id
      const socketId = socket.id

      this.logger.info(`User disconnected: ${userId}`, { socketId, reason })

      // Record disconnection metrics
      this.metrics.recordSocketDisconnection(userId)

      // Unregister connection
      await this.connectionManager.unregisterConnection(userId, socketId)

      // Leave all rooms
      await this.roomManager.leaveAllRooms(socket)

      // Notify other users about disconnection
      await this.broadcastManager.broadcastToUserRooms(userId, {
        event: 'user:disconnected',
        data: {
          userId,
          reason,
          timestamp: new Date().toISOString(),
        },
      })

    } catch (error) {
      this.logger.error('Error handling disconnection', error)
    }
  }

  private handleSocketError(socket: AuthenticatedSocket, error: Error): void {
    const userId = socket.user?.id
    const socketId = socket.id

    this.logger.error(`Socket error for user ${userId}`, error, { socketId })

    // Record error metrics
    this.metrics.recordSocketError(userId, error.message)

    // Notify client about error
    socket.emit('socket:error', {
      success: false,
      message: 'Socket error occurred',
      error: error.message,
      timestamp: new Date().toISOString(),
    })
  }

  private setupEventHandlers(): void {
    // Resume generation events
    this.eventManager.on('resume:generation:start', this.handleResumeGenerationStart.bind(this))
    this.eventManager.on('resume:generation:progress', this.handleResumeGenerationProgress.bind(this))
    this.eventManager.on('resume:generation:complete', this.handleResumeGenerationComplete.bind(this))
    this.eventManager.on('resume:generation:error', this.handleResumeGenerationError.bind(this))

    // Notification events
    this.eventManager.on('notification:created', this.handleNotificationCreated.bind(this))
    this.eventManager.on('notification:read', this.handleNotificationRead.bind(this))

    // User events
    this.eventManager.on('user:status:changed', this.handleUserStatusChanged.bind(this))
    this.eventManager.on('user:presence:updated', this.handleUserPresenceUpdated.bind(this))

    // System events
    this.eventManager.on('system:maintenance', this.handleSystemMaintenance.bind(this))
    this.eventManager.on('system:announcement', this.handleSystemAnnouncement.bind(this))
  }

  private async handleResumeGenerationStart(data: any): Promise<void> {
    const { userId, resumeId, jobId, estimatedTime } = data

    await this.notificationManager.sendToUser(userId, {
      event: 'resume:generation:start',
      data: {
        resumeId,
        jobId,
        estimatedTime,
        timestamp: new Date().toISOString(),
      },
    })
  }

  private async handleResumeGenerationProgress(data: any): Promise<void> {
    const { userId, resumeId, jobId, progress } = data

    await this.notificationManager.sendToUser(userId, {
      event: 'resume:generation:progress',
      data: {
        resumeId,
        jobId,
        progress,
        timestamp: new Date().toISOString(),
      },
    })
  }

  private async handleResumeGenerationComplete(data: any): Promise<void> {
    const { userId, resumeId, jobId, fileUrl, fileSize, generationTime } = data

    await this.notificationManager.sendToUser(userId, {
      event: 'resume:generation:complete',
      data: {
        resumeId,
        jobId,
        fileUrl,
        fileSize,
        generationTime,
        timestamp: new Date().toISOString(),
      },
    })
  }

  private async handleResumeGenerationError(data: any): Promise<void> {
    const { userId, resumeId, jobId, error, retryPossible } = data

    await this.notificationManager.sendToUser(userId, {
      event: 'resume:generation:error',
      data: {
        resumeId,
        jobId,
        error,
        retryPossible,
        timestamp: new Date().toISOString(),
      },
    })
  }

  private async handleNotificationCreated(data: any): Promise<void> {
    const { userId, notification } = data

    await this.notificationManager.sendToUser(userId, {
      event: 'notification:created',
      data: {
        notification,
        timestamp: new Date().toISOString(),
      },
    })
  }

  private async handleNotificationRead(data: any): Promise<void> {
    const { userId, notificationId } = data

    await this.notificationManager.sendToUser(userId, {
      event: 'notification:read',
      data: {
        notificationId,
        timestamp: new Date().toISOString(),
      },
    })
  }

  private async handleUserStatusChanged(data: any): Promise<void> {
    const { userId, status } = data

    await this.broadcastManager.broadcastToUserRooms(userId, {
      event: 'user:status:changed',
      data: {
        userId,
        status,
        timestamp: new Date().toISOString(),
      },
    })
  }

  private async handleUserPresenceUpdated(data: any): Promise<void> {
    const { userId, presence } = data

    await this.broadcastManager.broadcastToUserRooms(userId, {
      event: 'user:presence:updated',
      data: {
        userId,
        presence,
        timestamp: new Date().toISOString(),
      },
    })
  }

  private async handleSystemMaintenance(data: any): Promise<void> {
    const { message, startTime, duration } = data

    await this.broadcastManager.broadcastToAll({
      event: 'system:maintenance',
      data: {
        message,
        startTime,
        duration,
        timestamp: new Date().toISOString(),
      },
    })
  }

  private async handleSystemAnnouncement(data: any): Promise<void> {
    const { title, message, priority } = data

    await this.broadcastManager.broadcastToAll({
      event: 'system:announcement',
      data: {
        title,
        message,
        priority,
        timestamp: new Date().toISOString(),
      },
    })
  }

  // Public methods for external services to emit events
  async emitToUser(userId: string, event: string, data: any): Promise<void> {
    await this.notificationManager.sendToUser(userId, { event, data })
  }

  async emitToUsers(userIds: string[], event: string, data: any): Promise<void> {
    await this.notificationManager.sendToUsers(userIds, { event, data })
  }

  async emitToRole(role: string, event: string, data: any): Promise<void> {
    await this.broadcastManager.broadcastToRole(role, { event, data })
  }

  async emitToAll(event: string, data: any): Promise<void> {
    await this.broadcastManager.broadcastToAll({ event, data })
  }

  async getConnectedUsers(): Promise<string[]> {
    return await this.connectionManager.getConnectedUsers()
  }

  async getUserConnections(userId: string): Promise<string[]> {
    return await this.connectionManager.getUserConnections(userId)
  }

  async getServerStats(): Promise<any> {
    return {
      connectedUsers: await this.connectionManager.getConnectedUserCount(),
      totalConnections: await this.connectionManager.getTotalConnectionCount(),
      rooms: await this.roomManager.getRoomStats(),
      metrics: await this.metrics.getSocketMetrics(),
    }
  }

  async shutdown(): Promise<void> {
    this.logger.info('Shutting down Socket.io service...')
    
    try {
      // Close all connections
      await this.connectionManager.closeAllConnections()
      
      // Disconnect Socket.io server
      this.io.close()
      
      this.logger.info('Socket.io service shutdown completed')
    } catch (error) {
      this.logger.error('Error during Socket.io service shutdown', error)
    }
  }
}
```

### 3. Authentication Middleware

```typescript
// middleware/socket-auth.middleware.ts
import { Socket } from 'socket.io'
import { DefaultEventsMap } from 'socket.io/dist/typed-events'
import { AuthService } from '../services/auth.service'
import { Logger } from '../utils/logger'

export interface AuthenticatedSocket extends Socket {
  user?: {
    id: string
    email: string
    role: string
    metadata?: any
  }
  isAuthenticated: boolean
}

export class SocketAuthMiddleware {
  private static authService: AuthService = new AuthService()
  private static logger: Logger = new Logger('SocketAuthMiddleware')

  static async authenticate(
    socket: AuthenticatedSocket,
    next: (err?: Error) => void
  ): Promise<void> {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers.authorization

      if (!token) {
        return next(new Error('Authentication token is required'))
      }

      // Verify token
      const user = await SocketAuthMiddleware.authService.verifyToken(token)

      if (!user) {
        return next(new Error('Invalid authentication token'))
      }

      // Check if user is active
      if (!user.is_active) {
        return next(new Error('User account is not active'))
      }

      // Attach user to socket
      socket.user = {
        id: user.id,
        email: user.email,
        role: user.role || 'user',
        metadata: user.metadata,
      }
      socket.isAuthenticated = true

      SocketAuthMiddleware.logger.info(`User authenticated: ${user.id}`, {
        socketId: socket.id,
        email: user.email,
        role: user.role,
      })

      next()
    } catch (error) {
      SocketAuthMiddleware.logger.error('Socket authentication failed', error)
      next(new Error('Authentication failed'))
    }
  }
}
```

### 4. Room Manager

```typescript
// services/socket/room-manager.service.ts
import { Server, Socket } from 'socket.io'
import { Logger } from '../../utils/logger'
import { MetricsService } from '../../services/metrics.service'

export class RoomManager {
  private io: Server
  private logger: Logger
  private metrics: MetricsService
  private roomStats: Map<string, Set<string>> = new Map()

  constructor(io: Server) {
    this.io = io
    this.logger = new Logger('RoomManager')
    this.metrics = new MetricsService()
  }

  async joinUserRoom(socket: Socket, userId: string): Promise<void> {
    const roomName = `user:${userId}`
    
    try {
      await socket.join(roomName)
      this.addToRoom(roomName, socket.id)
      
      this.logger.info(`User ${userId} joined room ${roomName}`, { socketId: socket.id })
      this.metrics.recordRoomJoin(roomName)
      
      // Notify user about successful room join
      socket.emit('room:joined', {
        room: roomName,
        success: true,
        timestamp: new Date().toISOString(),
      })
    } catch (error) {
      this.logger.error(`Failed to join user room ${roomName}`, error)
      throw error
    }
  }

  async joinRoleRoom(socket: Socket, role: string): Promise<void> {
    const roomName = `role:${role}`
    
    try {
      await socket.join(roomName)
      this.addToRoom(roomName, socket.id)
      
      this.logger.info(`User with role ${role} joined room ${roomName}`, { socketId: socket.id })
      this.metrics.recordRoomJoin(roomName)
      
      // Notify user about successful room join
      socket.emit('room:joined', {
        room: roomName,
        success: true,
        timestamp: new Date().toISOString(),
      })
    } catch (error) {
      this.logger.error(`Failed to join role room ${roomName}`, error)
      throw error
    }
  }

  async joinResumeRoom(socket: Socket, resumeId: string): Promise<void> {
    const roomName = `resume:${resumeId}`
    
    try {
      await socket.join(roomName)
      this.addToRoom(roomName, socket.id)
      
      this.logger.info(`User joined resume room ${roomName}`, { socketId: socket.id })
      this.metrics.recordRoomJoin(roomName)
      
      // Notify user about successful room join
      socket.emit('room:joined', {
        room: roomName,
        success: true,
        timestamp: new Date().toISOString(),
      })
    } catch (error) {
      this.logger.error(`Failed to join resume room ${roomName}`, error)
      throw error
    }
  }

  async leaveRoom(socket: Socket, roomName: string): Promise<void> {
    try {
      await socket.leave(roomName)
      this.removeFromRoom(roomName, socket.id)
      
      this.logger.info(`Socket left room ${roomName}`, { socketId: socket.id })
      this.metrics.recordRoomLeave(roomName)
      
      // Notify user about successful room leave
      socket.emit('room:left', {
        room: roomName,
        success: true,
        timestamp: new Date().toISOString(),
      })
    } catch (error) {
      this.logger.error(`Failed to leave room ${roomName}`, error)
      throw error
    }
  }

  async leaveAllRooms(socket: Socket): Promise<void> {
    try {
      const rooms = Array.from(socket.rooms)
      
      for (const roomName of rooms) {
        if (roomName !== socket.id) { // Don't leave the default socket room
          await this.leaveRoom(socket, roomName)
        }
      }
      
      this.logger.info(`Socket left all rooms`, { socketId: socket.id })
    } catch (error) {
      this.logger.error('Failed to leave all rooms', error)
      throw error
    }
  }

  async getRoomMembers(roomName: string): Promise<string[]> {
    const sockets = await this.io.in(roomName).fetchSockets()
    return sockets.map(socket => socket.id)
  }

  async getRoomCount(roomName: string): Promise<number> {
    const sockets = await this.io.in(roomName).fetchSockets()
    return sockets.length
  }

  async isUserInRoom(userId: string, roomName: string): Promise<boolean> {
    const userSockets = this.roomStats.get(`user:${userId}`)
    if (!userSockets) return false
    
    const roomSockets = this.roomStats.get(roomName)
    if (!roomSockets) return false
    
    // Check if any of the user's sockets are in the room
    for (const socketId of userSockets) {
      if (roomSockets.has(socketId)) {
        return true
      }
    }
    
    return false
  }

  async broadcastToRoom(roomName: string, event: string, data: any, options?: { excludeSocket?: string }): Promise<void> {
    try {
      const sockets = await this.io.in(roomName).fetchSockets()
      
      for (const socket of sockets) {
        if (options?.excludeSocket && socket.id === options.excludeSocket) {
          continue
        }
        
        socket.emit(event, data)
      }
      
      this.logger.info(`Broadcasted event ${event} to room ${roomName}`, {
        roomMembers: sockets.length,
        excludedSocket: options?.excludeSocket,
      })
      
      this.metrics.recordRoomBroadcast(roomName, event)
    } catch (error) {
      this.logger.error(`Failed to broadcast to room ${roomName}`, error)
      throw error
    }
  }

  async getRoomStats(): Promise<any> {
    const stats: any = {}
    
    for (const [roomName, sockets] of this.roomStats) {
      stats[roomName] = {
        memberCount: sockets.size,
        members: Array.from(sockets),
      }
    }
    
    return stats
  }

  private addToRoom(roomName: string, socketId: string): void {
    if (!this.roomStats.has(roomName)) {
      this.roomStats.set(roomName, new Set())
    }
    
    this.roomStats.get(roomName)!.add(socketId)
  }

  private removeFromRoom(roomName: string, socketId: string): void {
    const room = this.roomStats.get(roomName)
    if (room) {
      room.delete(socketId)
      
      if (room.size === 0) {
        this.roomStats.delete(roomName)
      }
    }
  }
}
```

### 5. Event Manager

```typescript
// services/socket/event-manager.service.ts
import { EventEmitter } from 'events'
import { Server } from 'socket.io'
import { Logger } from '../../utils/logger'

export class EventManager extends EventEmitter {
  private io: Server
  private logger: Logger
  private eventHandlers: Map<string, Function[]> = new Map()

  constructor(io: Server) {
    super()
    this.io = io
    this.logger = new Logger('EventManager')
    this.setupEventHandlers()
  }

  private setupEventHandlers(): void {
    // Resume generation events
    this.on('resume:generation:start', this.handleResumeGenerationStart.bind(this))
    this.on('resume:generation:progress', this.handleResumeGenerationProgress.bind(this))
    this.on('resume:generation:complete', this.handleResumeGenerationComplete.bind(this))
    this.on('resume:generation:error', this.handleResumeGenerationError.bind(this))

    // Notification events
    this.on('notification:created', this.handleNotificationCreated.bind(this))
    this.on('notification:read', this.handleNotificationRead.bind(this))

    // User events
    this.on('user:status:changed', this.handleUserStatusChanged.bind(this))
    this.on('user:presence:updated', this.handleUserPresenceUpdated.bind(this))

    // System events
    this.on('system:maintenance', this.handleSystemMaintenance.bind(this))
    this.on('system:announcement', this.handleSystemAnnouncement.bind(this))
  }

  private async handleResumeGenerationStart(data: any): Promise<void> {
    this.logger.info('Resume generation started', data)
    
    // Emit to user's room
    this.io.to(`user:${data.userId}`).emit('resume:generation:start', {
      ...data,
      timestamp: new Date().toISOString(),
    })
    
    // Emit to resume room if exists
    this.io.to(`resume:${data.resumeId}`).emit('resume:generation:start', {
      ...data,
      timestamp: new Date().toISOString(),
    })
  }

  private async handleResumeGenerationProgress(data: any): Promise<void> {
    this.logger.info('Resume generation progress', data)
    
    // Emit to user's room
    this.io.to(`user:${data.userId}`).emit('resume:generation:progress', {
      ...data,
      timestamp: new Date().toISOString(),
    })
    
    // Emit to resume room if exists
    this.io.to(`resume:${data.resumeId}`).emit('resume:generation:progress', {
      ...data,
      timestamp: new Date().toISOString(),
    })
  }

  private async handleResumeGenerationComplete(data: any): Promise<void> {
    this.logger.info('Resume generation completed', data)
    
    // Emit to user's room
    this.io.to(`user:${data.userId}`).emit('resume:generation:complete', {
      ...data,
      timestamp: new Date().toISOString(),
    })
    
    // Emit to resume room if exists
    this.io.to(`resume:${data.resumeId}`).emit('resume:generation:complete', {
      ...data,
      timestamp: new Date().toISOString(),
    })
  }

  private async handleResumeGenerationError(data: any): Promise<void> {
    this.logger.error('Resume generation error', data)
    
    // Emit to user's room
    this.io.to(`user:${data.userId}`).emit('resume:generation:error', {
      ...data,
      timestamp: new Date().toISOString(),
    })
    
    // Emit to resume room if exists
    this.io.to(`resume:${data.resumeId}`).emit('resume:generation:error', {
      ...data,
      timestamp: new Date().toISOString(),
    })
  }

  private async handleNotificationCreated(data: any): Promise<void> {
    this.logger.info('Notification created', data)
    
    // Emit to user's room
    this.io.to(`user:${data.userId}`).emit('notification:created', {
      ...data,
      timestamp: new Date().toISOString(),
    })
  }

  private async handleNotificationRead(data: any): Promise<void> {
    this.logger.info('Notification read', data)
    
    // Emit to user's room
    this.io.to(`user:${data.userId}`).emit('notification:read', {
      ...data,
      timestamp: new Date().toISOString(),
    })
  }

  private async handleUserStatusChanged(data: any): Promise<void> {
    this.logger.info('User status changed', data)
    
    // Emit to user's room
    this.io.to(`user:${data.userId}`).emit('user:status:changed', {
      ...data,
      timestamp: new Date().toISOString(),
    })
    
    // Emit to role room
    this.io.to(`role:${data.role}`).emit('user:status:changed', {
      ...data,
      timestamp: new Date().toISOString(),
    })
  }

  private async handleUserPresenceUpdated(data: any): Promise<void> {
    this.logger.info('User presence updated', data)
    
    // Emit to user's room
    this.io.to(`user:${data.userId}`).emit('user:presence:updated', {
      ...data,
      timestamp: new Date().toISOString(),
    })
  }

  private async handleSystemMaintenance(data: any): Promise<void> {
    this.logger.info('System maintenance', data)
    
    // Broadcast to all connected users
    this.io.emit('system:maintenance', {
      ...data,
      timestamp: new Date().toISOString(),
    })
  }

  private async handleSystemAnnouncement(data: any): Promise<void> {
    this.logger.info('System announcement', data)
    
    // Broadcast to all connected users
    this.io.emit('system:announcement', {
      ...data,
      timestamp: new Date().toISOString(),
    })
  }

  // Register custom event handlers
  registerEventHandler(event: string, handler: Function): void {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, [])
    }
    
    this.eventHandlers.get(event)!.push(handler)
    this.on(event, handler)
  }

  // Unregister custom event handlers
  unregisterEventHandler(event: string, handler: Function): void {
    const handlers = this.eventHandlers.get(event)
    if (handlers) {
      const index = handlers.indexOf(handler)
      if (index > -1) {
        handlers.splice(index, 1)
        this.off(event, handler)
      }
    }
  }

  // Get event statistics
  getEventStats(): any {
    return {
      registeredEvents: Array.from(this.eventHandlers.keys()),
      eventCounts: this.eventNames().reduce((acc, event) => {
        acc[event as string] = this.listenerCount(event as string)
        return acc
      }, {} as Record<string, number>),
    }
  }
}
```

### 6. Notification Manager

```typescript
// services/socket/notification-manager.service.ts
import { Server } from 'socket.io'
import { Logger } from '../../utils/logger'
import { MetricsService } from '../../services/metrics.service'

export interface NotificationPayload {
  event: string
  data: any
  priority?: 'low' | 'medium' | 'high' | 'urgent'
  ttl?: number // Time to live in milliseconds
}

export class NotificationManager {
  private io: Server
  private logger: Logger
  private metrics: MetricsService
  private notificationQueue: Map<string, NotificationPayload[]> = new Map()

  constructor(io: Server) {
    this.io = io
    this.logger = new Logger('NotificationManager')
    this.metrics = new MetricsService()
    this.startNotificationProcessor()
  }

  async sendToUser(userId: string, payload: NotificationPayload): Promise<void> {
    try {
      const roomName = `user:${userId}`
      
      // Check if user is connected
      const roomMembers = await this.io.in(roomName).fetchSockets()
      
      if (roomMembers.length > 0) {
        // User is connected, send immediately
        this.io.to(roomName).emit(payload.event, {
          ...payload.data,
          timestamp: new Date().toISOString(),
        })
        
        this.logger.info(`Notification sent to user ${userId}`, {
          event: payload.event,
          priority: payload.priority || 'medium',
        })
        
        this.metrics.recordNotificationSent(userId, payload.event, 'immediate')
      } else {
        // User is not connected, queue the notification
        this.queueNotification(userId, payload)
        
        this.logger.info(`Notification queued for user ${userId}`, {
          event: payload.event,
          priority: payload.priority || 'medium',
        })
        
        this.metrics.recordNotificationSent(userId, payload.event, 'queued')
      }
    } catch (error) {
      this.logger.error(`Failed to send notification to user ${userId}`, error)
      throw error
    }
  }

  async sendToUsers(userIds: string[], payload: NotificationPayload): Promise<void> {
    try {
      const promises = userIds.map(userId => this.sendToUser(userId, payload))
      await Promise.all(promises)
      
      this.logger.info(`Notification sent to ${userIds.length} users`, {
        event: payload.event,
        priority: payload.priority || 'medium',
      })
    } catch (error) {
      this.logger.error('Failed to send notification to users', error)
      throw error
    }
  }

  async sendToRole(role: string, payload: NotificationPayload): Promise<void> {
    try {
      const roomName = `role:${role}`
      
      this.io.to(roomName).emit(payload.event, {
        ...payload.data,
        timestamp: new Date().toISOString(),
      })
      
      this.logger.info(`Notification sent to role ${role}`, {
        event: payload.event,
        priority: payload.priority || 'medium',
      })
      
      this.metrics.recordNotificationSent(role, payload.event, 'role')
    } catch (error) {
      this.logger.error(`Failed to send notification to role ${role}`, error)
      throw error
    }
  }

  private queueNotification(userId: string, payload: NotificationPayload): void {
    if (!this.notificationQueue.has(userId)) {
      this.notificationQueue.set(userId, [])
    }
    
    const queue = this.notificationQueue.get(userId)!
    
    // Add TTL to payload if not provided
    const notification = {
      ...payload,
      ttl: payload.ttl || 86400000, // 24 hours default
      queuedAt: Date.now(),
    }
    
    queue.push(notification)
    
    // Sort by priority
    queue.sort((a, b) => {
      const priorityOrder = { urgent: 4, high: 3, medium: 2, low: 1 }
      const aPriority = priorityOrder[a.priority || 'medium']
      const bPriority = priorityOrder[b.priority || 'medium']
      return bPriority - aPriority
    })
  }

  private startNotificationProcessor(): void {
    // Process queued notifications every 30 seconds
    setInterval(() => {
      this.processQueuedNotifications()
    }, 30000)
  }

  private async processQueuedNotifications(): Promise<void> {
    try {
      const now = Date.now()
      const processedUsers: string[] = []
      
      for (const [userId, notifications] of this.notificationQueue) {
        const roomName = `user:${userId}`
        const roomMembers = await this.io.in(roomName).fetchSockets()
        
        if (roomMembers.length > 0) {
          // User is connected, process notifications
          const remainingNotifications: NotificationPayload[] = []
          
          for (const notification of notifications) {
            // Check TTL
            if (now - notification.queuedAt > notification.ttl!) {
              // Notification expired, skip
              continue
            }
            
            // Send notification
            this.io.to(roomName).emit(notification.event, {
              ...notification.data,
              timestamp: new Date().toISOString(),
            })
            
            this.logger.info(`Queued notification sent to user ${userId}`, {
              event: notification.event,
              priority: notification.priority || 'medium',
              queuedDuration: now - notification.queuedAt,
            })
            
            this.metrics.recordNotificationSent(userId, notification.event, 'queued_delivered')
          }
          
          if (remainingNotifications.length === 0) {
            processedUsers.push(userId)
          } else {
            this.notificationQueue.set(userId, remainingNotifications)
          }
        }
      }
      
      // Remove empty queues
      for (const userId of processedUsers) {
        this.notificationQueue.delete(userId)
      }
      
      this.logger.info(`Processed queued notifications for ${processedUsers.length} users`)
    } catch (error) {
      this.logger.error('Failed to process queued notifications', error)
    }
  }

  async getNotificationStats(): Promise<any> {
    const queuedCount = Array.from(this.notificationQueue.values())
      .reduce((sum, notifications) => sum + notifications.length, 0)
    
    return {
      queuedNotifications: queuedCount,
      queuedUsers: this.notificationQueue.size,
      averageQueueSize: this.notificationQueue.size > 0 ? queuedCount / this.notificationQueue.size : 0,
    }
  }

  async clearQueuedNotifications(userId?: string): Promise<number> {
    if (userId) {
      const count = this.notificationQueue.get(userId)?.length || 0
      this.notificationQueue.delete(userId)
      return count
    } else {
      const count = Array.from(this.notificationQueue.values())
        .reduce((sum, notifications) => sum + notifications.length, 0)
      this.notificationQueue.clear()
      return count
    }
  }
}
```

### 7. Connection Manager

```typescript
// services/socket/connection-manager.service.ts
import { Server, Socket } from 'socket.io'
import { Logger } from '../../utils/logger'
import { MetricsService } from '../../services/metrics.service'

export interface ConnectionInfo {
  userId: string
  socketId: string
  connectedAt: number
  lastActivity: number
  userAgent?: string
  ipAddress?: string
  metadata?: any
}

export class ConnectionManager {
  private io: Server
  private logger: Logger
  private metrics: MetricsService
  private connections: Map<string, ConnectionInfo> = new Map() // socketId -> ConnectionInfo
  private userConnections: Map<string, Set<string>> = new Map() // userId -> Set<socketId>

  constructor(io: Server) {
    this.io = io
    this.logger = new Logger('ConnectionManager')
    this.metrics = new MetricsService()
    this.startConnectionMonitor()
  }

  async registerConnection(userId: string, socketId: string, socket: Socket): Promise<void> {
    try {
      const connectionInfo: ConnectionInfo = {
        userId,
        socketId,
        connectedAt: Date.now(),
        lastActivity: Date.now(),
        userAgent: socket.handshake.headers['user-agent'],
        ipAddress: socket.handshake.address,
        metadata: socket.handshake.query,
      }

      this.connections.set(socketId, connectionInfo)

      if (!this.userConnections.has(userId)) {
        this.userConnections.set(userId, new Set())
      }
      this.userConnections.get(userId)!.add(socketId)

      this.logger.info(`Connection registered for user ${userId}`, {
        socketId,
        userAgent: connectionInfo.userAgent,
        ipAddress: connectionInfo.ipAddress,
      })

      this.metrics.recordConnectionRegistered(userId)
    } catch (error) {
      this.logger.error(`Failed to register connection for user ${userId}`, error)
      throw error
    }
  }

  async unregisterConnection(userId: string, socketId: string): Promise<void> {
    try {
      this.connections.delete(socketId)

      const userSockets = this.userConnections.get(userId)
      if (userSockets) {
        userSockets.delete(socketId)
        
        if (userSockets.size === 0) {
          this.userConnections.delete(userId)
        }
      }

      this.logger.info(`Connection unregistered for user ${userId}`, { socketId })
      this.metrics.recordConnectionUnregistered(userId)
    } catch (error) {
      this.logger.error(`Failed to unregister connection for user ${userId}`, error)
      throw error
    }
  }

  async updateConnectionActivity(socketId: string): Promise<void> {
    const connection = this.connections.get(socketId)
    if (connection) {
      connection.lastActivity = Date.now()
    }
  }

  getConnection(socketId: string): ConnectionInfo | undefined {
    return this.connections.get(socketId)
  }

  getUserConnections(userId: string): string[] {
    const userSockets = this.userConnections.get(userId)
    return userSockets ? Array.from(userSockets) : []
  }

  async getConnectedUsers(): Promise<string[]> {
    return Array.from(this.userConnections.keys())
  }

  async getConnectedUserCount(): Promise<number> {
    return this.userConnections.size
  }

  async getTotalConnectionCount(): Promise<number> {
    return this.connections.size
  }

  async getUserConnectionInfo(userId: string): Promise<ConnectionInfo[]> {
    const userSockets = this.userConnections.get(userId)
    if (!userSockets) return []

    return Array.from(userSockets).map(socketId => this.connections.get(socketId)!).filter(Boolean)
  }

  async isUserConnected(userId: string): Promise<boolean> {
    return this.userConnections.has(userId)
  }

  async getConnectionStats(): Promise<any> {
    const now = Date.now()
    const connectionDurations = Array.from(this.connections.values())
      .map(conn => now - conn.connectedAt)

    return {
      totalConnections: this.connections.size,
      connectedUsers: this.userConnections.size,
      averageConnectionsPerUser: this.userConnections.size > 0 ? 
        this.connections.size / this.userConnections.size : 0,
      averageConnectionDuration: connectionDurations.length > 0 ?
        connectionDurations.reduce((sum, duration) => sum + duration, 0) / connectionDurations.length : 0,
      oldestConnection: connectionDurations.length > 0 ? Math.max(...connectionDurations) : 0,
      newestConnection: connectionDurations.length > 0 ? Math.min(...connectionDurations) : 0,
    }
  }

  private startConnectionMonitor(): void {
    // Check for stale connections every 5 minutes
    setInterval(() => {
      this.checkStaleConnections()
    }, 300000)
  }

  private async checkStaleConnections(): Promise<void> {
    try {
      const now = Date.now()
      const staleThreshold = 300000 // 5 minutes
      const staleConnections: string[] = []

      for (const [socketId, connection] of this.connections) {
        if (now - connection.lastActivity > staleThreshold) {
          staleConnections.push(socketId)
        }
      }

      if (staleConnections.length > 0) {
        this.logger.info(`Found ${staleConnections.length} stale connections`)
        
        for (const socketId of staleConnections) {
          const connection = this.connections.get(socketId)
          if (connection) {
            // Force disconnect stale connections
            const socket = this.io.sockets.sockets.get(socketId)
            if (socket) {
              socket.disconnect(true)
              this.logger.info(`Force disconnected stale connection`, {
                socketId,
                userId: connection.userId,
                lastActivity: connection.lastActivity,
              })
            }
          }
        }
      }
    } catch (error) {
      this.logger.error('Failed to check stale connections', error)
    }
  }

  async closeAllConnections(): Promise<void> {
    try {
      this.logger.info('Closing all connections...')
      
      for (const socketId of this.connections.keys()) {
        const socket = this.io.sockets.sockets.get(socketId)
        if (socket) {
          socket.disconnect(true)
        }
      }
      
      this.connections.clear()
      this.userConnections.clear()
      
      this.logger.info('All connections closed')
    } catch (error) {
      this.logger.error('Failed to close all connections', error)
      throw error
    }
  }
}
```

### 8. Broadcast Manager

```typescript
// services/socket/broadcast-manager.service.ts
import { Server } from 'socket.io'
import { Logger } from '../../utils/logger'
import { MetricsService } from '../../services/metrics.service'

export interface BroadcastPayload {
  event: string
  data: any
  priority?: 'low' | 'medium' | 'high' | 'urgent'
  excludeSocket?: string
  excludeUsers?: string[]
  includeRoles?: string[]
}

export class BroadcastManager {
  private io: Server
  private logger: Logger
  private metrics: MetricsService

  constructor(io: Server) {
    this.io = io
    this.logger = new Logger('BroadcastManager')
    this.metrics = new MetricsService()
  }

  async broadcastToAll(payload: BroadcastPayload): Promise<void> {
    try {
      const startTime = Date.now()
      
      this.io.emit(payload.event, {
        ...payload.data,
        timestamp: new Date().toISOString(),
      })
      
      const duration = Date.now() - startTime
      
      this.logger.info('Broadcast to all completed', {
        event: payload.event,
        duration,
        priority: payload.priority || 'medium',
      })
      
      this.metrics.recordBroadcast('all', payload.event, duration)
    } catch (error) {
      this.logger.error('Failed to broadcast to all', error)
      throw error
    }
  }

  async broadcastToUserRooms(userId: string, payload: BroadcastPayload): Promise<void> {
    try {
      const startTime = Date.now()
      const roomName = `user:${userId}`
      
      const sockets = await this.io.in(roomName).fetchSockets()
      
      for (const socket of sockets) {
        if (payload.excludeSocket && socket.id === payload.excludeSocket) {
          continue
        }
        
        socket.emit(payload.event, {
          ...payload.data,
          timestamp: new Date().toISOString(),
        })
      }
      
      const duration = Date.now() - startTime
      
      this.logger.info(`Broadcast to user rooms completed for user ${userId}`, {
        event: payload.event,
        duration,
        socketsReached: sockets.length,
        priority: payload.priority || 'medium',
      })
      
      this.metrics.recordBroadcast('user_rooms', payload.event, duration)
    } catch (error) {
      this.logger.error(`Failed to broadcast to user rooms for user ${userId}`, error)
      throw error
    }
  }

  async broadcastToRole(role: string, payload: BroadcastPayload): Promise<void> {
    try {
      const startTime = Date.now()
      const roomName = `role:${role}`
      
      const sockets = await this.io.in(roomName).fetchSockets()
      
      for (const socket of sockets) {
        if (payload.excludeSocket && socket.id === payload.excludeSocket) {
          continue
        }
        
        socket.emit(payload.event, {
          ...payload.data,
          timestamp: new Date().toISOString(),
        })
      }
      
      const duration = Date.now() - startTime
      
      this.logger.info(`Broadcast to role completed for role ${role}`, {
        event: payload.event,
        duration,
        socketsReached: sockets.length,
        priority: payload.priority || 'medium',
      })
      
      this.metrics.recordBroadcast('role', payload.event, duration)
    } catch (error) {
      this.logger.error(`Failed to broadcast to role ${role}`, error)
      throw error
    }
  }

  async broadcastToUsers(userIds: string[], payload: BroadcastPayload): Promise<void> {
    try {
      const startTime = Date.now()
      let totalSocketsReached = 0
      
      for (const userId of userIds) {
        if (payload.excludeUsers?.includes(userId)) {
          continue
        }
        
        const roomName = `user:${userId}`
        const sockets = await this.io.in(roomName).fetchSockets()
        
        for (const socket of sockets) {
          if (payload.excludeSocket && socket.id === payload.excludeSocket) {
            continue
          }
          
          socket.emit(payload.event, {
            ...payload.data,
            timestamp: new Date().toISOString(),
          })
          
         