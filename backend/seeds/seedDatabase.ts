import { logger } from '../config/logger.ts';
import {
  AuditEventModel,
  BackupSnapshotModel,
  BatchModel,
  CounterModel,
  DailyCloseModel,
  ExpenseModel,
  LicenceModel,
  MedicineModel,
  PurchaseOrderModel,
  SaleInvoiceModel,
  StockMovementModel,
  StoreModel,
  SupplierModel,
  UserModel,
} from '../models/index.ts';
import { buildSeedData } from './seedData.ts';

export async function seedDatabaseIfEmpty(): Promise<boolean> {
  const existingStores = await StoreModel.countDocuments();
  if (existingStores > 0) {
    return false;
  }

  const seed = buildSeedData();

  await Promise.all([
    StoreModel.insertMany(seed.stores),
    UserModel.insertMany(seed.users),
    LicenceModel.insertMany(seed.licences),
    MedicineModel.insertMany(seed.medicines),
    BatchModel.insertMany(seed.batches),
    StockMovementModel.insertMany(seed.movements),
    SupplierModel.insertMany(seed.suppliers),
    PurchaseOrderModel.insertMany(seed.purchaseOrders),
    SaleInvoiceModel.insertMany(seed.sales),
    ExpenseModel.insertMany(seed.expenses),
    DailyCloseModel.insertMany(seed.dailyCloses),
    AuditEventModel.insertMany(seed.auditEvents),
    BackupSnapshotModel.insertMany(seed.backups),
    CounterModel.insertMany([
      { _id: 'invoice', seq: 1048 },
      { _id: 'po', seq: 8841 },
      { _id: 'store', seq: seed.stores.length },
    ]),
  ]);

  logger.info('Seeded MediStock MongoDB collections', {
    stores: seed.stores.length,
    users: seed.users.length,
    medicines: seed.medicines.length,
    batches: seed.batches.length,
  });

  return true;
}
