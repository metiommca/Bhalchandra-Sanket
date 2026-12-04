import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env.ts';
import { errorHandler, notFoundApiHandler } from './middlewares/errorHandler.ts';
import { apiRateLimiter } from './middlewares/rateLimiter.ts';
import { requestIdMiddleware } from './middlewares/requestId.ts';
import { requestLoggerMiddleware } from './middlewares/requestLogger.ts';
import { apiRouter } from './routes/index.ts';

export function createApiApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(
    helmet({
      // Disabled so Vite dev inline scripts & Tailwind styles work cleanly; tighten via reverse-proxy/CDN in prod
      contentSecurityPolicy: false,
    })
  );
  const apiCors = cors((req, callback) => {
    const origin = req.headers.origin;
    const host = req.headers.host;
    const isSameHost =
      Boolean(origin && host) &&
      (origin === `https://${host}` || origin === `http://${host}`);

    if (!origin || isSameHost || env.corsOrigins.includes(origin) || env.nodeEnv !== 'production') {
      callback(null, { origin: true, credentials: true });
      return;
    }
    callback(new Error('CORS origin not allowed'));
  });

  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(requestIdMiddleware);
  app.use(requestLoggerMiddleware);

  app.use('/api', apiCors, apiRateLimiter, apiRouter);
  app.use('/api/v1', apiCors, apiRateLimiter, apiRouter);

  app.use('/api', notFoundApiHandler);
  app.use('/api/v1', notFoundApiHandler);
  app.use(errorHandler);

  return app;
}
