export const serverConfig = {
  port: parseInt(process.env.PORT || '3000'),
  nodeEnv: process.env.NODE_ENV || 'development',
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: process.env.CORS_CREDENTIALS === 'true',
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'your-secret-key',
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },
  devBypass: {
    enabled: process.env.DEV_BYPASS_ENABLED === 'true',
    email: process.env.DEV_BYPASS_EMAIL || 'test@test.com',
    token: process.env.DEV_BYPASS_TOKEN || 'dev-bypass-token',
  },
  logging: {
    level: process.env.LOG_LEVEL || 'info',
  },
}