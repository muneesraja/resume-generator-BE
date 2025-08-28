# AI Resume Builder MVP V1 - BullMQ Queue Implementation for Job Processing

## Overview

This document outlines the comprehensive implementation plan for BullMQ queue system in the AI Resume Builder MVP V1. BullMQ will serve as the backbone for asynchronous job processing, handling resume generation, notifications, and other background tasks efficiently and reliably.

## Architecture Overview

```mermaid
graph TB
    subgraph "BullMQ Queue System"
        QP[Queue Producer]
        QC[Queue Consumer]
        WM[Worker Manager]
        JM[Job Monitor]
        RP[Retry Processor]
        SC[Scheduler]
    end
    
    subgraph "Queue Types"
        RG[Resume Generation Queue]
        NT[Notification Queue]
        CL[Cleanup Queue]
        EM[Email Queue]
    end
    
    subgraph "Redis Infrastructure"
        RD[Redis Cluster]
        RS[Redis Sentinel]
        RC[Redis Cache]
    end
    
    subgraph "External Services"
        PS[Puppeteer Service]
        WS[WebSocket Service]
        SS[Supabase Storage]
        ES[Email Service]
    end
    
    QP --> RG
    QP --> NT
    QP --> CL
    QP --> EM
    
    QC --> RG
    QC --> NT
    QC --> CL
    QC --> EM
    
    WM --> QC
    JM --> QC
    RP --> QC
    SC --> QC
    
    RG --> PS
    NT --> WS
    CL --> SS
    EM --> ES
    
    RG --> RD
    NT --> RD
    CL --> RD
    EM --> RD
    
    RD --> RS
    RD --> RC
```

## Core Components

### 1. Queue Configuration

```typescript
// config/queue.config.ts
import { QueueOptions } from 'bullmq'

export const queueConfig: QueueOptions = {
  connection: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD,
    db: parseInt(process.env.REDIS_DB || '0'),
    maxRetriesPerRequest: 3,
    lazyConnect: true,
    connectTimeout: 10000,
    commandTimeout: 5000,
    enableReadyCheck: false,
    keepAlive: true,
    family: 4,
  },
  defaultJobOptions: {
    removeOnComplete: 10,
    removeOnFail: 5,
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000,
    },
    delay: 0,
    priority: 1,
    lifo: false,
    timeout: 300000, // 5 minutes
    preventParsingData: false,
  },
  settings: {
    stalledInterval: 30000,
    maxStalledCount: 1,
    retryProcessDelay: 5000,
    drainDelay: 5,
  },
}

// Queue-specific configurations
export const queueConfigs = {
  resumeGeneration: {
    ...queueConfig,
    defaultJobOptions: {
      ...queueConfig.defaultJobOptions,
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 5000,
      },
      timeout: 600000, // 10 minutes for PDF generation
    },
  },
  notification: {
    ...queueConfig,
    defaultJobOptions: {
      ...queueConfig.defaultJobOptions,
      attempts: 5,
      backoff: {
        type: 'exponential',
        delay: 1000,
      },
      timeout: 30000, // 30 seconds for notifications
    },
  },
  cleanup: {
    ...queueConfig,
    defaultJobOptions: {
      ...queueConfig.defaultJobOptions,
      attempts: 2,
      backoff: {
        type: 'fixed',
        delay: 60000, // 1 minute
      },
      timeout: 300000, // 5 minutes for cleanup
    },
  },
  email: {
    ...queueConfig,
    defaultJobOptions: {
      ...queueConfig.defaultJobOptions,
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
      timeout: 60000, // 1 minute for emails
    },
  },
}
```

### 2. Queue Manager Service

```typescript
// services/queue-manager.service.ts
import { Queue, Worker, Job, QueueEvents } from 'bullmq'
import { Redis } from 'ioredis'
import { queueConfigs } from '../config/queue.config'
import { Logger } from '../utils/logger'
import { MetricsService } from '../services/metrics.service'

export interface QueueType {
  name: string
  processor: string
  concurrency: number
  config: any
}

export class QueueManager {
  private queues: Map<string, Queue> = new Map()
  private workers: Map<string, Worker> = new Map()
  private queueEvents: Map<string, QueueEvents> = new Map()
  private redis: Redis
  private logger: Logger
  private metrics: MetricsService
  private isShuttingDown = false

  constructor() {
    this.redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD,
      maxRetriesPerRequest: 3,
    })

    this.logger = new Logger('QueueManager')
    this.metrics = new MetricsService()
    
    this.setupGracefulShutdown()
  }

  async initialize(): Promise<void> {
    try {
      const queueTypes: QueueType[] = [
        {
          name: 'resume-generation',
          processor: './processors/resume-generation.processor',
          concurrency: 3,
          config: queueConfigs.resumeGeneration,
        },
        {
          name: 'notification',
          processor: './processors/notification.processor',
          concurrency: 5,
          config: queueConfigs.notification,
        },
        {
          name: 'cleanup',
          processor: './processors/cleanup.processor',
          concurrency: 2,
          config: queueConfigs.cleanup,
        },
        {
          name: 'email',
          processor: './processors/email.processor',
          concurrency: 2,
          config: queueConfigs.email,
        },
      ]

      for (const queueType of queueTypes) {
        await this.createQueue(queueType)
      }

      this.logger.info('All queues initialized successfully')
    } catch (error) {
      this.logger.error('Failed to initialize queues', error)
      throw error
    }
  }

  private async createQueue(queueType: QueueType): Promise<void> {
    try {
      // Create queue
      const queue = new Queue(queueType.name, queueType.config)
      this.queues.set(queueType.name, queue)

      // Create worker
      const worker = new Worker(
        queueType.name,
        queueType.processor,
        {
          ...queueType.config,
          concurrency: queueType.concurrency,
          useWorkerThreads: true,
        }
      )

      // Setup worker event handlers
      this.setupWorkerEventHandlers(worker, queueType.name)

      // Create queue events listener
      const queueEvents = new QueueEvents(queueType.name, { connection: this.redis })
      this.setupQueueEventHandlers(queueEvents, queueType.name)

      this.workers.set(queueType.name, worker)
      this.queueEvents.set(queueType.name, queueEvents)

      this.logger.info(`Queue ${queueType.name} created successfully`)
    } catch (error) {
      this.logger.error(`Failed to create queue ${queueType.name}`, error)
      throw error
    }
  }

  private setupWorkerEventHandlers(worker: Worker, queueName: string): void {
    worker.on('completed', (job: Job, result: any) => {
      this.logger.info(`Job ${job.id} in queue ${queueName} completed`, { result })
      this.metrics.recordJobCompletion(queueName, 'success', job.duration)
    })

    worker.on('failed', (job: Job, error: Error) => {
      this.logger.error(`Job ${job.id} in queue ${queueName} failed`, error)
      this.metrics.recordJobCompletion(queueName, 'error', job.duration)
    })

    worker.on('progress', (job: Job, progress: number | object) => {
      this.logger.debug(`Job ${job.id} in queue ${queueName} progress: ${progress}%`)
      this.metrics.recordJobProgress(queueName, job.id, progress)
    })

    worker.on('active', (job: Job) => {
      this.logger.debug(`Job ${job.id} in queue ${queueName} started`)
      this.metrics.recordJobStart(queueName, job.id)
    })

    worker.on('stalled', (job: Job) => {
      this.logger.warn(`Job ${job.id} in queue ${queueName} stalled`)
      this.metrics.recordJobStalled(queueName, job.id)
    })
  }

  private setupQueueEventHandlers(queueEvents: QueueEvents, queueName: string): void {
    queueEvents.on('waiting', ({ jobId }) => {
      this.logger.debug(`Job ${jobId} in queue ${queueName} waiting`)
    })

    queueEvents.on('active', ({ jobId, prev }) => {
      this.logger.debug(`Job ${jobId} in queue ${queueName} active, previous state: ${prev}`)
    })

    queueEvents.on('completed', ({ jobId, returnvalue }) => {
      this.logger.debug(`Job ${jobId} in queue ${queueName} completed`)
    })

    queueEvents.on('failed', ({ jobId, failedReason }) => {
      this.logger.error(`Job ${jobId} in queue ${queueName} failed: ${failedReason}`)
    })

    queueEvents.on('paused', () => {
      this.logger.info(`Queue ${queueName} paused`)
    })

    queueEvents.on('resumed', () => {
      this.logger.info(`Queue ${queueName} resumed`)
    })

    queueEvents.on('cleaned', ({ jobs }) => {
      this.logger.info(`Queue ${queueName} cleaned, jobs removed: ${jobs.length}`)
    })

    queueEvents.on('drained', () => {
      this.logger.info(`Queue ${queueName} drained`)
    })

    queueEvents.on('removed', ({ jobId }) => {
      this.logger.debug(`Job ${jobId} in queue ${queueName} removed`)
    })
  }

  async addJob(queueName: string, jobName: string, data: any, options?: any): Promise<Job> {
    const queue = this.queues.get(queueName)
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`)
    }

    try {
      const job = await queue.add(jobName, data, options)
      this.logger.info(`Job ${job.id} added to queue ${queueName}`)
      this.metrics.recordJobAdded(queueName)
      return job
    } catch (error) {
      this.logger.error(`Failed to add job to queue ${queueName}`, error)
      throw error
    }
  }

  async getJob(queueName: string, jobId: string): Promise<Job | null> {
    const queue = this.queues.get(queueName)
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`)
    }

    return await queue.getJob(jobId)
  }

  async getJobCounts(queueName: string): Promise<any> {
    const queue = this.queues.get(queueName)
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`)
    }

    return await queue.getJobCounts()
  }

  async pauseQueue(queueName: string): Promise<void> {
    const queue = this.queues.get(queueName)
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`)
    }

    await queue.pause()
    this.logger.info(`Queue ${queueName} paused`)
  }

  async resumeQueue(queueName: string): Promise<void> {
    const queue = this.queues.get(queueName)
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`)
    }

    await queue.resume()
    this.logger.info(`Queue ${queueName} resumed`)
  }

  async cleanQueue(queueName: string, grace: number = 5000): Promise<number> {
    const queue = this.queues.get(queueName)
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`)
    }

    const deletedCount = await queue.clean(grace, 'completed')
    this.logger.info(`Cleaned ${deletedCount} completed jobs from queue ${queueName}`)
    return deletedCount
  }

  async retryFailedJobs(queueName: string): Promise<number> {
    const queue = this.queues.get(queueName)
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`)
    }

    const failedJobs = await queue.getFailed()
    let retriedCount = 0

    for (const job of failedJobs) {
      await job.retry()
      retriedCount++
    }

    this.logger.info(`Retried ${retriedCount} failed jobs in queue ${queueName}`)
    return retriedCount
  }

  private setupGracefulShutdown(): void {
    const shutdown = async (signal: string) => {
      this.logger.info(`Received ${signal}, shutting down gracefully...`)
      this.isShuttingDown = true

      try {
        // Close all workers
        for (const [queueName, worker] of this.workers) {
          await worker.close()
          this.logger.info(`Worker for queue ${queueName} closed`)
        }

        // Close all queues
        for (const [queueName, queue] of this.queues) {
          await queue.close()
          this.logger.info(`Queue ${queueName} closed`)
        }

        // Close queue events
        for (const [queueName, queueEvents] of this.queueEvents) {
          await queueEvents.close()
          this.logger.info(`Queue events for ${queueName} closed`)
        }

        // Close Redis connection
        await this.redis.quit()
        this.logger.info('Redis connection closed')

        process.exit(0)
      } catch (error) {
        this.logger.error('Error during graceful shutdown', error)
        process.exit(1)
      }
    }

    process.on('SIGTERM', () => shutdown('SIGTERM'))
    process.on('SIGINT', () => shutdown('SIGINT'))
  }

  async getHealthStatus(): Promise<any> {
    const healthStatus: any = {}

    for (const [queueName, queue] of this.queues) {
      try {
        const counts = await queue.getJobCounts()
        const worker = this.workers.get(queueName)
        
        healthStatus[queueName] = {
          status: 'healthy',
          counts,
          workerRunning: worker?.isRunning() || false,
          isPaused: worker?.isPaused() || false,
        }
      } catch (error) {
        healthStatus[queueName] = {
          status: 'unhealthy',
          error: error.message,
        }
      }
    }

    return healthStatus
  }
}
```

### 3. Job Processors

#### Resume Generation Processor

```typescript
// processors/resume-generation.processor.ts
import { Job } from 'bullmq'
import { Logger } from '../utils/logger'
import { PuppeteerService } from '../services/puppeteer.service'
import { SupabaseService } from '../services/supabase.service'
import { WebSocketService } from '../services/websocket.service'
import { MetricsService } from '../services/metrics.service'

export interface ResumeGenerationJobData {
  resumeId: string
  userId: string
  templateId: string
  content: any
  options: {
    format: 'pdf'
    quality: 'low' | 'medium' | 'high'
    watermark?: boolean
    metadata?: any
  }
}

export default async function resumeGenerationProcessor(job: Job): Promise<any> {
  const logger = new Logger('ResumeGenerationProcessor')
  const metrics = new MetricsService()
  const puppeteerService = new PuppeteerService()
  const supabaseService = new SupabaseService()
  const webSocketService = new WebSocketService()

  const { resumeId, userId, templateId, content, options } = job.data as ResumeGenerationJobData

  try {
    logger.info(`Starting resume generation for resume ${resumeId}`, { userId, templateId })

    // Update job progress
    await job.updateProgress(10)

    // Notify client via WebSocket
    await webSocketService.sendToUser(userId, {
      event: 'resume:generation:start',
      data: {
        jobId: job.id,
        resumeId,
        estimatedTime: 30, // seconds
      },
    })

    // Validate resume data
    await validateResumeData(resumeId, userId, content)

    await job.updateProgress(20)

    // Get template
    const template = await supabaseService.getTemplate(templateId)
    if (!template) {
      throw new Error(`Template ${templateId} not found`)
    }

    await job.updateProgress(30)

    // Generate PDF
    const pdfResult = await puppeteerService.generatePDF({
      resumeId,
      template,
      content,
      options,
    })

    await job.updateProgress(80)

    // Store generated file
    const fileUrl = await supabaseService.storeGeneratedFile({
      resumeId,
      userId,
      fileBuffer: pdfResult.pdfBuffer,
      fileName: `resume_${resumeId}_${Date.now()}.pdf`,
      fileType: 'pdf',
      fileSize: pdfResult.pdfBuffer.length,
      metadata: {
        templateId,
        generationTime: pdfResult.generationTime,
        quality: options.quality,
      },
    })

    await job.updateProgress(90)

    // Update resume record
    await supabaseService.updateResume(resumeId, {
      lastGeneratedAt: new Date().toISOString(),
      generatedFileUrl: fileUrl,
    })

    await job.updateProgress(100)

    // Notify client of completion
    await webSocketService.sendToUser(userId, {
      event: 'resume:generation:complete',
      data: {
        jobId: job.id,
        resumeId,
        fileUrl,
        fileSize: pdfResult.pdfBuffer.length,
        generationTime: pdfResult.generationTime,
      },
    })

    metrics.recordResumeGeneration(pdfResult.generationTime, pdfResult.pdfBuffer.length)

    logger.info(`Resume generation completed for resume ${resumeId}`, {
      userId,
      generationTime: pdfResult.generationTime,
      fileSize: pdfResult.pdfBuffer.length,
    })

    return {
      success: true,
      fileUrl,
      fileSize: pdfResult.pdfBuffer.length,
      generationTime: pdfResult.generationTime,
    }
  } catch (error) {
    logger.error(`Resume generation failed for resume ${resumeId}`, error)

    // Notify client of failure
    await webSocketService.sendToUser(userId, {
      event: 'resume:generation:error',
      data: {
        jobId: job.id,
        resumeId,
        error: error.message,
        retryPossible: job.attemptsMade < job.opts.attempts!,
      },
    })

    metrics.recordResumeGenerationError(error.message)

    throw error
  }
}

async function validateResumeData(resumeId: string, userId: string, content: any): Promise<void> {
  const supabaseService = new SupabaseService()
  
  // Verify resume exists and belongs to user
  const resume = await supabaseService.getResume(resumeId)
  if (!resume) {
    throw new Error(`Resume ${resumeId} not found`)
  }

  if (resume.user_id !== userId) {
    throw new Error(`User ${userId} does not own resume ${resumeId}`)
  }

  // Validate content structure
  if (!content.personal_info) {
    throw new Error('Personal information is required')
  }

  if (!content.sections || !Array.isArray(content.sections)) {
    throw new Error('Sections are required and must be an array')
  }
}
```

#### Notification Processor

```typescript
// processors/notification.processor.ts
import { Job } from 'bullmq'
import { Logger } from '../utils/logger'
import { SupabaseService } from '../services/supabase.service'
import { WebSocketService } from '../services/websocket.service'
import { EmailService } from '../services/email.service'

export interface NotificationJobData {
  userId: string
  type: 'resume_generation' | 'system' | 'marketing'
  title: string
  message: string
  metadata?: any
  channels: {
    websocket: boolean
    email: boolean
    inApp: boolean
  }
}

export default async function notificationProcessor(job: Job): Promise<any> {
  const logger = new Logger('NotificationProcessor')
  const supabaseService = new SupabaseService()
  const webSocketService = new WebSocketService()
  const emailService = new EmailService()

  const { userId, type, title, message, metadata, channels } = job.data as NotificationJobData

  try {
    logger.info(`Processing notification for user ${userId}`, { type, title })

    const results: any = {}

    // Send WebSocket notification
    if (channels.websocket) {
      try {
        await webSocketService.sendToUser(userId, {
          event: 'notification',
          data: {
            type,
            title,
            message,
            metadata,
            timestamp: new Date().toISOString(),
          },
        })
        results.websocket = true
      } catch (error) {
        logger.error('Failed to send WebSocket notification', error)
        results.websocket = false
      }
    }

    // Send email notification
    if (channels.email) {
      try {
        const user = await supabaseService.getUser(userId)
        if (user?.email) {
          await emailService.sendNotificationEmail({
            to: user.email,
            subject: title,
            message,
            metadata,
          })
          results.email = true
        } else {
          results.email = false
          logger.warn(`User ${userId} has no email address`)
        }
      } catch (error) {
        logger.error('Failed to send email notification', error)
        results.email = false
      }
    }

    // Store in-app notification
    if (channels.inApp) {
      try {
        await supabaseService.createNotification({
          userId,
          type,
          title,
          message,
          metadata,
        })
        results.inApp = true
      } catch (error) {
        logger.error('Failed to store in-app notification', error)
        results.inApp = false
      }
    }

    logger.info(`Notification processed for user ${userId}`, results)

    return {
      success: true,
      results,
    }
  } catch (error) {
    logger.error(`Notification processing failed for user ${userId}`, error)
    throw error
  }
}
```

#### Cleanup Processor

```typescript
// processors/cleanup.processor.ts
import { Job } from 'bullmq'
import { Logger } from '../utils/logger'
import { SupabaseService } from '../services/supabase.service'

export interface CleanupJobData {
  type: 'expired_files' | 'old_sessions' | 'old_notifications' | 'old_jobs'
  olderThanDays?: number
  batchSize?: number
}

export default async function cleanupProcessor(job: Job): Promise<any> {
  const logger = new Logger('CleanupProcessor')
  const supabaseService = new SupabaseService()

  const { type, olderThanDays = 30, batchSize = 100 } = job.data as CleanupJobData

  try {
    logger.info(`Starting cleanup job for type: ${type}`)

    let cleanedCount = 0

    switch (type) {
      case 'expired_files':
        cleanedCount = await cleanupExpiredFiles(supabaseService, olderThanDays, batchSize)
        break
      case 'old_sessions':
        cleanedCount = await cleanupOldSessions(supabaseService, olderThanDays, batchSize)
        break
      case 'old_notifications':
        cleanedCount = await cleanupOldNotifications(supabaseService, olderThanDays, batchSize)
        break
      case 'old_jobs':
        cleanedCount = await cleanupOldJobs(supabaseService, olderThanDays, batchSize)
        break
      default:
        throw new Error(`Unknown cleanup type: ${type}`)
    }

    logger.info(`Cleanup completed for type: ${type}, cleaned ${cleanedCount} items`)

    return {
      success: true,
      type,
      cleanedCount,
    }
  } catch (error) {
    logger.error(`Cleanup failed for type: ${type}`, error)
    throw error
  }
}

async function cleanupExpiredFiles(
  supabaseService: SupabaseService,
  olderThanDays: number,
  batchSize: number
): Promise<number> {
  const cutoffDate = new Date()
  cutoffDate.setDate(cutoffDate.getDate() - olderThanDays)

  let totalCleaned = 0
  let hasMore = true

  while (hasMore) {
    const files = await supabaseService.getExpiredFiles(cutoffDate, batchSize)
    
    if (files.length === 0) {
      hasMore = false
      break
    }

    for (const file of files) {
      await supabaseService.deleteFile(file.id)
      await supabaseService.deleteFromStorage(file.storage_path)
      totalCleaned++
    }
  }

  return totalCleaned
}

async function cleanupOldSessions(
  supabaseService: SupabaseService,
  olderThanDays: number,
  batchSize: number
): Promise<number> {
  const cutoffDate = new Date()
  cutoffDate.setDate(cutoffDate.getDate() - olderThanDays)

  return await supabaseService.deleteOldSessions(cutoffDate, batchSize)
}

async function cleanupOldNotifications(
  supabaseService: SupabaseService,
  olderThanDays: number,
  batchSize: number
): Promise<number> {
  const cutoffDate = new Date()
  cutoffDate.setDate(cutoffDate.getDate() - olderThanDays)

  return await supabaseService.deleteOldNotifications(cutoffDate, batchSize)
}

async function cleanupOldJobs(
  supabaseService: SupabaseService,
  olderThanDays: number,
  batchSize: number
): Promise<number> {
  const cutoffDate = new Date()
  cutoffDate.setDate(cutoffDate.getDate() - olderThanDays)

  return await supabaseService.deleteOldJobs(cutoffDate, batchSize)
}
```

### 4. Queue Scheduler

```typescript
// services/queue-scheduler.service.ts
import { Queue } from 'bullmq'
import { Logger } from '../utils/logger'
import { QueueManager } from './queue-manager.service'

export class QueueScheduler {
  private queueManager: QueueManager
  private logger: Logger
  private scheduledJobs: Map<string, any> = new Map()

  constructor(queueManager: QueueManager) {
    this.queueManager = queueManager
    this.logger = new Logger('QueueScheduler')
  }

  async initialize(): Promise<void> {
    await this.scheduleRecurringJobs()
    this.logger.info('Queue scheduler initialized')
  }

  private async scheduleRecurringJobs(): Promise<void> {
    // Schedule cleanup jobs
    await this.scheduleDailyCleanup()
    
    // Schedule health check jobs
    await this.scheduleHealthChecks()
    
    // Schedule metrics aggregation
    await this.scheduleMetricsAggregation()
    
    // Schedule notification digest
    await this.scheduleNotificationDigest()
  }

  private async scheduleDailyCleanup(): Promise<void> {
    const job = await this.queueManager.addJob(
      'cleanup',
      'daily-cleanup',
      {
        type: 'expired_files',
        olderThanDays: 30,
        batchSize: 100,
      },
      {
        repeat: {
          pattern: '0 2 * * *', // Daily at 2 AM
        },
        priority: 1,
      }
    )

    this.scheduledJobs.set('daily-cleanup-files', job)

    const sessionsJob = await this.queueManager.addJob(
      'cleanup',
      'daily-session-cleanup',
      {
        type: 'old_sessions',
        olderThanDays: 7,
        batchSize: 100,
      },
      {
        repeat: {
          pattern: '0 3 * * *', // Daily at 3 AM
        },
        priority: 1,
      }
    )

    this.scheduledJobs.set('daily-cleanup-sessions', sessionsJob)

    const notificationsJob = await this.queueManager.addJob(
      'cleanup',
      'daily-notification-cleanup',
      {
        type: 'old_notifications',
        olderThanDays: 90,
        batchSize: 100,
      },
      {
        repeat: {
          pattern: '0 4 * * *', // Daily at 4 AM
        },
        priority: 1,
      }
    )

    this.scheduledJobs.set('daily-cleanup-notifications', notificationsJob)
  }

  private async scheduleHealthChecks(): Promise<void> {
    const job = await this.queueManager.addJob(
      'cleanup',
      'health-check',
      {
        type: 'old_jobs',
        olderThanDays: 7,
        batchSize: 50,
      },
      {
        repeat: {
          pattern: '0 */6 * * *', // Every 6 hours
        },
        priority: 10,
      }
    )

    this.scheduledJobs.set('health-check', job)
  }

  private async scheduleMetricsAggregation(): Promise<void> {
    const job = await this.queueManager.addJob(
      'cleanup',
      'metrics-aggregation',
      {
        type: 'old_jobs',
        olderThanDays: 30,
        batchSize: 100,
      },
      {
        repeat: {
          pattern: '0 1 * * *', // Daily at 1 AM
        },
        priority: 5,
      }
    )

    this.scheduledJobs.set('metrics-aggregation', job)
  }

  private async scheduleNotificationDigest(): Promise<void> {
    const job = await this.queueManager.addJob(
      'notification',
      'daily-digest',
      {
        type: 'system',
        title: 'Daily Activity Digest',
        message: 'Here\'s your daily activity summary',
        channels: {
          websocket: true,
          email: true,
          inApp: false,
        },
      },
      {
        repeat: {
          pattern: '0 9 * * *', // Daily at 9 AM
        },
        priority: 3,
      }
    )

    this.scheduledJobs.set('daily-digest', job)
  }

  async getScheduledJobs(): Promise<any[]> {
    const jobs: any[] = []

    for (const [name, job] of this.scheduledJobs) {
      jobs.push({
        name,
        id: job.id,
        data: job.data,
        opts: job.opts,
      })
    }

    return jobs
  }

  async removeScheduledJob(name: string): Promise<boolean> {
    const job = this.scheduledJobs.get(name)
    if (!job) {
      return false
    }

    try {
      await job.remove()
      this.scheduledJobs.delete(name)
      this.logger.info(`Scheduled job ${name} removed`)
      return true
    } catch (error) {
      this.logger.error(`Failed to remove scheduled job ${name}`, error)
      return false
    }
  }

  async updateScheduledJob(name: string, newData: any, newOpts?: any): Promise<boolean> {
    const job = this.scheduledJobs.get(name)
    if (!job) {
      return false
    }

    try {
      // Remove old job
      await job.remove()
      this.scheduledJobs.delete(name)

      // Create new job with updated data
      const newJob = await this.queueManager.addJob(
        job.queueName,
        name,
        { ...job.data, ...newData },
        { ...job.opts, ...newOpts }
      )

      this.scheduledJobs.set(name, newJob)
      this.logger.info(`Scheduled job ${name} updated`)
      return true
    } catch (error) {
      this.logger.error(`Failed to update scheduled job ${name}`, error)
      return false
    }
  }
}
```

### 5. Queue Monitoring and Metrics

```typescript
// services/queue-metrics.service.ts
import { Queue, Worker, Job } from 'bullmq'
import { Logger } from '../utils/logger'

export interface QueueMetrics {
  name: string
  waiting: number
  active: number
  completed: number
  failed: number
  delayed: number
  paused: number
  totalJobs: number
  averageProcessingTime: number
  successRate: number
  errorRate: number
  throughput: number
  workerMetrics: {
    isRunning: boolean
    isPaused: boolean
    concurrency: number
    activeJobs: number
  }
}

export class QueueMetricsService {
  private logger: Logger
  private metricsHistory: Map<string, QueueMetrics[]> = new Map()
  private maxHistorySize = 100

  constructor() {
    this.logger = new Logger('QueueMetricsService')
  }

  async getQueueMetrics(queue: Queue, worker?: Worker): Promise<QueueMetrics> {
    try {
      const counts = await queue.getJobCounts()
      const waiting = counts.waiting || 0
      const active = counts.active || 0
      const completed = counts.completed || 0
      const failed = counts.failed || 0
      const delayed = counts.delayed || 0
      const paused = counts.paused || 0

      const totalJobs = waiting + active + completed + failed + delayed + paused
      const successRate = totalJobs > 0 ? completed / totalJobs : 0
      const errorRate = totalJobs > 0 ? failed / totalJobs : 0

      // Get recent completed jobs for average processing time
      const recentJobs = await queue.getJobs(['completed'], 0, 100, true)
      const averageProcessingTime = this.calculateAverageProcessingTime(recentJobs)

      // Calculate throughput (jobs per minute)
      const throughput = await this.calculateThroughput(queue)

      const metrics: QueueMetrics = {
        name: queue.name,
        waiting,
        active,
        completed,
        failed,
        delayed,
        paused,
        totalJobs,
        averageProcessingTime,
        successRate,
        errorRate,
        throughput,
        workerMetrics: {
          isRunning: worker?.isRunning() || false,
          isPaused: worker?.isPaused() || false,
          concurrency: worker?.opts.concurrency || 0,
          activeJobs: active,
        },
      }

      // Store in history
      this.storeMetricsInHistory(metrics)

      return metrics
    } catch (error) {
      this.logger.error(`Failed to get metrics for queue ${queue.name}`, error)
      throw error
    }
  }

  private calculateAverageProcessingTime(jobs: Job[]): number {
    if (jobs.length === 0) return 0

    const totalTime = jobs.reduce((sum, job) => {
      return sum + (job.processedOn! - job.timestamp)
    }, 0)

    return totalTime / jobs.length
  }

  private async calculateThroughput(queue: Queue): Promise<number> {
    try {
      // Get jobs completed in the last hour
      const oneHourAgo = Date.now() - 3600000
      const recentJobs = await queue.getJobs(['completed'], 0, 1000, true)
      
      const recentCompletedJobs = recentJobs.filter(job => 
        job.processedOn && job.processedOn > oneHourAgo
      )

      return recentCompletedJobs.length // Jobs per hour
    } catch (error) {
      this.logger.error('Failed to calculate throughput', error)
      return 0
    }
  }

  private storeMetricsInHistory(metrics: QueueMetrics): void {
    const history = this.metricsHistory.get(metrics.name) || []
    history.push({ ...metrics, timestamp: Date.now() })

    if (history.length > this.maxHistorySize) {
      history.shift()
    }

    this.metricsHistory.set(metrics.name, history)
  }

  async getMetricsHistory(queueName: string, limit: number = 50): Promise<QueueMetrics[]> {
    const history = this.metricsHistory.get(queueName) || []
    return history.slice(-limit)
  }

  async getAggregatedMetrics(queueName: string, timeRange: '1h' | '24h' | '7d' | '30d'): Promise<any> {
    const history = await this.getMetricsHistory(queueName, 1000)
    
    if (history.length === 0) {
      return null
    }

    const now = Date.now()
    let cutoffTime: number

    switch (timeRange) {
      case '1h':
        cutoffTime = now - 3600000
        break
      case '24h':
        cutoffTime = now - 86400000
        break
      case '7d':
        cutoffTime = now - 604800000
        break
      case '30d':
        cutoffTime = now - 2592000000
        break
      default:
        cutoffTime = now - 3600000
    }

    const filteredHistory = history.filter(m => m.timestamp > cutoffTime)

    if (filteredHistory.length === 0) {
      return null
    }

    return {
      queueName,
      timeRange,
      totalJobs: filteredHistory.reduce((sum, m) => sum + m.totalJobs, 0),
      averageProcessingTime: filteredHistory.reduce((sum, m) => sum + m.averageProcessingTime, 0) / filteredHistory.length,
      averageSuccessRate: filteredHistory.reduce((sum, m) => sum + m.successRate, 0) / filteredHistory.length,
      averageErrorRate: filteredHistory.reduce((sum, m) => sum + m.errorRate, 0) / filteredHistory.length,
      averageThroughput: filteredHistory.reduce((sum, m) => sum + m.throughput, 0) / filteredHistory.length,
      peakActiveJobs: Math.max(...filteredHistory.map(m => m.active)),
      peakWaitingJobs: Math.max(...filteredHistory.map(m => m.waiting)),
      dataPoints: filteredHistory.length,
    }
  }

  async getQueueHealthStatus(queue: Queue, worker?: Worker): Promise<'healthy' | 'warning' | 'critical'> {
    try {
      const metrics = await this.getQueueMetrics(queue, worker)

      // Define health thresholds
      const thresholds = {
        errorRate: { warning: 0.1, critical: 0.2 }, // 10% warning, 20% critical
        averageProcessingTime: { warning: 30000, critical: 60000 }, // 30s warning, 60s critical
        waitingJobs: { warning: 100, critical: 500 }, // 100 warning, 500 critical
        throughput: { warning: 10, critical: 5 }, // 10 jph warning, 5 jph critical
      }

      let score = 0

      // Check error rate
      if (metrics.errorRate > thresholds.errorRate.critical) {
        score += 3
      } else if (metrics.errorRate > thresholds.errorRate.warning) {
        score += 1
      }

      // Check processing time
      if (metrics.averageProcessingTime > thresholds.averageProcessingTime.critical) {
        score += 3
      } else if (metrics.averageProcessingTime > thresholds.averageProcessingTime.warning) {
        score += 1
      }

      // Check waiting jobs
      if (metrics.waiting > thresholds.waitingJobs.critical) {
        score += 3
      } else if (metrics.waiting > thresholds.waitingJobs.warning) {
        score += 1
      }

      // Check throughput
      if (metrics.throughput < thresholds.throughput.critical) {
        score += 3
      } else if (metrics.throughput < thresholds.throughput.warning) {
        score += 1
      }

      // Determine health status
      if (score >= 6) {
        return 'critical'
      } else if (score >= 3) {
        return 'warning'
      } else {
        return 'healthy'
      }
    } catch (error) {
      this.logger.error(`Failed to get health status for queue ${queue.name}`, error)
      return 'critical'
    }
  }

  async generateQueueReport(queueName: string): Promise<string> {
    try {
      const queue = new Queue(queueName)
      const metrics = await this.getQueueMetrics(queue)
      const health = await this.getQueueHealthStatus(queue)

      const report = `
Queue Report: ${queueName}
========================
Health Status: ${health.toUpperCase()}

Current Status:
- Waiting Jobs: ${metrics.waiting}
- Active Jobs: ${metrics.active}
- Completed Jobs: ${metrics.completed}
- Failed Jobs: ${metrics.failed}
- Delayed Jobs: ${metrics.delayed}
- Paused Jobs: ${metrics.paused}

Performance Metrics:
- Total Jobs: ${metrics.totalJobs}
- Average Processing Time: ${metrics.averageProcessingTime.toFixed(2)}ms
- Success Rate: ${(metrics.successRate * 100).toFixed(2)}%
- Error Rate: ${(metrics.errorRate * 100).toFixed(2)}%
- Throughput: ${metrics.throughput.toFixed(2)} jobs/hour

Worker Status:
- Running: ${metrics.workerMetrics.isRunning}
- Paused: ${metrics.workerMetrics.isPaused}
- Concurrency: ${metrics.workerMetrics.concurrency}
- Active Jobs: ${metrics.workerMetrics.activeJobs}

Generated at: ${new Date().toISOString()}
      `.trim()

      await queue.close()
      return report
    } catch (error) {
      this.logger.error(`Failed to generate report for queue ${queueName}`, error)
      return `Failed to generate report for queue ${queueName}: ${error.message}`
    }
  }
}
```

### 6. Redis Configuration and Scaling

```typescript
// config/redis.config.ts
import { Redis } from 'ioredis'

export interface RedisConfig {
  host: string
  port: number
  password?: string
  db: number
  maxRetriesPerRequest: number
  lazyConnect: boolean
  connectTimeout: number
  commandTimeout: number
  enableReadyCheck: boolean
  keepAlive: boolean
  family: number
}

export const redisConfig: RedisConfig = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD,
  db: parseInt(process.env.REDIS_DB || '0'),
  maxRetriesPerRequest: 3,
  lazyConnect: true,
  connectTimeout: 10000,
  commandTimeout: 5000,
  enableReadyCheck: false,
  keepAlive: true,
  family: 4,
}

export const createRedisConnection = (config: RedisConfig = redisConfig): Redis => {
  return new Redis({
    host: config.host,
    port: config.port,
    password: config.password,
    db: config.db,
    maxRetriesPerRequest: config.maxRetriesPerRequest,
    lazyConnect: config.lazyConnect,
    connectTimeout: config.connectTimeout,
    commandTimeout: config.commandTimeout,
    enableReadyCheck: config.enableReadyCheck,
    keepAlive: config.keepAlive,
    family: config.family,
    retryDelayOnFailover: 100,
    enableAutoPipelining: true,
    autoPipeliningIgnoredCommands: ['info'],
  })
}

// Redis cluster configuration for production
export const redisClusterConfig = {
  nodes: [
    { host: process.env.REDIS_CLUSTER_HOST_1 || 'redis-cluster-1', port: 6379 },
    { host: process.env.REDIS_CLUSTER_HOST_2 || 'redis-cluster-2', port: 6379 },
    { host: process.env.REDIS_CLUSTER_HOST_3 || 'redis-cluster-3', port: 6379 },
  ],
  options: {
    redisOptions: {
      password: process.env.REDIS_CLUSTER_PASSWORD,
    },
    scaleReads: 'slave',
    maxRetriesPerRequest: 3,
    retryDelayOnFailover: 100,
  },
}

export const createRedisClusterConnection = () => {
  const { Cluster } = require('ioredis')
  return new Cluster(redisClusterConfig.nodes, redisClusterConfig.options)
}
```

### 7. Queue API Endpoints

```typescript
// controllers/queue.controller.ts
import { Request, Response } from 'express'
import { QueueManager } from '../services/queue-manager.service'
import { QueueMetricsService } from '../services/queue-metrics.service'
import { Logger } from '../utils/logger'

export class QueueController {
  private queueManager: QueueManager
  private metricsService: QueueMetricsService
  private logger: Logger

  constructor() {
    this.queueManager = new QueueManager()
    this.metricsService = new QueueMetricsService()
    this.logger = new Logger('QueueController')
  }

  async getQueueStatus(req: Request, res: Response): Promise<void> {
    try {
      const { queueName } = req.params
      const healthStatus = await this.queueManager.getHealthStatus()

      if (queueName && healthStatus[queueName]) {
        res.json({
          success: true,
          data: healthStatus[queueName],
        })
      } else if (queueName) {
        res.status(404).json({
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: `Queue ${queueName} not found`,
          },
        })
      } else {
        res.json({
          success: true,
          data: healthStatus,
        })
      }
    } catch (error) {
      this.logger.error('Failed to get queue status', error)
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to get queue status',
        },
      })
    }
  }

  async getQueueMetrics(req: Request, res: Response): Promise<void> {
    try {
      const { queueName } = req.params
      const { timeRange } = req.query

      if (queueName) {
        const queue = this.queueManager.getQueue(queueName)
        if (!queue) {
          res.status(404).json({
            success: false,
            error: {
              code: 'NOT_FOUND',
              message: `Queue ${queueName} not found`,
            },
          })
          return
        }

        const worker = this.queueManager.getWorker(queueName)
        const metrics = await this.metricsService.getQueueMetrics(queue, worker)

        res.json({
          success: true,
          data: metrics,
        })
      } else {
        // Get metrics for all queues
        const allMetrics: any = {}
        const healthStatus = await this.queueManager.getHealthStatus()

        for (const queueName of Object.keys(healthStatus)) {
          const queue = this.queueManager.getQueue(queueName)
          const worker = this.queueManager.getWorker(queueName)
          allMetrics[queueName] = await this.metricsService.getQueueMetrics(queue, worker)
        }

        res.json({
          success: true,
          data: allMetrics,
        })
      }
    } catch (error) {
      this.logger.error('Failed to get queue metrics', error)
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to get queue metrics',
        },
      })
    }
  }

  async getQueueHealth(req: Request, res: Response): Promise<void> {
    try {
      const { queueName } = req.params

      if (queueName) {
        const queue = this.queueManager.getQueue(queueName)
        if (!queue) {
          res.status(404).json({
            success: false,
            error: