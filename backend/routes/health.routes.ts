import { Router } from 'express';
import { isDatabaseReady } from '../config/database.ts';

export const healthRouter = Router();

healthRouter.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    uptimeSec: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

healthRouter.get('/ready', (_req, res) => {
  if (!isDatabaseReady()) {
    res.status(503).json({
      status: 'not_ready',
      db: 'disconnected',
      timestamp: new Date().toISOString(),
    });
    return;
  }

  res.json({
    status: 'ready',
    db: 'connected',
    timestamp: new Date().toISOString(),
  });
});
