export type UserRole = 'owner' | 'pharmacist' | 'admin';
export type StoreStatus = 'pending' | 'active' | 'suspended';
export type BatchStatus = 'available' | 'depleted' | 'expired' | 'quarantined' | 'disposed';
export type PurchaseStatus = 'draft' | 'sent' | 'partial' | 'received' | 'cancelled';

export interface Store {
  id: string;
  name: string;
  shortName: string;
  city: string;
  address: string;
  distanceKm: number;
  phone: string;
  ownerName: string;
  licenceNo: string;
  gstin: string;
  status: StoreStatus;
  correctionNote?: string;
  verifiedAt?: string;
  verifiedBy?: string;
  lastStockUpdatedAt: string;
}

export interface UserPermissions {
  canViewExpenses: boolean;
  canApproveReturns: boolean;
  canAdjustStock: boolean;
}

export interface UserAccount {
  id: string;
  name: string;
  initials: string;
  email: string;
  role: UserRole;
  storeId: string | null;
  shiftLabel: string;
  status: 'invited' | 'active' | 'disabled';
  permissions: UserPermissions;
}

export interface AuthSession {
  token: string;
  user: UserAccount;
  store: Store | null;
}

export interface Medicine {
  id: string;
  name: string;
  strength: string;
  form: string;
  packSize: string;
  barcode: string;
  mrp: number;
  gstRate: number;
  reorderThreshold: number;
  requiresPrescription: boolean;
  status: 'active' | 'archived';
}

export interface Batch {
  id: string;
  storeId: string;
  medicineId: string;
  medicineName: string;
  form: string;
  batchCode: string;
  expiryDate: string;
  costPrice: number;
  sellingPrice: number;
  quantity: number;
  initialQuantity: number;
  status: BatchStatus;
  quarantineReason?: string;
  receivedAt: string;
}

export interface StockMovement {
  id: string;
  storeId: string;
  batchId: string;
  batchCode: string;
  medicineId: string;
  medicineName: string;
  type: 'RECEIPT' | 'SALE' | 'ADJUSTMENT' | 'QUARANTINE' | 'DISPOSAL' | 'RETURN_QUARANTINE';
  delta: number;
  beforeQty: number;
  afterQty: number;
  reason: string;
  referenceId: string;
  actorName: string;
  createdAt: string;
}

export interface Supplier {
  id: string;
  storeId: string;
  name: string;
  gstin: string;
  leadDays: number;
  phone: string;
  status: 'active' | 'archived';
}

export interface PurchaseOrderItem {
  medicineId: string;
  medicineName: string;
  orderedQty: number;
  receivedQty: number;
  unitCost: number;
}

export interface PurchaseOrder {
  id: string;
  storeId: string;
  supplierId: string;
  supplierName: string;
  orderDate: string;
  status: PurchaseStatus;
  items: PurchaseOrderItem[];
  totalAmount: number;
}

export interface SaleLineItem {
  medicineId: string;
  medicineName: string;
  batchId: string;
  batchCode: string;
  expiryDate: string;
  qty: number;
  rate: number;
  costPrice: number;
  amount: number;
  gstRate: number;
}

export interface ReturnLineRecord {
  medicineId: string;
  medicineName: string;
  batchId: string;
  batchCode: string;
  qty: number;
  refundAmount: number;
  reason: string;
  returnedAt: string;
  actorName: string;
}

export interface SaleInvoice {
  id: string;
  storeId: string;
  idempotencyKey: string;
  customerName: string;
  prescriptionVerified: boolean;
  items: SaleLineItem[];
  subtotal: number;
  gstAmount: number;
  totalAmount: number;
  cogsTotal: number;
  paymentMethod: 'UPI' | 'Cash';
  paymentConfirmed: boolean;
  status: 'draft' | 'completed' | 'returned_quarantined' | 'partially_returned';
  returnedItems: ReturnLineRecord[];
  createdBy: string;
  createdAt: string;
}

export interface ExpenseCorrection {
  oldAmount: number;
  newAmount: number;
  reason: string;
  correctedBy: string;
  correctedAt: string;
}

export interface Expense {
  id: string;
  storeId: string;
  date: string;
  category: string;
  description: string;
  amount: number;
  status: 'recorded' | 'corrected';
  corrections: ExpenseCorrection[];
  createdBy: string;
  createdAt: string;
}

export interface DailyClose {
  id: string;
  storeId: string;
  date: string;
  shiftLabel: string;
  expectedCash: number;
  countedCash: number;
  confirmedUpi: number;
  paidExpenses: number;
  variance: number;
  closedBy: string;
  closedAt: string;
}

export interface AuditEvent {
  id: string;
  storeId: string | null;
  actorName: string;
  actorRole: string;
  action: string;
  entity: string;
  details: string;
  beforeValue?: string;
  afterValue?: string;
  reason?: string;
  requestId: string;
  createdAt: string;
}

export interface BackupSnapshot {
  id: string;
  createdAt: string;
  operatorName: string;
  storeCount: number;
  batchCount: number;
  invoiceCount: number;
  reconciledStatus: 'passed' | 'pending';
  lastRestoreTestedAt: string;
}

export interface PatientMedicineMatch {
  medicine: Medicine;
  verifiedStoreCount: number;
}

export interface PatientStoreAvailabilityItem {
  store: {
    id: string;
    name: string;
    city: string;
    address: string;
    distanceKm: number;
    phone: string;
    lastStockUpdatedAt: string;
  };
  availableUnits: number;
  availabilityStatus: 'in_stock' | 'low_stock';
  updatedLabel: string;
}

export interface StoreAlertRow {
  id: string;
  batchId: string;
  medicineId: string;
  medicineName: string;
  batchCode: string;
  expiryDate: string;
  stock: number;
  category: 'expiring' | 'low-stock' | 'quarantined';
  statusLabel: string;
  daysLeft?: number;
}

export interface StoreDashboardData {
  store: Store;
  period: 'today' | '7d' | 'month';
  kpis: {
    netSales: number;
    billCount: number;
    expiredSales: number;
    recordedExpenses: number;
    expenseCount: number;
    expiringBatchCount: number;
    quarantinedBatchCount: number;
    lowStockSkuCount: number;
  };
  alerts: StoreAlertRow[];
  recentSales: SaleInvoice[];
  pendingPOs: PurchaseOrder[];
  dailyLedger: {
    cashInDrawer: number;
    confirmedUpi: number;
    paidExpenses: number;
    variance: number;
    latestClose: DailyClose | null;
  };
}

export interface DemandForecastRow {
  medicineId: string;
  medicineName: string;
  currentStock: number;
  avgDailyDemand: number;
  forecast7d: number;
  errorMape: number | null;
  leadDays: number;
  suggestedReorderQty: number;
  sufficientData: boolean;
  note: string;
}
