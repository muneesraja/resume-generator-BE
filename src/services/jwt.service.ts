import jwt from 'jsonwebtoken'
import { serverConfig } from '../config/server.config'
import { logger } from '../utils/logger'

export interface JwtPayload {
  sub: string
  email: string
  iat?: number
  exp?: number
  type?: 'access' | 'refresh'
}

export interface TokenPair {
  accessToken: string
  refreshToken: string
  expiresIn: number
  refreshExpiresIn: number
}

export class JwtService {
  private readonly secret: string
  private readonly expiresIn: string
  private readonly refreshExpiresIn: string

  constructor() {
    this.secret = serverConfig.jwt.secret
    this.expiresIn = serverConfig.jwt.expiresIn
    this.refreshExpiresIn = serverConfig.jwt.refreshExpiresIn
  }

  /**
   * Generate access token
   */
  generateAccessToken(payload: Omit<JwtPayload, 'iat' | 'exp' | 'type'>): string {
    try {
      const tokenPayload: JwtPayload = {
        ...payload,
        type: 'access',
      }

      const token = jwt.sign(tokenPayload, this.secret, {
        expiresIn: this.expiresIn as any,
      })

      logger.debug('Access token generated', { userId: payload.sub, email: payload.email })

      return token
    } catch (error) {
      logger.error('Failed to generate access token', { error: error instanceof Error ? error.message : 'Unknown error' })
      throw new Error('Failed to generate access token')
    }
  }

  /**
   * Generate refresh token
   */
  generateRefreshToken(payload: Omit<JwtPayload, 'iat' | 'exp' | 'type'>): string {
    try {
      const tokenPayload: JwtPayload = {
        ...payload,
        type: 'refresh',
      }

      const token = jwt.sign(tokenPayload, this.secret, {
        expiresIn: this.refreshExpiresIn as any,
      })

      logger.debug('Refresh token generated', { userId: payload.sub, email: payload.email })

      return token
    } catch (error) {
      logger.error('Failed to generate refresh token', { error: error instanceof Error ? error.message : 'Unknown error' })
      throw new Error('Failed to generate refresh token')
    }
  }

  /**
   * Generate token pair (access + refresh)
   */
  generateTokenPair(payload: Omit<JwtPayload, 'iat' | 'exp' | 'type'>): TokenPair {
    const accessToken = this.generateAccessToken(payload)
    const refreshToken = this.generateRefreshToken(payload)

    const expiresIn = this.parseExpiresIn(this.expiresIn)
    const refreshExpiresIn = this.parseExpiresIn(this.refreshExpiresIn)

    return {
      accessToken,
      refreshToken,
      expiresIn,
      refreshExpiresIn,
    }
  }

  /**
   * Verify access token
   */
  verifyAccessToken(token: string): JwtPayload {
    try {
      const decoded = jwt.verify(token, this.secret) as JwtPayload

      if (decoded.type !== 'access') {
        throw new Error('Invalid token type')
      }

      logger.debug('Access token verified', { userId: decoded.sub, email: decoded.email })

      return decoded
    } catch (error) {
      logger.error('Failed to verify access token', { error: error instanceof Error ? error.message : 'Unknown error' })
      throw new Error('Invalid or expired access token')
    }
  }

  /**
   * Verify refresh token
   */
  verifyRefreshToken(token: string): JwtPayload {
    try {
      const decoded = jwt.verify(token, this.secret) as JwtPayload

      if (decoded.type !== 'refresh') {
        throw new Error('Invalid token type')
      }

      logger.debug('Refresh token verified', { userId: decoded.sub, email: decoded.email })

      return decoded
    } catch (error) {
      logger.error('Failed to verify refresh token', { error: error instanceof Error ? error.message : 'Unknown error' })
      throw new Error('Invalid or expired refresh token')
    }
  }

  /**
   * Refresh token pair
   */
  refreshTokenPair(refreshToken: string): TokenPair {
    try {
      const decoded = this.verifyRefreshToken(refreshToken)

      const newPayload: Omit<JwtPayload, 'iat' | 'exp' | 'type'> = {
        sub: decoded.sub,
        email: decoded.email,
      }

      return this.generateTokenPair(newPayload)
    } catch (error) {
      logger.error('Failed to refresh token pair', { error: error instanceof Error ? error.message : 'Unknown error' })
      throw new Error('Failed to refresh tokens')
    }
  }

  /**
   * Decode token without verification (for debugging)
   */
  decodeToken(token: string): JwtPayload | null {
    try {
      const decoded = jwt.decode(token) as JwtPayload
      return decoded
    } catch (error) {
      logger.error('Failed to decode token', { error: error instanceof Error ? error.message : 'Unknown error' })
      return null
    }
  }

  /**
   * Check if token is expired
   */
  isTokenExpired(token: string): boolean {
    try {
      const decoded = this.decodeToken(token)
      if (!decoded || !decoded.exp) {
        return true
      }

      return decoded.exp * 1000 < Date.now()
    } catch (error) {
      logger.error('Failed to check token expiration', { error: error instanceof Error ? error.message : 'Unknown error' })
      return true
    }
  }

  /**
   * Get token expiration time
   */
  getTokenExpiration(token: string): Date | null {
    try {
      const decoded = this.decodeToken(token)
      if (!decoded || !decoded.exp) {
        return null
      }

      return new Date(decoded.exp * 1000)
    } catch (error) {
      logger.error('Failed to get token expiration', { error: error instanceof Error ? error.message : 'Unknown error' })
      return null
    }
  }

  /**
   * Parse expiresIn string to seconds
   */
  private parseExpiresIn(expiresIn: string): number {
    const match = expiresIn.match(/^(\d+)([smhd])$/)
    if (!match) {
      return 3600 // Default to 1 hour
    }

    const value = parseInt(match[1] || '0', 10)
    const unit = match[2]

    switch (unit) {
      case 's':
        return value
      case 'm':
        return value * 60
      case 'h':
        return value * 60 * 60
      case 'd':
        return value * 24 * 60 * 60
      default:
        return 3600
    }
  }
}

export const jwtService = new JwtService()