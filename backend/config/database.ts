import mongoose, { type ClientSession } from 'mongoose';
import { env } from './env.ts';
import { logger } from './logger.ts';

let connectedUri: string | null = null;

export async function connectDatabase(uri = env.mongodbUri): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1 && connectedUri === uri) {
    return mongoose;
  }
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 20,
  });
  connectedUri = uri;
  logger.info('MongoDB connected', { dbName: mongoose.connection.name });
  return mongoose;
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    connectedUri = null;
  }
}

export function isDatabaseReady(): boolean {
  return mongoose.connection.readyState === 1;
}

/**
 * Executes a callback inside a MongoDB ACID transaction when connected to a replica set.
 * Retries transient transaction errors up to 3 times.
 */
export async function withDbTransaction<T>(
  fn: (session: ClientSession) => Promise<T>
): Promise<T> {
  const maxRetries = 3;
  let attempt = 0;

  while (true) {
    attempt += 1;
    const session = await mongoose.startSession();
    try {
      let result!: T;
      await session.withTransaction(async () => {
        result = await fn(session);
      });
      return result;
    } catch (err: unknown) {
      const hasTransientLabel =
        err &&
        typeof err === 'object' &&
        'hasErrorLabel' in err &&
        typeof (err as { hasErrorLabel?: (l: string) => boolean }).hasErrorLabel === 'function' &&
        ((err as { hasErrorLabel: (l: string) => boolean }).hasErrorLabel('TransientTransactionError') ||
          (err as { hasErrorLabel: (l: string) => boolean }).hasErrorLabel('UnknownTransactionCommitResult'));

      if (hasTransientLabel && attempt < maxRetries) {
        logger.warn('Retrying transient MongoDB transaction', { attempt });
        continue;
      }
      throw err;
    } finally {
      await session.endSession();
    }
  }
}
