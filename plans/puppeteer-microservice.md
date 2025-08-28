# AI Resume Builder MVP V1 - Puppeteer Microservice Architecture

## Overview

This document outlines the architecture and implementation details for the Puppeteer microservice responsible for generating high-quality PDF resumes from HTML/CSS templates. The microservice is designed to be scalable, performant, and reliable, handling the conversion of resume data into professional PDF documents.

## Architecture Overview

```mermaid
graph TB
    subgraph "Puppeteer Microservice"
        API[API Gateway]
        BM[Browser Manager]
        PM[Page Manager]
        RG[Renderer Generator]
        QC[Quality Controller]
        CM[Cache Manager]
        MT[Metrics Tracker]
    end
    
    subgraph "Browser Pool"
        B1[Browser Instance 1]
        B2[Browser Instance 2]
        B3[Browser Instance 3]
    end
    
    subgraph "External Services"
        QUEUE[Job Queue]
        STORAGE[Supabase Storage]
        METRICS[Monitoring Service]
    end
    
    API --> BM
    BM --> PM
    PM --> RG
    RG --> QC
    QC --> CM
    CM --> MT
    BM --> B1
    BM --> B2
    BM --> B3
    API --> QUEUE
    QC --> STORAGE
    MT --> METRICS
```

## Core Components

### 1. API Gateway

The API Gateway handles incoming requests and orchestrates the PDF generation process.

```typescript
// services/api-gateway.service.ts
import { Elysia } from 'elysia'
import { QueueService } from './queue.service'
import { BrowserManager } from './browser-manager.service'
import { MetricsTracker } from './metrics-tracker.service'

export class APIGateway {
  private app: Elysia
  private queueService: QueueService
  private browserManager: BrowserManager
  private metrics: MetricsTracker

  constructor() {
    this.app = new Elysia()
    this.queueService = new QueueService()
    this.browserManager = new BrowserManager()
    this.metrics = new MetricsTracker()
    this.setupRoutes()
  }

  private setupRoutes() {
    this.app
      .post('/generate', async ({ body }) => {
        const startTime = Date.now()
        
        try {
          const result = await this.handleGenerationRequest(body)
          
          this.metrics.recordRequest('generate', 'success', Date.now() - startTime)
          return { success: true, data: result }
        } catch (error) {
          this.metrics.recordRequest('generate', 'error', Date.now() - startTime)
          return { success: false, error: error.message }
        }
      })
      .get('/health', async () => {
        const health = await this.getHealthStatus()
        return { success: true, data: health }
      })
      .get('/metrics', async () => {
        const metrics = await this.metrics.getMetrics()
        return { success: true, data: metrics }
      })
  }

  private async handleGenerationRequest(request: any) {
    const { resumeId, templateId, content, options } = request
    
    // Validate request
    this.validateGenerationRequest(request)
    
    // Get browser instance
    const browser = await this.browserManager.getBrowser()
    
    // Generate PDF
    const result = await this.generatePDF(browser, {
      resumeId,
      templateId,
      content,
      options,
    })
    
    // Store result
    await this.storeGeneratedFile(result)
    
    return {
      fileId: result.fileId,
      fileUrl: result.fileUrl,
      fileSize: result.fileSize,
      generationTime: result.generationTime,
    }
  }

  private validateGenerationRequest(request: any) {
    const required = ['resumeId', 'templateId', 'content']
    const missing = required.filter(field => !request[field])
    
    if (missing.length > 0) {
      throw new Error(`Missing required fields: ${missing.join(', ')}`)
    }
  }

  private async generatePDF(browser: any, params: any) {
    const page = await browser.newPage()
    
    try {
      const startTime = Date.now()
      
      // Set viewport
      await page.setViewport({
        width: 1200,
        height: 1600,
        deviceScaleFactor: 2,
      })
      
      // Generate HTML content
      const html = await this.generateHTML(params)
      
      // Set content
      await page.setContent(html, {
        waitUntil: 'networkidle0',
        timeout: 30000,
      })
      
      // Generate PDF
      const pdfBuffer = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: {
          top: '20mm',
          right: '20mm',
          bottom: '20mm',
          left: '20mm',
        },
        preferCSSPageSize: true,
      })
      
      const generationTime = Date.now() - startTime
      
      return {
        pdfBuffer,
        fileId: this.generateFileId(),
        fileSize: pdfBuffer.length,
        generationTime,
      }
    } finally {
      await page.close()
    }
  }

  private async storeGeneratedFile(result: any) {
    // Implementation for storing file in Supabase Storage
    // This will be covered in the storage integration section
  }

  private generateFileId(): string {
    return `resume_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  private async getHealthStatus() {
    const browserHealth = await this.browserManager.getHealth()
    const queueHealth = await this.queueService.getHealth()
    
    return {
      status: 'healthy',
      browser: browserHealth,
      queue: queueHealth,
      timestamp: new Date().toISOString(),
    }
  }

  public start(port: number = 3001) {
    this.app.listen(port)
    console.log(`Puppeteer microservice started on port ${port}`)
  }
}
```

### 2. Browser Manager

The Browser Manager manages a pool of Chrome browser instances for efficient PDF generation.

```typescript
// services/browser-manager.service.ts
import puppeteer from 'puppeteer'
import { MetricsTracker } from './metrics-tracker.service'

export class BrowserManager {
  private browsers: puppeteer.Browser[] = []
  private availableBrowsers: puppeteer.Browser[] = []
  private maxBrowsers: number = 3
  private metrics: MetricsTracker
  private initializationPromises: Map<puppeteer.Browser, Promise<void>> = new Map()

  constructor() {
    this.metrics = new MetricsTracker()
    this.initializeBrowserPool()
  }

  private async initializeBrowserPool() {
    for (let i = 0; i < this.maxBrowsers; i++) {
      this.createBrowser()
    }
  }

  private async createBrowser() {
    try {
      const browser = await puppeteer.launch({
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--no-first-run',
          '--no-zygote',
          '--disable-gpu',
          '--disable-features=site-per-process',
          '--disable-extensions',
          '--disable-plugins',
          '--disable-images',
          '--disable-javascript-harmony-promises',
          '--disable-javascript-harmony-shipping',
          '--disable-web-security',
          '--disable-features=VizDisplayCompositor',
        ],
        ignoreDefaultArgs: ['--disable-extensions'],
        timeout: 30000,
      })

      this.browsers.push(browser)
      this.availableBrowsers.push(browser)
      
      // Setup browser event handlers
      this.setupBrowserEventHandlers(browser)
      
      this.metrics.recordBrowserCreated()
      
      console.log(`Browser instance created. Total: ${this.browsers.length}`)
    } catch (error) {
      console.error('Failed to create browser instance:', error)
      this.metrics.recordBrowserError('creation_failed')
    }
  }

  private setupBrowserEventHandlers(browser: puppeteer.Browser) {
    browser.on('disconnected', () => {
      this.handleBrowserDisconnection(browser)
    })

    browser.on('targetcreated', () => {
      this.metrics.recordTargetCreated()
    })

    browser.on('targetdestroyed', () => {
      this.metrics.recordTargetDestroyed()
    })
  }

  private async handleBrowserDisconnection(browser: puppeteer.Browser) {
    console.log('Browser disconnected, attempting to recreate...')
    
    // Remove from pools
    this.browsers = this.browsers.filter(b => b !== browser)
    this.availableBrowsers = this.availableBrowsers.filter(b => b !== browser)
    
    this.metrics.recordBrowserDisconnected()
    
    // Create new browser to replace disconnected one
    this.createBrowser()
  }

  async getBrowser(): Promise<puppeteer.Browser> {
    if (this.availableBrowsers.length === 0) {
      if (this.browsers.length < this.maxBrowsers) {
        await this.createBrowser()
      } else {
        // Wait for a browser to become available
        await this.waitForAvailableBrowser()
      }
    }

    const browser = this.availableBrowsers.pop()!
    
    // Check if browser is still connected
    if (browser.process() && !browser.process().killed) {
      return browser
    } else {
      // Browser is dead, remove it and try again
      this.browsers = this.browsers.filter(b => b !== browser)
      return this.getBrowser()
    }
  }

  private async waitForAvailableBrowser(): Promise<void> {
    return new Promise((resolve) => {
      const checkInterval = setInterval(() => {
        if (this.availableBrowsers.length > 0) {
          clearInterval(checkInterval)
          resolve()
        }
      }, 100)
    })
  }

  async releaseBrowser(browser: puppeteer.Browser) {
    if (this.browsers.includes(browser)) {
      this.availableBrowsers.push(browser)
      this.metrics.recordBrowserReleased()
    }
  }

  async getHealth() {
    const connectedBrowsers = this.browsers.filter(
      browser => browser.process() && !browser.process().killed
    )

    return {
      total: this.browsers.length,
      available: this.availableBrowsers.length,
      connected: connectedBrowsers.length,
      healthy: connectedBrowsers.length >= Math.min(2, this.maxBrowsers),
    }
  }

  async cleanup() {
    console.log('Cleaning up browser instances...')
    
    const closePromises = this.browsers.map(async (browser) => {
      try {
        await browser.close()
      } catch (error) {
        console.error('Error closing browser:', error)
      }
    })

    await Promise.all(closePromises)
    
    this.browsers = []
    this.availableBrowsers = []
    
    console.log('Browser cleanup completed')
  }
}
```

### 3. Page Manager

The Page Manager handles browser page operations and optimizations.

```typescript
// services/page-manager.service.ts
import puppeteer from 'puppeteer'
import { MetricsTracker } from './metrics-tracker.service'

export class PageManager {
  private metrics: MetricsTracker

  constructor() {
    this.metrics = new MetricsTracker()
  }

  async createOptimizedPage(browser: puppeteer.Browser): Promise<puppeteer.Page> {
    const page = await browser.newPage()
    
    // Setup page event handlers
    this.setupPageEventHandlers(page)
    
    // Set page settings
    await this.configurePageSettings(page)
    
    // Block unnecessary resources
    await this.blockUnnecessaryResources(page)
    
    this.metrics.recordPageCreated()
    
    return page
  }

  private setupPageEventHandlers(page: puppeteer.Page) {
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        console.error('Page console error:', msg.text())
        this.metrics.recordPageError('console_error')
      }
    })

    page.on('pageerror', (error) => {
      console.error('Page error:', error.message)
      this.metrics.recordPageError('page_error')
    })

    page.on('requestfailed', (request) => {
      console.error('Request failed:', request.url(), request.failure()?.errorText)
      this.metrics.recordPageError('request_failed')
    })
  }

  private async configurePageSettings(page: puppeteer.Page) {
    // Set viewport
    await page.setViewport({
      width: 1200,
      height: 1600,
      deviceScaleFactor: 2,
    })

    // Set user agent
    await page.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
    )

    // Set timezone
    await page.emulateTimezone('UTC')

    // Disable animations
    await page.evaluateOnNewDocument(() => {
      ;(window as any).disableAnimations = true
    })
  }

  private async blockUnnecessaryResources(page: puppeteer.Page) {
    await page.setRequestInterception(true)

    page.on('request', (request) => {
      const resourceType = request.resourceType()
      const url = request.url()

      // Block unnecessary resources
      const blockedTypes = ['image', 'media', 'font', 'websocket']
      const blockedPatterns = [
        'google-analytics.com',
        'doubleclick.net',
        'facebook.com',
        'twitter.com',
        'linkedin.com',
      ]

      if (
        blockedTypes.includes(resourceType) ||
        blockedPatterns.some(pattern => url.includes(pattern))
      ) {
        request.abort()
        this.metrics.recordBlockedRequest(resourceType)
      } else {
        request.continue()
      }
    })
  }

  async waitForPageReady(page: puppeteer.Page, timeout: number = 30000): Promise<void> {
    try {
      await Promise.race([
        page.waitForNavigation({ waitUntil: 'networkidle0', timeout }),
        page.waitForFunction(
          () => document.readyState === 'complete',
          { timeout }
        ),
      ])
    } catch (error) {
      console.warn('Page ready timeout:', error)
      this.metrics.recordPageError('ready_timeout')
    }
  }

  async evaluateScript<T>(page: puppeteer.Page, script: string): Promise<T> {
    try {
      return await page.evaluate(script)
    } catch (error) {
      console.error('Script evaluation failed:', error)
      this.metrics.recordPageError('script_evaluation_failed')
      throw error
    }
  }

  async getMetrics(page: puppeteer.Page): Promise<any> {
    return await page.evaluate(() => ({
      memory: (performance as any).memory,
      timing: performance.timing,
      navigation: performance.getEntriesByType('navigation')[0],
    }))
  }
}
```

### 4. Renderer Generator

The Renderer Generator handles the actual PDF generation from HTML/CSS content.

```typescript
// services/renderer-generator.service.ts
import puppeteer from 'puppeteer'
import { TemplateService } from './template.service'
import { MetricsTracker } from './metrics-tracker.service'

export class RendererGenerator {
  private templateService: TemplateService
  private metrics: MetricsTracker

  constructor() {
    this.templateService = new TemplateService()
    this.metrics = new MetricsTracker()
  }

  async generatePDF(
    page: puppeteer.Page,
    params: {
      resumeId: string
      templateId: string
      content: any
      options: any
    }
  ): Promise<{ pdfBuffer: Buffer; generationTime: number }> {
    const startTime = Date.now()
    
    try {
      // Get template
      const template = await this.templateService.getTemplate(params.templateId)
      
      // Generate HTML
      const html = await this.generateHTML(template, params.content)
      
      // Set page content
      await page.setContent(html, {
        waitUntil: 'networkidle0',
        timeout: 30000,
      })
      
      // Apply custom styles
      await this.applyCustomStyles(page, template, params.options)
      
      // Optimize for PDF
      await this.optimizeForPDF(page)
      
      // Generate PDF
      const pdfBuffer = await this.generatePDFFromPage(page, params.options)
      
      const generationTime = Date.now() - startTime
      
      this.metrics.recordPDFGeneration(generationTime, pdfBuffer.length)
      
      return { pdfBuffer, generationTime }
    } catch (error) {
      this.metrics.recordGenerationError(error.message)
      throw error
    }
  }

  private async generateHTML(template: any, content: any): Promise<string> {
    const { template_html, template_css, template_variables } = template
    
    // Replace template variables with actual content
    let html = template_html
    
    // Process personal information
    if (content.personal_info) {
      html = this.replaceVariables(html, content.personal_info, 'personal_info')
    }
    
    // Process sections
    if (content.sections && Array.isArray(content.sections)) {
      html = this.processSections(html, content.sections)
    }
    
    // Add CSS
    html = html.replace('</head>', `<style>${template_css}</style></head>`)
    
    return html
  }

  private replaceVariables(html: string, data: any, prefix: string = ''): string {
    Object.entries(data).forEach(([key, value]) => {
      const variableName = prefix ? `${prefix}.${key}` : key
      const placeholder = `{{${variableName}}}`
      
      if (typeof value === 'object' && value !== null) {
        html = this.replaceVariables(html, value, variableName)
      } else {
        html = html.replace(new RegExp(placeholder, 'g'), String(value))
      }
    })
    
    return html
  }

  private processSections(html: string, sections: any[]): string {
    let processedHTML = html
    
    sections.forEach(section => {
      const sectionPlaceholder = `{{sections.${section.type}}}`
      const sectionHTML = this.generateSectionHTML(section)
      
      processedHTML = processedHTML.replace(sectionPlaceholder, sectionHTML)
    })
    
    return processedHTML
  }

  private generateSectionHTML(section: any): string {
    // This is a simplified version - in practice, you'd have more sophisticated
    // section generation logic based on the section type and template
    return `
      <div class="section ${section.type}">
        <h2 class="section-title">${section.title}</h2>
        <div class="section-content">
          ${this.generateSectionContent(section)}
        </div>
      </div>
    `
  }

  private generateSectionContent(section: any): string {
    if (section.type === 'experience' && section.items) {
      return section.items.map((item: any) => `
        <div class="experience-item">
          <h3>${item.position} at ${item.company}</h3>
          <p class="duration">${item.start_date} - ${item.end_date}</p>
          <p class="description">${item.description}</p>
          ${item.achievements ? `
            <ul class="achievements">
              ${item.achievements.map((achievement: string) => `
                <li>${achievement}</li>
              `).join('')}
            </ul>
          ` : ''}
        </div>
      `).join('')
    }
    
    // Add more section types as needed
    return `<p>${JSON.stringify(section.content)}</p>`
  }

  private async applyCustomStyles(
    page: puppeteer.Page,
    template: any,
    options: any
  ): Promise<void> {
    const customStyles = this.generateCustomStyles(template, options)
    
    await page.evaluate((styles) => {
      const styleElement = document.createElement('style')
      styleElement.textContent = styles
      document.head.appendChild(styleElement)
    }, customStyles)
  }

  private generateCustomStyles(template: any, options: any): string {
    const { style_properties } = template
    const { colors, fonts, spacing } = options
    
    return `
      :root {
        ${colors ? `
          --primary-color: ${colors.primary || style_properties?.colors?.primary || '#000000'};
          --secondary-color: ${colors.secondary || style_properties?.colors?.secondary || '#666666'};
          --accent-color: ${colors.accent || style_properties?.colors?.accent || '#3b82f6'};
        ` : ''}
        
        ${fonts ? `
          --font-family: ${fonts.family || style_properties?.fonts?.family || 'Arial, sans-serif'};
          --font-size: ${fonts.size || style_properties?.fonts?.size || '14px'};
          --heading-font-size: ${fonts.headingSize || style_properties?.fonts?.headingSize || '24px'};
        ` : ''}
        
        ${spacing ? `
          --line-height: ${spacing.lineHeight || style_properties?.spacing?.lineHeight || '1.5'};
          --section-spacing: ${spacing.section || style_properties?.spacing?.section || '20px'};
          --paragraph-spacing: ${spacing.paragraph || style_properties?.spacing?.paragraph || '12px'};
        ` : ''}
      }
      
      body {
        font-family: var(--font-family);
        font-size: var(--font-size);
        line-height: var(--line-height);
        color: var(--primary-color);
      }
      
      h1, h2, h3 {
        color: var(--primary-color);
        font-weight: bold;
      }
      
      h1 { font-size: calc(var(--heading-font-size) * 1.2); }
      h2 { font-size: var(--heading-font-size); }
      h3 { font-size: calc(var(--heading-font-size) * 0.8); }
      
      .section {
        margin-bottom: var(--section-spacing);
      }
      
      .section-title {
        color: var(--accent-color);
        border-bottom: 2px solid var(--accent-color);
        padding-bottom: 5px;
        margin-bottom: var(--paragraph-spacing);
      }
      
      .experience-item {
        margin-bottom: var(--paragraph-spacing);
      }
      
      .duration {
        color: var(--secondary-color);
        font-style: italic;
        margin-bottom: 5px;
      }
      
      .achievements {
        margin-top: 5px;
        padding-left: 20px;
      }
      
      .achievements li {
        margin-bottom: 3px;
      }
      
      @media print {
        body {
          -webkit-print-color-adjust: exact;
          color-adjust: exact;
        }
        
        .section {
          page-break-inside: avoid;
        }
      }
    `
  }

  private async optimizeForPDF(page: puppeteer.Page): Promise<void> {
    await page.evaluate(() => {
      // Remove any elements that shouldn't be in PDF
      const elementsToRemove = document.querySelectorAll(
        'script, noscript, iframe, video, audio'
      )
      elementsToRemove.forEach(el => el.remove())
      
      // Ensure all images are loaded
      const images = document.querySelectorAll('img')
      images.forEach(img => {
        if (!img.complete) {
          img.src = img.src // Trigger reload
        }
      })
    })
  }

  private async generatePDFFromPage(
    page: puppeteer.Page,
    options: any
  ): Promise<Buffer> {
    const pdfOptions: puppeteer.PDFOptions = {
      format: 'A4',
      printBackground: true,
      margin: {
        top: options.marginTop || '20mm',
        right: options.marginRight || '20mm',
        bottom: options.marginBottom || '20mm',
        left: options.marginLeft || '20mm',
      },
      preferCSSPageSize: true,
      displayHeaderFooter: options.displayHeaderFooter || false,
      headerTemplate: options.headerTemplate || '',
      footerTemplate: options.footerTemplate || '',
      scale: options.scale || 1,
    }

    return await page.pdf(pdfOptions)
  }
}
```

### 5. Quality Controller

The Quality Controller ensures the generated PDFs meet quality standards.

```typescript
// services/quality-controller.service.ts
import { MetricsTracker } from './metrics-tracker.service'

export class QualityController {
  private metrics: MetricsTracker
  private qualityThresholds = {
    minFileSize: 1024, // 1KB
    maxFileSize: 10485760, // 10MB
    maxGenerationTime: 60000, // 60 seconds
    requiredTextElements: ['h1', 'h2', 'p'],
    maxBlankPages: 0,
  }

  constructor() {
    this.metrics = new MetricsTracker()
  }

  async validatePDF(
    pdfBuffer: Buffer,
    generationTime: number,
    metadata: any
  ): Promise<{ valid: boolean; issues: string[] }> {
    const issues: string[] = []

    // Check file size
    if (pdfBuffer.length < this.qualityThresholds.minFileSize) {
      issues.push('PDF file size is too small')
    }

    if (pdfBuffer.length > this.qualityThresholds.maxFileSize) {
      issues.push('PDF file size exceeds maximum limit')
    }

    // Check generation time
    if (generationTime > this.qualityThresholds.maxGenerationTime) {
      issues.push('PDF generation took too long')
    }

    // Check metadata
    if (metadata) {
      await this.validateMetadata(metadata, issues)
    }

    // Validate PDF content (simplified - in practice, you'd use a PDF parsing library)
    await this.validatePDFContent(pdfBuffer, issues)

    const valid = issues.length === 0
    
    if (!valid) {
      this.metrics.recordQualityFailure(issues)
    } else {
      this.metrics.recordQualitySuccess()
    }

    return { valid, issues }
  }

  private async validateMetadata(metadata: any, issues: string[]): Promise<void> {
    if (!metadata.title) {
      issues.push('PDF title is missing')
    }

    if (!metadata.author) {
      issues.push('PDF author is missing')
    }

    if (!metadata.subject) {
      issues.push('PDF subject is missing')
    }

    if (!metadata.creator) {
      issues.push('PDF creator is missing')
    }
  }

  private async validatePDFContent(pdfBuffer: Buffer, issues: string[]): Promise<void> {
    // This is a simplified validation
    // In practice, you'd use a library like pdf-parse to analyze the PDF content
    
    // Check if PDF is not empty
    if (pdfBuffer.length === 0) {
      issues.push('PDF is empty')
      return
    }

    // Check for PDF signature
    if (!pdfBuffer.toString('latin1').includes('%PDF')) {
      issues.push('Invalid PDF format')
    }

    // Additional content validation would go here
    // - Check for text content
    // - Check for proper structure
    // - Check for required sections
  }

  async optimizePDF(pdfBuffer: Buffer): Promise<Buffer> {
    // This is a placeholder for PDF optimization
    // In practice, you'd use a library like ghostscript or pdf-lib
    
    // For now, just return the original buffer
    // In a real implementation, you would:
    // 1. Compress images
    // 2. Optimize fonts
    // 3. Remove unnecessary metadata
    // 4. Compress the PDF structure
    
    return pdfBuffer
  }

  async generateMetadata(params: any): Promise<any> {
    return {
      Title: params.title || 'Resume',
      Author: params.author || 'AI Resume Builder',
      Subject: params.subject || 'Professional Resume',
      Creator: 'AI Resume Builder',
      Producer: 'Puppeteer PDF Generator',
      CreationDate: new Date().toISOString(),
      Keywords: params.keywords || 'resume, CV, professional',
    }
  }

  getQualityReport(): any {
    return {
      thresholds: this.qualityThresholds,
      metrics: this.metrics.getQualityMetrics(),
    }
  }
}
```

### 6. Cache Manager

The Cache Manager handles caching of templates and generated PDFs for performance optimization.

```typescript
// services/cache-manager.service.ts
import { MetricsTracker } from './metrics-tracker.service'

interface CacheEntry<T> {
  data: T
  timestamp: number
  expiresAt: number
  accessCount: number
}

export class CacheManager {
  private cache = new Map<string, CacheEntry<any>>()
  private metrics: MetricsTracker
  private defaultTTL = 3600000 // 1 hour in milliseconds
  private maxCacheSize = 100 // Maximum number of entries

  constructor() {
    this.metrics = new MetricsTracker()
    this.startCleanupInterval()
  }

  private startCleanupInterval(): void {
    // Clean up expired entries every 5 minutes
    setInterval(() => {
      this.cleanupExpiredEntries()
    }, 300000)
  }

  async get<T>(key: string): Promise<T | null> {
    const entry = this.cache.get(key)
    
    if (!entry) {
      this.metrics.recordCacheMiss()
      return null
    }

    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key)
      this.metrics.recordCacheMiss()
      return null
    }

    // Update access count
    entry.accessCount++
    this.metrics.recordCacheHit()
    
    return entry.data
  }

  async set<T>(
    key: string,
    data: T,
    ttl: number = this.defaultTTL
  ): Promise<void> {
    // Check if we need to evict entries
    if (this.cache.size >= this.maxCacheSize) {
      this.evictLeastUsedEntry()
    }

    const entry: CacheEntry<T> = {
      data,
      timestamp: Date.now(),
      expiresAt: Date.now() + ttl,
      accessCount: 1,
    }

    this.cache.set(key, entry)
    this.metrics.recordCacheSet()
  }

  async delete(key: string): Promise<boolean> {
    const deleted = this.cache.delete(key)
    if (deleted) {
      this.metrics.recordCacheDelete()
    }
    return deleted
  }

  async clear(): Promise<void> {
    this.cache.clear()
    this.metrics.recordCacheClear()
  }

  private cleanupExpiredEntries(): void {
    const now = Date.now()
    let deletedCount = 0

    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.cache.delete(key)
        deletedCount++
      }
    }

    if (deletedCount > 0) {
      this.metrics.recordCacheCleanup(deletedCount)
    }
  }

  private evictLeastUsedEntry(): void {
    let leastUsedKey: string | null = null
    let leastUsedCount = Infinity

    for (const [key, entry] of this.cache.entries()) {
      if (entry.accessCount < leastUsedCount) {
        leastUsedCount = entry.accessCount
        leastUsedKey = key
      }
    }

    if (leastUsedKey) {
      this.cache.delete(leastUsedKey)
      this.metrics.recordCacheEviction()
    }
  }

  getCacheStats(): any {
    const now = Date.now()
    let expiredCount = 0
    let totalAccessCount = 0

    for (const entry of this.cache.values()) {
      if (now > entry.expiresAt) {
        expiredCount++
      }
      totalAccessCount += entry.accessCount
    }

    return {
      size: this.cache.size,
      expiredCount,
      totalAccessCount,
      averageAccessCount: this.cache.size > 0 ? totalAccessCount / this.cache.size : 0,
      maxCacheSize: this.maxCacheSize,
      defaultTTL: this.defaultTTL,
    }
  }
}
```

### 7. Metrics Tracker

The Metrics Tracker collects and reports performance metrics for the microservice.

```typescript
// services/metrics-tracker.service.ts

interface MetricsData {
  requests: {
    total: number
    success: number
    error: number
    averageTime: number
  }
  browsers: {
    created: number
    disconnected: number
    errors: number
  }
  pages: {
    created: number
    errors: {
      console_error: number
      page_error: number
      request_failed: number
      ready_timeout: number
      script_evaluation_failed: number
    }
  }
  pdf: {
    generated: number
    errors: number
    averageGenerationTime: number
    averageFileSize: number
  }
  quality: {
    success: number
    failures: number
    issues: string[]
  }
  cache: {
    hits: number
    misses: number
    sets: number
    deletes: number
    clears: number
    cleanups: number
    evictions: number
  }
}

export class MetricsTracker {
  private metrics: MetricsData = {
    requests: { total: 0, success: 0, error: 0, averageTime: 0 },
    browsers: { created: 0, disconnected: 0, errors: 0 },
    pages: {
      created: 0,
      errors: {
        console_error: 0,
        page_error: 0,
        request_failed: 0,
        ready_timeout: 0,
        script_evaluation_failed: 0,
      },
    },
    pdf: { generated: 0, errors: 0, averageGenerationTime: 0, averageFileSize: 0 },
    quality: { success: 0, failures: 0, issues: [] },
    cache: {
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0,
      clears: 0,
      cleanups: 0,
      evictions: 0,
    },
  }

  private requestTimes: number[] = []
  private generationTimes: number[] = []
  private fileSizes: number[] = []

  // Request metrics
  recordRequest(type: string, status: 'success' | 'error', time: number): void {
    this.metrics.requests.total++
    this.metrics.requests[status]++
    this.requestTimes.push(time)
    
    // Keep only last 100 request times for average calculation
    if (this.requestTimes.length > 100) {
      this.requestTimes.shift()
    }
    
    this.updateAverageRequestTime()
  }

  private updateAverageRequestTime(): void {
    if (this.requestTimes.length > 0) {
      const sum = this.requestTimes.reduce((a, b) => a + b, 0)
      this.metrics.requests.averageTime = sum / this.requestTimes.length
    }
  }

  // Browser metrics
  recordBrowserCreated(): void {
    this.metrics.browsers.created++
  }

  recordBrowserDisconnected(): void {
    this.metrics.browsers.disconnected++
  }

  recordBrowserError(errorType: string): void {
    this.metrics.browsers.errors++
  }

  // Page metrics
  recordPageCreated(): void {
    this.metrics.pages.created++
  }

  recordPageError(errorType: keyof MetricsData['pages']['errors']): void {
    this.metrics.pages.errors[errorType]++
  }

  recordTargetCreated(): void {
    // Track if needed
  }

  recordTargetDestroyed(): void {
    // Track if needed
  }

  recordBlockedRequest(resourceType: string): void {
    // Track if needed
  }

  // PDF generation metrics
  recordPDFGeneration(time: number, fileSize: number): void {
    this.metrics.pdf.generated++
    this.generationTimes.push(time)
    this.fileSizes.push(fileSize)
    
    // Keep only last 100 entries for average calculation
    if (this.generationTimes.length > 100) {
      this.generationTimes.shift()
      this.fileSizes.shift()
    }
    
    this.updateAveragePDFMetrics()
  }

  private updateAveragePDFMetrics(): void {
    if (this.generationTimes.length > 0) {
      const timeSum = this.generationTimes.reduce((a, b) => a + b, 0)
      this.metrics.pdf.averageGenerationTime = timeSum / this.generationTimes.length
      
      const sizeSum = this.fileSizes.reduce((a, b) => a + b, 0)
      this.metrics.pdf.averageFileSize = sizeSum / this.fileSizes.length
    }
  }

  recordGenerationError(error: string): void {
    this.metrics.pdf.errors++
  }

  // Quality metrics
  recordQualitySuccess(): void {
    this.metrics.quality.success++
  }

  recordQualityFailure(issues: string[]): void {
    this.metrics.quality.failures++
    this.metrics.quality.issues.push(...issues)
  }

  // Cache metrics
  recordCacheHit(): void {
    this.metrics.cache.hits++
  }

  recordCacheMiss(): void {
    this.metrics.cache.misses++
  }

  recordCacheSet(): void {
    this.metrics.cache.sets++
  }

  recordCacheDelete(): void {
    this.metrics.cache.deletes++
  }

  recordCacheClear(): void {
    this.metrics.cache.clears++
  }

  recordCacheCleanup(deletedCount: number): void {
    this.metrics.cache.cleanups++
  }

  recordCacheEviction(): void {
    this.metrics.cache.evictions++
  }

  recordBrowserReleased(): void {
    // Track if needed
  }

  // Public methods
  getMetrics(): MetricsData {
    return { ...this.metrics }
  }

  getQualityMetrics(): any {
    return {
      success: this.metrics.quality.success,
      failures: this.metrics.quality.failures,
      successRate: this.metrics.quality.success / 
        (this.metrics.quality.success + this.metrics.quality.failures) || 0,
      recentIssues: this.metrics.quality.issues.slice(-10),
    }
  }

  reset(): void {
    this.metrics = {
      requests: { total: 0, success: 0, error: 0, averageTime: 0 },
      browsers: { created: 0, disconnected: 0, errors: 0 },
      pages: {
        created: 0,
        errors: {
          console_error: 0,
          page_error: 0,
          request_failed: 0,
          ready_timeout: 0,
          script_evaluation_failed: 0,
        },
      },
      pdf: { generated: 0, errors: 0, averageGenerationTime: 0, averageFileSize: 0 },
      quality: { success: 0, failures: 0, issues: [] },
      cache: {
        hits: 0,
        misses: 0,
        sets: 0,
        deletes: 0,
        clears: 0,
        cleanups: 0,
        evictions: 0,
      },
    }
    this.requestTimes = []
    this.generationTimes = []
    this.fileSizes = []
  }
}
```

## Integration with Job Queue

The Puppeteer microservice integrates with the BullMQ job queue system to process PDF generation requests asynchronously.

```typescript
// services/queue.service.ts
import { Queue, Worker, Job } from 'bullmq'
import { Redis } from 'ioredis'
import { APIGateway } from './api-gateway.service'
import { MetricsTracker } from './metrics-tracker.service'

export class QueueService {
  private queue: Queue
  private worker: Worker
  private redis: Redis
  private apiGateway: APIGateway
  private metrics: MetricsTracker

  constructor() {
    this.redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD,
    })

    this.apiGateway = new APIGateway()
    this.metrics = new MetricsTracker()
    
    this.setupQueue()
    this.setupWorker()
  }

  private setupQueue(): void {
    this.queue = new Queue('resume-generation', {
      connection: this.redis,
      defaultJobOptions: {
        removeOnComplete: 10,
        removeOnFail: 5,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
      },
    })
  }

  private setupWorker(): void {
    this.worker = new Worker(
      'resume-generation',
      async (job: Job) => {
        return await this.processJob(job)
      },
      {
        connection: this.redis,
        concurrency: 3, // Process 3 jobs concurrently
      }
    )

    this.worker.on('completed', (job: Job, result: any) => {
      console.log(`Job ${job.id} completed with result:`, result)
      this.metrics.recordJobCompletion('success')
    })

    this.worker.on('failed', (job: Job, error: Error) => {
      console.error(`Job ${job.id} failed with error:`, error)
      this.metrics.recordJobCompletion('error')
    })

    this.worker.on('progress', (job: Job, progress: number) => {
      console.log(`Job ${job.id} progress: ${progress}%`)
    })
  }

  private async processJob(job: Job): Promise<any> {
    const { resumeId, templateId, content, options } = job.data

    try {
      // Update job progress
      await job.updateProgress(10)

      // Get browser instance
      const browser = await this.apiGateway['browserManager'].getBrowser()
      
      await job.updateProgress(20)

      // Create page
      const page = await browser.newPage()
      
      await job.updateProgress(30)

      // Generate PDF
      const result = await this.apiGateway['rendererGenerator'].generatePDF(page, {
        resumeId,
        templateId,
        content,
        options,
      })
      
      await job.updateProgress(80)

      // Validate PDF
      const validation = await this.apiGateway['qualityController'].validatePDF(
        result.pdfBuffer,
        result.generationTime,
        { resumeId, templateId }
      )
      
      if (!validation.valid) {
        throw new Error(`PDF validation failed: ${validation.issues.join(', ')}`)
      }
      
      await job.updateProgress(90)

      // Store file
      const fileUrl = await this.storeGeneratedFile(result.pdfBuffer, {
        resumeId,
        templateId,
        fileName: `resume_${resumeId}_${Date.now()}.pdf`,
      })
      
      await job.updateProgress(100)

      // Close page
      await page.close()
      
      // Release browser
      await this.apiGateway['browserManager'].releaseBrowser(browser)

      return {
        success: true,
        fileUrl,
        fileSize: result.pdfBuffer.length,
        generationTime: result.generationTime,
      }
    } catch (error) {
      console.error('Job processing failed:', error)
      throw error
    }
  }

  private async storeGeneratedFile(
    pdfBuffer: Buffer,
    metadata: any
  ): Promise<string> {
    // Implementation for storing file in Supabase Storage
    // This would integrate with the storage service
    return `https://storage.airesume.app/resumes/${metadata.fileName}`
  }

  async addJob(data: any): Promise<string> {
    const job = await this.queue.add('generate-pdf', data, {
      priority: data.priority || 1,
      delay: data.delay || 0,
      removeOnComplete: 10,
      removeOnFail: 5,
    })

    return job.id!
  }

  async getJob(jobId: string): Promise<Job | null> {
    return await this.queue.getJob(jobId)
  }

  async getJobCounts(): Promise<any> {
    return await this.queue.getJobCounts()
  }

  async pauseQueue(): Promise<void> {
    await this.queue.pause()
  }

  async resumeQueue(): Promise<void> {
    await this.queue.resume()
  }

  async close(): Promise<void> {
    await this.worker.close()
    await this.queue.close()
    await this.redis.quit()
  }
}
```

## Deployment Configuration

### Docker Configuration

```dockerfile
# Dockerfile
FROM node:18-alpine

# Install puppeteer dependencies
RUN apk add --no-cache \
    chromium \
    nss \
    freetype \
    harfbuzz \
    ca-certificates \
    ttf-freefont

# Set puppeteer executable path
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

# Create app directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy source code
COPY . .

# Build the application
RUN npm run build

# Create non-root user
RUN addgroup -g 1001 -S nodejs
RUN adduser -S puppeteer -u 1001

# Change ownership
USER puppeteer

# Expose port
EXPOSE 3001

# Start the application
CMD ["npm", "start"]
```

### Docker Compose Configuration

```yaml
# docker-compose.yml
version: '3.8'

services:
  puppeteer-service:
    build: .
    ports:
      - "3001:3001"
    environment:
      - NODE_ENV=production
      - SUPABASE_URL=${SUPABASE_URL}
      - SUPABASE_SERVICE_ROLE_KEY=${SUPABASE_SERVICE_ROLE_KEY}
      - REDIS_HOST=redis
      - REDIS_PORT=6379
      - REDIS_PASSWORD=${REDIS_PASSWORD}
    depends_on:
      - redis
    restart: unless-stopped
    volumes:
      - ./logs:/app/logs

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    command: redis-server --requirepass ${REDIS_PASSWORD}
    volumes:
      - redis_data:/data
    restart: unless-stopped

volumes:
  redis_data:
```

### Environment Configuration

```env
# .env.production
NODE_ENV=production
PORT=3001

# Supabase Configuration
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
SUPABASE_JWT_SECRET=your-jwt-secret

# Redis Configuration
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=your-redis-password

# Service Configuration
MAX_BROWSERS=3
WORKER_CONCURRENCY=3
DEFAULT_CACHE_TTL=3600000
MAX_CACHE_SIZE=100

# Monitoring Configuration
ENABLE_METRICS=true
METRICS_PORT=9090
```

This comprehensive Puppeteer microservice architecture provides a robust, scalable, and maintainable solution for generating high-quality PDF resumes, with proper error handling, performance monitoring, and integration with the broader AI Resume Builder system.