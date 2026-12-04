import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.ts';
import { requireStoreAccess } from '../middlewares/authorize.ts';
import { financeRouter } from './finance.routes.ts';
import { inventoryRouter } from './inventory.routes.ts';
import { procurementRouter } from './procurement.routes.ts';
import { salesRouter } from './sales.routes.ts';
import { staffForecastRouter } from './staffForecast.routes.ts';

export const storeRouter = Router();

storeRouter.use(requireAuth, requireStoreAccess);

storeRouter.use(financeRouter);
storeRouter.use(inventoryRouter);
storeRouter.use(salesRouter);
storeRouter.use(procurementRouter);
storeRouter.use(staffForecastRouter);
