export default () => ({
  port: parseInt(process.env.PORT || '3001', 10),
  host: process.env.HOST || '0.0.0.0',
  database: {
    url: process.env.DATABASE_URL,
  },
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: parseInt(process.env.JWT_EXPIRES_IN || '3600', 10),
    refreshExpiresIn: parseInt(process.env.JWT_REFRESH_EXPIRES_IN || '604800', 10),
  },
  frontUrls: {
    base: process.env.FRONT_BASE_URL || 'http://localhost:3000',
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    callbackUrl: process.env.GOOGLE_CALLBACK_URL,
    /** Optional dedicated key; falls back to JWT_SECRET when unset. */
    tokenEncryptionKey: process.env.GOOGLE_TOKEN_ENCRYPTION_KEY || '',
    mobileLinkRedirectUrl:
      process.env.GOOGLE_MOBILE_LINK_REDIRECT_URL || 'hexabatz://auth/google/link',
  },
  superAdmin: {
    email: process.env.SUPER_ADMIN_EMAIL,
    password: process.env.SUPER_ADMIN_PASSWORD,
  },
  storage: {
    s3: {
      endpoint: process.env.STORAGE_S3_ENDPOINT,
      accessKey: process.env.STORAGE_S3_ACCESS_KEY,
      secretKey: process.env.STORAGE_S3_SECRET_KEY,
      bucket: process.env.STORAGE_S3_BUCKET,
      thumbnailPrefix: process.env.STORAGE_S3_THUMBNAIL_PREFIX || 'thumbnails/',
      documentPrefix: process.env.STORAGE_S3_DOCUMENT_PREFIX || 'documents/',
    },
  },
  document: {
    /** Min ms between auto history checkpoints (default 3 minutes). */
    checkpointMinIntervalMs: (() => {
      const raw = parseInt(process.env.DOCUMENT_CHECKPOINT_MIN_INTERVAL_MS || '180000', 10);
      return Number.isFinite(raw) && raw >= 0 ? raw : 180_000;
    })(),
  },
});
