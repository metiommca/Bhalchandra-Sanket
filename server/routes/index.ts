import { Router } from 'express';
import { adminRouter } from './admin.routes.ts';
import { authRouter } from './auth.routes.ts';
import { discoveryRouter } from './discovery.routes.ts';
import { healthRouter } from './health.routes.ts';
import { storeRouter } from './store.routes.ts';

export const apiRouter = Router();

apiRouter.use(healthRouter);
apiRouter.use('/public', discoveryRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/store', storeRouter);
apiRouter.use('/admin', adminRouter);
