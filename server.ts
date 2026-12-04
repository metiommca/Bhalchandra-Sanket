import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { connectDatabase, disconnectDatabase } from './backend/config/database.ts';
import { env } from './backend/config/env.ts';
import { logger } from './backend/config/logger.ts';
import { createApiApp } from './backend/app.ts';
import { OutboxWorker } from './backend/jobs/outboxWorker.ts';
import { seedDatabaseIfEmpty } from './backend/seeds/seedDatabase.ts';

async function startServer(): Promise<void> {
  logger.info('Starting MediStock server', {
    nodeEnv: env.nodeEnv,
    port: env.port,
    mongoUriConfigured: Boolean(
      process.env.MONGODB_URI?.trim() ||
        process.env.MONGO_URI?.trim() ||
        process.env.DATABASE_URL?.trim()
    ),
    jwtSecretConfigured: Boolean(process.env.JWT_SECRET?.trim()),
    seedOnEmpty: env.seedOnEmpty,
  });

  await connectDatabase();

  if (env.seedOnEmpty) {
    await seedDatabaseIfEmpty();
  }

  const app = createApiApp();

  if (env.nodeEnv === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist'))) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const worker = env.enableOutboxWorker ? new OutboxWorker(5000) : null;
  if (worker) {
    worker.start();
  }

  const server = app.listen(env.port, '0.0.0.0', () => {
    logger.info('MediStock server listening', {
      url: `http://0.0.0.0:${env.port}`,
      nodeEnv: env.nodeEnv,
    });
  });

  const shutdown = async (signal: string) => {
    logger.info('Shutting down MediStock server', { signal });
    worker?.stop();
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

startServer().catch((err) => {
  logger.error('Failed to start MediStock server', {
    error: err instanceof Error ? err.message : String(err),
  });
  // Allow stdout/stderr flush before exiting so PaaS logs capture the error
  setTimeout(() => process.exit(1), 150);
});
