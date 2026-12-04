import fs from 'node:fs';
import dotenv from 'dotenv';

dotenv.config();
if (fs.existsSync('/etc/secrets/.env')) {
  dotenv.config({ path: '/etc/secrets/.env' });
}

export interface EnvConfig {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  mongodbUri: string;
  jwtSecret: string;
  jwtAccessTtl: string;
  refreshTokenTtlDays: number;
  corsOrigins: string[];
  seedOnEmpty: boolean;
  enableOutboxWorker: boolean;
  referenceDateOverride: string | null;
}

function parseBoolean(val: string | undefined, defaultVal: boolean): boolean {
  if (val === undefined || val === '') return defaultVal;
  return val.toLowerCase() === 'true' || val === '1';
}

export function loadEnv(): EnvConfig {
  const rawNodeEnv = process.env.NODE_ENV ?? 'development';
  const nodeEnv: EnvConfig['nodeEnv'] =
    rawNodeEnv === 'production' || rawNodeEnv === 'test' ? rawNodeEnv : 'development';

  const port = Number(process.env.PORT ?? 3000);
  const rawMongoUri =
    process.env.MONGODB_URI?.trim() ||
    process.env.MONGO_URI?.trim() ||
    process.env.DATABASE_URL?.trim();
  const mongodbUri = rawMongoUri || 'mongodb://127.0.0.1:27017/medistock?replicaSet=rs0';

  const jwtSecret = process.env.JWT_SECRET?.trim();
  if (!jwtSecret && nodeEnv === 'production') {
    throw new Error(
      'JWT_SECRET environment variable must be set in production (add it in Render Dashboard -> Environment -> Environment Variables, or as Secret File /etc/secrets/.env).'
    );
  }

  if (!rawMongoUri && nodeEnv === 'production') {
    throw new Error(
      'MONGODB_URI environment variable must be set in production (add your MongoDB Atlas replica-set URI in Render Dashboard -> Environment).'
    );
  }

  const refDate = process.env.REFERENCE_DATE?.trim() || '';
  const referenceDateOverride = /^\d{4}-\d{2}-\d{2}$/.test(refDate) ? refDate : null;

  const corsOrigins = (process.env.CORS_ORIGINS ?? 'http://localhost:3000,http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (process.env.RENDER_EXTERNAL_URL?.trim()) {
    corsOrigins.push(process.env.RENDER_EXTERNAL_URL.trim());
  }
  if (process.env.APP_URL?.trim() && process.env.APP_URL.trim() !== 'MY_APP_URL') {
    corsOrigins.push(process.env.APP_URL.trim());
  }

  return {
    nodeEnv,
    port: Number.isFinite(port) && port > 0 ? port : 3000,
    mongodbUri,
    jwtSecret: jwtSecret || 'medistock-dev-jwt-secret-change-in-production',
    jwtAccessTtl: process.env.JWT_ACCESS_TTL?.trim() || '15m',
    refreshTokenTtlDays: Math.max(1, Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 7) || 7),
    corsOrigins,
    seedOnEmpty: parseBoolean(process.env.SEED_ON_EMPTY, nodeEnv !== 'production'),
    enableOutboxWorker: parseBoolean(process.env.ENABLE_OUTBOX_WORKER, nodeEnv !== 'test'),
    referenceDateOverride,
  };
}

export const env = loadEnv();
