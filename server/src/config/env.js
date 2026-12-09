import 'dotenv/config';

/* --------------------------------------------------------------------------
   Environment configuration.

   Every value is read from the process environment. Nothing is hardcoded and
   no secret has a usable default — a missing JWT secret fails fast at boot
   rather than silently falling back to something guessable.
   -------------------------------------------------------------------------- */

const required = (key, fallback) => {
  const value = process.env[key] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
};

const isProd = process.env.NODE_ENV === 'production';

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  port: Number(process.env.PORT || 4000),
  mongodbUri: required('MONGODB_URI', 'mongodb://127.0.0.1:27017/gymboxx'),
  jwtSecret: required('JWT_SECRET', isProd ? undefined : 'dev-only-insecure-secret-change-me'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  publicUrl: (process.env.PUBLIC_URL || `http://localhost:${process.env.PORT || 4000}`).replace(/\/$/, ''),
  uploadDir: process.env.UPLOAD_DIR || 'uploads',
  /* Stills from a phone are small; video needs a much larger ceiling, and the
     admin media manager is the only place that accepts it. */
  maxUploadBytes: Number(process.env.MAX_UPLOAD_BYTES || 8 * 1024 * 1024),
  maxVideoBytes: Number(process.env.MAX_VIDEO_BYTES || 100 * 1024 * 1024),
  admin: {
    email: process.env.ADMIN_EMAIL || '',
    password: process.env.ADMIN_PASSWORD || '',
    name: process.env.ADMIN_NAME || 'GYMBOXX Admin'
  }
};

if (isProd && env.jwtSecret === 'dev-only-insecure-secret-change-me') {
  throw new Error('JWT_SECRET must be set to a strong random value in production.');
}

export default env;
