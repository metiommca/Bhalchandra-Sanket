import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AuditEvent,
  BackupSnapshot,
  Batch,
  DailyClose,
  Expense,
  Medicine,
  PurchaseOrder,
  SaleInvoice,
  StockMovement,
  Store,
  Supplier,
  UserAccount,
  UserPermissions,
  UserRole,
} from '../src/shared/types.ts';

export interface StoredUser extends UserAccount {
  passwordHash: string;
}

export interface PatientAlertSubscription {
  id: string;
  medicineId: string;
  medicineName: string;
  city: string;
  email: string;
  active: boolean;
  createdAt: string;
}

export interface SessionRecord {
  token: string;
  userId: string;
  createdAt: number;
  expiresAt: number;
}

export interface DatabaseState {
  stores: Store[];
  users: StoredUser[];
  medicines: Medicine[];
  batches: Batch[];
  movements: StockMovement[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  sales: SaleInvoice[];
  expenses: Expense[];
  dailyCloses: DailyClose[];
  auditEvents: AuditEvent[];
  backups: BackupSnapshot[];
  patientSubscriptions: PatientAlertSubscription[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'medistock-db.json');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function createSeedState(): DatabaseState {
  const defaultPasswordHash = hashPassword('medistock123');

  const stores: Store[] = [
    {
      id: 'TENANT-01',
      name: 'Arogya Care Pharmacy',
      shortName: 'Arogya Care',
      city: 'Bengaluru',
      address: 'Indiranagar 12th Main',
      distanceKm: 1.4,
      phone: '+918041239800',
      ownerName: 'Asha Rao',
      licenceNo: 'LIC-KA-2026-01',
      gstin: '29AABCA4810F1Z4',
      status: 'active',
      verifiedAt: '2026-11-10T09:00:00+05:30',
      verifiedBy: 'Dev Sharma',
      lastStockUpdatedAt: '2026-12-03T11:38:00+05:30',
    },
    {
      id: 'TENANT-02',
      name: 'Sankalp Medicals',
      shortName: 'Sankalp Medicals',
      city: 'Bengaluru',
      address: 'Koramangala 4th Block',
      distanceKm: 3.1,
      phone: '+918041239911',
      ownerName: 'Vikram Hegde',
      licenceNo: 'LIC-KA-2026-02',
      gstin: '29AABCS9012M1Z8',
      status: 'active',
      verifiedAt: '2026-11-14T11:20:00+05:30',
      verifiedBy: 'Dev Sharma',
      lastStockUpdatedAt: '2026-12-03T10:55:00+05:30',
    },
    {
      id: 'TENANT-03',
      name: 'Nirmala Wellness Store',
      shortName: 'Nirmala Wellness',
      city: 'Bengaluru',
      address: 'Jayanagar 3rd Block',
      distanceKm: 4.8,
      phone: '+918041237700',
      ownerName: 'Nirmala Nair',
      licenceNo: 'LIC-KA-2026-03',
      gstin: '29AABCN7721Q1Z1',
      status: 'active',
      verifiedAt: '2026-11-20T15:10:00+05:30',
      verifiedBy: 'Dev Sharma',
      lastStockUpdatedAt: '2026-12-03T09:20:00+05:30',
    },
    {
      id: 'TENANT-04',
      name: 'Prana Chemist & Druggist',
      shortName: 'Prana Chemist',
      city: 'Bengaluru',
      address: 'HSR Layout Sector 2',
      distanceKm: 5.3,
      phone: '+918041236640',
      ownerName: 'Kiran Deshmukh',
      licenceNo: 'LIC-KA-2026-09',
      gstin: '29AABCP3309D1Z9',
      status: 'pending',
      lastStockUpdatedAt: '2026-12-02T17:40:00+05:30',
    },
    {
      id: 'TENANT-05',
      name: 'Vaidya Health Mart',
      shortName: 'Vaidya Health',
      city: 'Bengaluru',
      address: 'Malleswaram 8th Cross',
      distanceKm: 6.2,
      phone: '+918041235520',
      ownerName: 'Suresh Kulkarni',
      licenceNo: 'LIC-KA-2026-05',
      gstin: '29AABCV5519E1Z3',
      status: 'active',
      verifiedAt: '2026-12-02T17:40:00+05:30',
      verifiedBy: 'Dev Sharma',
      lastStockUpdatedAt: '2026-12-03T10:12:00+05:30',
    },
  ];

  const users: StoredUser[] = [
    {
      id: 'USR-01',
      name: 'Asha Rao',
      initials: 'AR',
      email: 'asha@arogyacare.in',
      passwordHash: defaultPasswordHash,
      role: 'owner',
      storeId: 'TENANT-01',
      shiftLabel: 'Owner • Shift 1',
      status: 'active',
      permissions: { canViewExpenses: true, canApproveReturns: true, canAdjustStock: true },
    },
    {
      id: 'USR-02',
      name: 'Ravi Kumar',
      initials: 'RK',
      email: 'ravi@arogyacare.in',
      passwordHash: defaultPasswordHash,
      role: 'pharmacist',
      storeId: 'TENANT-01',
      shiftLabel: 'Pharmacist • Counter 1',
      status: 'active',
      permissions: { canViewExpenses: false, canApproveReturns: false, canAdjustStock: false },
    },
    {
      id: 'USR-03',
      name: 'Dev Sharma',
      initials: 'DV',
      email: 'dev@medistock.in',
      passwordHash: defaultPasswordHash,
      role: 'admin',
      storeId: null,
      shiftLabel: 'Platform Admin',
      status: 'active',
      permissions: { canViewExpenses: true, canApproveReturns: true, canAdjustStock: true },
    },
    {
      id: 'USR-04',
      name: 'Vikram Hegde',
      initials: 'VH',
      email: 'vikram@sankalpmedicals.in',
      passwordHash: defaultPasswordHash,
      role: 'owner',
      storeId: 'TENANT-02',
      shiftLabel: 'Owner • Shift 1',
      status: 'active',
      permissions: { canViewExpenses: true, canApproveReturns: true, canAdjustStock: true },
    },
  ];

  const medicines: Medicine[] = [
    {
      id: 'MED-MET-500',
      name: 'Metformin HCl 500 mg',
      strength: '500 mg',
      form: 'Tablet',
      packSize: '15s',
      barcode: '890123400001',
      mrp: 52.0,
      gstRate: 12,
      reorderThreshold: 25,
      requiresPrescription: true,
      status: 'active',
    },
    {
      id: 'MED-MET-500-SR',
      name: 'Metformin HCl 500 mg SR',
      strength: '500 mg',
      form: 'Sustained-release tablet',
      packSize: '15s',
      barcode: '890123400002',
      mrp: 64.0,
      gstRate: 12,
      reorderThreshold: 25,
      requiresPrescription: true,
      status: 'active',
    },
    {
      id: 'MED-AMX-500',
      name: 'Amoxicillin 500 mg',
      strength: '500 mg',
      form: 'Capsule',
      packSize: '10s',
      barcode: '890123400003',
      mrp: 145.0,
      gstRate: 12,
      reorderThreshold: 30,
      requiresPrescription: true,
      status: 'active',
    },
    {
      id: 'MED-PCM-650',
      name: 'Paracetamol 650 mg',
      strength: '650 mg',
      form: 'Tablet',
      packSize: '15s',
      barcode: '890123400004',
      mrp: 36.0,
      gstRate: 12,
      reorderThreshold: 40,
      requiresPrescription: false,
      status: 'active',
    },
    {
      id: 'MED-PNT-40',
      name: 'Pantoprazole 40 mg',
      strength: '40 mg',
      form: 'Tablet',
      packSize: '15s',
      barcode: '890123400005',
      mrp: 168.0,
      gstRate: 12,
      reorderThreshold: 25,
      requiresPrescription: false,
      status: 'active',
    },
    {
      id: 'MED-CTZ-10',
      name: 'Cetirizine 10 mg',
      strength: '10 mg',
      form: 'Tablet',
      packSize: '10s',
      barcode: '890123400006',
      mrp: 32.0,
      gstRate: 12,
      reorderThreshold: 30,
      requiresPrescription: false,
      status: 'active',
    },
    {
      id: 'MED-CFX-200',
      name: 'Cefixime 200 mg',
      strength: '200 mg',
      form: 'Tablet',
      packSize: '10s',
      barcode: '890123400007',
      mrp: 120.0,
      gstRate: 12,
      reorderThreshold: 20,
      requiresPrescription: true,
      status: 'active',
    },
    {
      id: 'MED-INS-GLR',
      name: 'Insulin Glargine Pen',
      strength: '100 IU/mL',
      form: 'Injection Pen',
      packSize: '1 Pen',
      barcode: '890123400008',
      mrp: 540.0,
      gstRate: 5,
      reorderThreshold: 10,
      requiresPrescription: true,
      status: 'active',
    },
    {
      id: 'MED-AZM-250',
      name: 'Azithromycin 250 mg',
      strength: '250 mg',
      form: 'Tablet',
      packSize: '6s',
      barcode: '890123400009',
      mrp: 108.0,
      gstRate: 12,
      reorderThreshold: 25,
      requiresPrescription: true,
      status: 'active',
    },
  ];

  const batches: Batch[] = [
    // TENANT-01 (Arogya Care Pharmacy)
    {
      id: 'BAT-01',
      storeId: 'TENANT-01',
      medicineId: 'MED-PCM-650',
      medicineName: 'Paracetamol 650 mg',
      form: 'Tablet',
      batchCode: 'PCM-2701A',
      expiryDate: '2027-01-24',
      costPrice: 24.5,
      sellingPrice: 36.0,
      quantity: 320,
      initialQuantity: 350,
      status: 'available',
      receivedAt: '2026-11-15T10:00:00+05:30',
    },
    {
      id: 'BAT-02',
      storeId: 'TENANT-01',
      medicineId: 'MED-PCM-650',
      medicineName: 'Paracetamol 650 mg',
      form: 'Tablet',
      batchCode: 'PCM-2709B',
      expiryDate: '2027-09-18',
      costPrice: 25.0,
      sellingPrice: 36.0,
      quantity: 210,
      initialQuantity: 210,
      status: 'available',
      receivedAt: '2026-11-28T14:20:00+05:30',
    },
    {
      id: 'BAT-03',
      storeId: 'TENANT-01',
      medicineId: 'MED-AMX-500',
      medicineName: 'Amoxicillin 500 mg',
      form: 'Capsule',
      batchCode: 'AMX-2604A',
      expiryDate: '2026-12-18',
      costPrice: 112.0,
      sellingPrice: 145.0,
      quantity: 140,
      initialQuantity: 200,
      status: 'available',
      receivedAt: '2026-10-12T11:30:00+05:30',
    },
    {
      id: 'BAT-04',
      storeId: 'TENANT-01',
      medicineId: 'MED-CFX-200',
      medicineName: 'Cefixime 200 mg',
      form: 'Tablet',
      batchCode: 'CFX-2511B',
      expiryDate: '2026-11-30',
      costPrice: 88.0,
      sellingPrice: 120.0,
      quantity: 28,
      initialQuantity: 60,
      status: 'quarantined',
      quarantineReason: 'Expired on 30 Nov 2026',
      receivedAt: '2026-09-01T09:15:00+05:30',
    },
    {
      id: 'BAT-05',
      storeId: 'TENANT-01',
      medicineId: 'MED-MET-500',
      medicineName: 'Metformin HCl 500 mg',
      form: 'Tablet',
      batchCode: 'MET-2708C',
      expiryDate: '2027-08-14',
      costPrice: 36.0,
      sellingPrice: 52.0,
      quantity: 18,
      initialQuantity: 100,
      status: 'available',
      receivedAt: '2026-11-05T12:00:00+05:30',
    },
    {
      id: 'BAT-06',
      storeId: 'TENANT-01',
      medicineId: 'MED-PNT-40',
      medicineName: 'Pantoprazole 40 mg',
      form: 'Tablet',
      batchCode: 'PNT-2612K',
      expiryDate: '2026-12-27',
      costPrice: 118.0,
      sellingPrice: 168.0,
      quantity: 64,
      initialQuantity: 120,
      status: 'available',
      receivedAt: '2026-10-20T16:10:00+05:30',
    },
    {
      id: 'BAT-07',
      storeId: 'TENANT-01',
      medicineId: 'MED-INS-GLR',
      medicineName: 'Insulin Glargine Pen',
      form: 'Injection Pen',
      batchCode: 'INS-2703M',
      expiryDate: '2027-03-11',
      costPrice: 420.0,
      sellingPrice: 540.0,
      quantity: 4,
      initialQuantity: 20,
      status: 'available',
      receivedAt: '2026-11-18T10:45:00+05:30',
    },
    {
      id: 'BAT-08',
      storeId: 'TENANT-01',
      medicineId: 'MED-AZM-250',
      medicineName: 'Azithromycin 250 mg',
      form: 'Tablet',
      batchCode: 'AZM-2612R',
      expiryDate: '2026-12-31',
      costPrice: 76.0,
      sellingPrice: 108.0,
      quantity: 90,
      initialQuantity: 150,
      status: 'available',
      receivedAt: '2026-10-25T15:00:00+05:30',
    },
    {
      id: 'BAT-09',
      storeId: 'TENANT-01',
      medicineId: 'MED-CTZ-10',
      medicineName: 'Cetirizine 10 mg',
      form: 'Tablet',
      batchCode: 'CTZ-2705D',
      expiryDate: '2027-05-12',
      costPrice: 18.0,
      sellingPrice: 32.0,
      quantity: 180,
      initialQuantity: 200,
      status: 'available',
      receivedAt: '2026-11-22T09:30:00+05:30',
    },
    {
      id: 'BAT-10',
      storeId: 'TENANT-01',
      medicineId: 'MED-MET-500-SR',
      medicineName: 'Metformin HCl 500 mg SR',
      form: 'Sustained-release tablet',
      batchCode: 'MTS-2706A',
      expiryDate: '2027-06-15',
      costPrice: 44.0,
      sellingPrice: 64.0,
      quantity: 95,
      initialQuantity: 100,
      status: 'available',
      receivedAt: '2026-11-25T13:15:00+05:30',
    },

    // TENANT-02 (Sankalp Medicals)
    {
      id: 'BAT-201',
      storeId: 'TENANT-02',
      medicineId: 'MED-MET-500',
      medicineName: 'Metformin HCl 500 mg',
      form: 'Tablet',
      batchCode: 'MET-2704S',
      expiryDate: '2027-04-18',
      costPrice: 35.0,
      sellingPrice: 52.0,
      quantity: 82,
      initialQuantity: 100,
      status: 'available',
      receivedAt: '2026-11-20T10:00:00+05:30',
    },
    {
      id: 'BAT-202',
      storeId: 'TENANT-02',
      medicineId: 'MED-MET-500-SR',
      medicineName: 'Metformin HCl 500 mg SR',
      form: 'Sustained-release tablet',
      batchCode: 'MTS-2705S',
      expiryDate: '2027-05-20',
      costPrice: 43.0,
      sellingPrice: 64.0,
      quantity: 45,
      initialQuantity: 60,
      status: 'available',
      receivedAt: '2026-11-22T11:00:00+05:30',
    },
    {
      id: 'BAT-203',
      storeId: 'TENANT-02',
      medicineId: 'MED-AMX-500',
      medicineName: 'Amoxicillin 500 mg',
      form: 'Capsule',
      batchCode: 'AMX-2702S',
      expiryDate: '2027-02-28',
      costPrice: 110.0,
      sellingPrice: 145.0,
      quantity: 60,
      initialQuantity: 80,
      status: 'available',
      receivedAt: '2026-11-26T14:00:00+05:30',
    },

    // TENANT-03 (Nirmala Wellness Store)
    {
      id: 'BAT-301',
      storeId: 'TENANT-03',
      medicineId: 'MED-MET-500',
      medicineName: 'Metformin HCl 500 mg',
      form: 'Tablet',
      batchCode: 'MET-2701N',
      expiryDate: '2027-01-30',
      costPrice: 36.5,
      sellingPrice: 52.0,
      quantity: 12,
      initialQuantity: 50,
      status: 'available',
      receivedAt: '2026-11-10T09:00:00+05:30',
    },
    {
      id: 'BAT-302',
      storeId: 'TENANT-03',
      medicineId: 'MED-PCM-650',
      medicineName: 'Paracetamol 650 mg',
      form: 'Tablet',
      batchCode: 'PCM-2704N',
      expiryDate: '2027-04-12',
      costPrice: 24.0,
      sellingPrice: 36.0,
      quantity: 110,
      initialQuantity: 150,
      status: 'available',
      receivedAt: '2026-11-19T12:00:00+05:30',
    },

    // TENANT-04 (Prana Chemist — PENDING store! Must stay hidden from patient search)
    {
      id: 'BAT-401',
      storeId: 'TENANT-04',
      medicineId: 'MED-MET-500',
      medicineName: 'Metformin HCl 500 mg',
      form: 'Tablet',
      batchCode: 'MET-2709P',
      expiryDate: '2027-09-10',
      costPrice: 35.0,
      sellingPrice: 52.0,
      quantity: 200,
      initialQuantity: 200,
      status: 'available',
      receivedAt: '2026-12-01T10:00:00+05:30',
    },

    // TENANT-05 (Vaidya Health Mart)
    {
      id: 'BAT-501',
      storeId: 'TENANT-05',
      medicineId: 'MED-MET-500',
      medicineName: 'Metformin HCl 500 mg',
      form: 'Tablet',
      batchCode: 'MET-2706V',
      expiryDate: '2027-06-22',
      costPrice: 35.5,
      sellingPrice: 52.0,
      quantity: 68,
      initialQuantity: 80,
      status: 'available',
      receivedAt: '2026-11-28T11:30:00+05:30',
    },
  ];

  const movements: StockMovement[] = [
    {
      id: 'MOV-1001',
      storeId: 'TENANT-01',
      batchId: 'BAT-01',
      batchCode: 'PCM-2701A',
      medicineId: 'MED-PCM-650',
      medicineName: 'Paracetamol 650 mg',
      type: 'RECEIPT',
      delta: 350,
      beforeQty: 0,
      afterQty: 350,
      reason: 'PO-8837 Delivery Receipt',
      referenceId: 'PO-8837',
      actorName: 'Asha Rao',
      createdAt: '2026-11-15T10:00:00+05:30',
    },
    {
      id: 'MOV-1002',
      storeId: 'TENANT-01',
      batchId: 'BAT-04',
      batchCode: 'CFX-2511B',
      medicineId: 'MED-CFX-200',
      medicineName: 'Cefixime 200 mg',
      type: 'QUARANTINE',
      delta: 0,
      beforeQty: 28,
      afterQty: 28,
      reason: 'Batch expired 30 Nov 2026 — isolated from counter sale',
      referenceId: 'CFX-2511B',
      actorName: 'Asha Rao',
      createdAt: '2026-12-03T09:15:00+05:30',
    },
  ];

  const suppliers: Supplier[] = [
    {
      id: 'SUP-01',
      storeId: 'TENANT-01',
      name: 'MedPlus Wholesale Distributors',
      gstin: '29AABCM1234F1Z5',
      leadDays: 2,
      phone: '+918040011220',
      status: 'active',
    },
    {
      id: 'SUP-02',
      storeId: 'TENANT-01',
      name: 'Kaveri Pharma Agency',
      gstin: '29AADCK8821L1Z2',
      leadDays: 1,
      phone: '+918040022330',
      status: 'active',
    },
    {
      id: 'SUP-03',
      storeId: 'TENANT-01',
      name: 'Cipla Direct Stockist',
      gstin: '29AAACC1450B1Z8',
      leadDays: 3,
      phone: '+918040033440',
      status: 'active',
    },
  ];

  const purchaseOrders: PurchaseOrder[] = [
    {
      id: 'PO-8841',
      storeId: 'TENANT-01',
      supplierId: 'SUP-01',
      supplierName: 'MedPlus Wholesale Distributors',
      orderDate: '2026-12-02',
      status: 'partial',
      items: [
        {
          medicineId: 'MED-MET-500',
          medicineName: 'Metformin HCl 500 mg',
          orderedQty: 200,
          receivedQty: 100,
          unitCost: 36.0,
        },
        {
          medicineId: 'MED-INS-GLR',
          medicineName: 'Insulin Glargine Pen',
          orderedQty: 50,
          receivedQty: 0,
          unitCost: 420.0,
        },
        {
          medicineId: 'MED-AMX-500',
          medicineName: 'Amoxicillin 500 mg',
          orderedQty: 60,
          receivedQty: 60,
          unitCost: 110.0,
        },
      ],
      totalAmount: 34800.0,
    },
    {
      id: 'PO-8840',
      storeId: 'TENANT-01',
      supplierId: 'SUP-02',
      supplierName: 'Kaveri Pharma Agency',
      orderDate: '2026-12-01',
      status: 'sent',
      items: [
        {
          medicineId: 'MED-PNT-40',
          medicineName: 'Pantoprazole 40 mg',
          orderedQty: 100,
          receivedQty: 0,
          unitCost: 118.0,
        },
        {
          medicineId: 'MED-AZM-250',
          medicineName: 'Azithromycin 250 mg',
          orderedQty: 98,
          receivedQty: 0,
          unitCost: 76.02,
        },
      ],
      totalAmount: 19250.0,
    },
    {
      id: 'PO-8837',
      storeId: 'TENANT-01',
      supplierId: 'SUP-03',
      supplierName: 'Cipla Direct Stockist',
      orderDate: '2026-11-28',
      status: 'received',
      items: [
        {
          medicineId: 'MED-PCM-650',
          medicineName: 'Paracetamol 650 mg',
          orderedQty: 500,
          receivedQty: 500,
          unitCost: 24.5,
        },
        {
          medicineId: 'MED-AMX-500',
          medicineName: 'Amoxicillin 500 mg',
          orderedQty: 360,
          receivedQty: 360,
          unitCost: 111.53,
        },
      ],
      totalAmount: 52400.0,
    },
  ];

  // Seed historical invoices so Today (03 Dec 2026) and 01-03 Dec P&L reconcile cleanly
  const sales: SaleInvoice[] = [
    {
      id: 'INV-2026-1048',
      storeId: 'TENANT-01',
      idempotencyKey: 'seed-1048',
      customerName: 'Walk-in',
      prescriptionVerified: true,
      items: [
        {
          medicineId: 'MED-AMX-500',
          medicineName: 'Amoxicillin 500 mg (10s)',
          batchId: 'BAT-03',
          batchCode: 'AMX-2604A',
          expiryDate: '2026-12-18',
          qty: 5,
          rate: 145.0,
          costPrice: 112.0,
          amount: 725.0,
          gstRate: 12,
        },
        {
          medicineId: 'MED-MET-500',
          medicineName: 'Metformin HCl 500 mg (15s)',
          batchId: 'BAT-05',
          batchCode: 'MET-2708C',
          expiryDate: '2027-08-14',
          qty: 10,
          rate: 52.0,
          costPrice: 36.0,
          amount: 520.0,
          gstRate: 12,
        },
      ],
      subtotal: 1245.0,
      gstAmount: 133.39,
      totalAmount: 1245.0,
      cogsTotal: 920.0,
      paymentMethod: 'UPI',
      paymentConfirmed: true,
      status: 'completed',
      returnedItems: [],
      createdBy: 'Ravi Kumar',
      createdAt: '2026-12-03T11:36:00+05:30',
    },
    {
      id: 'INV-2026-1047',
      storeId: 'TENANT-01',
      idempotencyKey: 'seed-1047',
      customerName: 'Walk-in',
      prescriptionVerified: false,
      items: [
        {
          medicineId: 'MED-PNT-40',
          medicineName: 'Pantoprazole 40 mg (15s)',
          batchId: 'BAT-06',
          batchCode: 'PNT-2612K',
          expiryDate: '2026-12-27',
          qty: 3,
          rate: 168.0,
          costPrice: 118.0,
          amount: 504.0,
          gstRate: 12,
        },
        {
          medicineId: 'MED-CTZ-10',
          medicineName: 'Cetirizine 10 mg (10s)',
          batchId: 'BAT-09',
          batchCode: 'CTZ-2705D',
          expiryDate: '2027-05-12',
          qty: 5,
          rate: 35.3,
          costPrice: 18.0,
          amount: 176.5,
          gstRate: 12,
        },
      ],
      subtotal: 680.5,
      gstAmount: 72.91,
      totalAmount: 680.5,
      cogsTotal: 444.0,
      paymentMethod: 'Cash',
      paymentConfirmed: true,
      status: 'completed',
      returnedItems: [],
      createdBy: 'Ravi Kumar',
      createdAt: '2026-12-03T11:19:00+05:30',
    },
    {
      id: 'INV-2026-1046',
      storeId: 'TENANT-01',
      idempotencyKey: 'seed-1046',
      customerName: 'Counter Batch Summary (Morning UPI)',
      prescriptionVerified: true,
      items: [
        {
          medicineId: 'MED-INS-GLR',
          medicineName: 'Insulin Glargine Pen',
          batchId: 'BAT-07',
          batchCode: 'INS-2703M',
          expiryDate: '2027-03-11',
          qty: 30,
          rate: 540.0,
          costPrice: 420.0,
          amount: 16200.0,
          gstRate: 5,
        },
        {
          medicineId: 'MED-AMX-500',
          medicineName: 'Amoxicillin 500 mg (10s)',
          batchId: 'BAT-03',
          batchCode: 'AMX-2604A',
          expiryDate: '2026-12-18',
          qty: 90,
          rate: 145.0,
          costPrice: 112.0,
          amount: 13055.0,
          gstRate: 12,
        },
      ],
      subtotal: 29255.0,
      gstAmount: 2170.0,
      totalAmount: 29255.0,
      cogsTotal: 22680.0,
      paymentMethod: 'UPI',
      paymentConfirmed: true,
      status: 'completed',
      returnedItems: [],
      createdBy: 'Ravi Kumar',
      createdAt: '2026-12-03T10:15:00+05:30',
    },
    {
      id: 'INV-2026-1045',
      storeId: 'TENANT-01',
      idempotencyKey: 'seed-1045',
      customerName: 'Counter Batch Summary (Morning Cash)',
      prescriptionVerified: false,
      items: [
        {
          medicineId: 'MED-PCM-650',
          medicineName: 'Paracetamol 650 mg (15s)',
          batchId: 'BAT-01',
          batchCode: 'PCM-2701A',
          expiryDate: '2027-01-24',
          qty: 200,
          rate: 36.0,
          costPrice: 24.5,
          amount: 7200.0,
          gstRate: 12,
        },
        {
          medicineId: 'MED-PNT-40',
          medicineName: 'Pantoprazole 40 mg (15s)',
          batchId: 'BAT-06',
          batchCode: 'PNT-2612K',
          expiryDate: '2026-12-27',
          qty: 62,
          rate: 170.0,
          costPrice: 118.0,
          amount: 10539.5,
          gstRate: 12,
        },
      ],
      subtotal: 17739.5,
      gstAmount: 1900.66,
      totalAmount: 17739.5,
      cogsTotal: 12216.0,
      paymentMethod: 'Cash',
      paymentConfirmed: true,
      status: 'completed',
      returnedItems: [],
      createdBy: 'Asha Rao',
      createdAt: '2026-12-03T09:40:00+05:30',
    },
    // 02 Dec 2026
    {
      id: 'INV-2026-1042',
      storeId: 'TENANT-01',
      idempotencyKey: 'seed-1042',
      customerName: 'Walk-in',
      prescriptionVerified: true,
      items: [
        {
          medicineId: 'MED-AZM-250',
          medicineName: 'Azithromycin 250 mg (6s)',
          batchId: 'BAT-08',
          batchCode: 'AZM-2612R',
          expiryDate: '2026-12-31',
          qty: 4,
          rate: 105.0,
          costPrice: 76.0,
          amount: 420.0,
          gstRate: 12,
        },
      ],
      subtotal: 420.0,
      gstAmount: 45.0,
      totalAmount: 420.0,
      cogsTotal: 304.0,
      paymentMethod: 'Cash',
      paymentConfirmed: true,
      status: 'returned_quarantined',
      returnedItems: [
        {
          medicineId: 'MED-AZM-250',
          medicineName: 'Azithromycin 250 mg (6s)',
          batchId: 'BAT-08',
          batchCode: 'AZM-2612R',
          qty: 4,
          refundAmount: 420.0,
          reason: 'Opened blister pack — quarantined pending review',
          returnedAt: '2026-12-02T19:00:00+05:30',
          actorName: 'Asha Rao',
        },
      ],
      createdBy: 'Ravi Kumar',
      createdAt: '2026-12-02T18:14:00+05:30',
    },
    {
      id: 'INV-2026-1039',
      storeId: 'TENANT-01',
      idempotencyKey: 'seed-1039',
      customerName: 'Day Summary 02 Dec',
      prescriptionVerified: true,
      items: [
        {
          medicineId: 'MED-MET-500-SR',
          medicineName: 'Metformin HCl 500 mg SR',
          batchId: 'BAT-10',
          batchCode: 'MTS-2706A',
          expiryDate: '2027-06-15',
          qty: 720,
          rate: 64.0,
          costPrice: 44.0,
          amount: 46080.0,
          gstRate: 12,
        },
      ],
      subtotal: 46080.0,
      gstAmount: 4937.14,
      totalAmount: 46080.0,
      cogsTotal: 31680.0,
      paymentMethod: 'UPI',
      paymentConfirmed: true,
      status: 'completed',
      returnedItems: [],
      createdBy: 'Asha Rao',
      createdAt: '2026-12-02T17:30:00+05:30',
    },
    // 01 Dec 2026
    {
      id: 'INV-2026-1031',
      storeId: 'TENANT-01',
      idempotencyKey: 'seed-1031',
      customerName: 'Day Summary 01 Dec',
      prescriptionVerified: true,
      items: [
        {
          medicineId: 'MED-AMX-500',
          medicineName: 'Amoxicillin 500 mg (10s)',
          batchId: 'BAT-03',
          batchCode: 'AMX-2604A',
          expiryDate: '2026-12-18',
          qty: 300,
          rate: 144.73,
          costPrice: 96.5,
          amount: 43420.0,
          gstRate: 12,
        },
      ],
      subtotal: 43420.0,
      gstAmount: 4652.14,
      totalAmount: 43420.0,
      cogsTotal: 28950.0,
      paymentMethod: 'Cash',
      paymentConfirmed: true,
      status: 'completed',
      returnedItems: [],
      createdBy: 'Asha Rao',
      createdAt: '2026-12-01T19:15:00+05:30',
    },
  ];

  const expenses: Expense[] = [
    {
      id: 'EXP-01',
      storeId: 'TENANT-01',
      date: '2026-12-03',
      category: 'Cold-chain utilities',
      description: 'Refrigerator backup battery service',
      amount: 2400.0,
      status: 'recorded',
      corrections: [],
      createdBy: 'Asha Rao',
      createdAt: '2026-12-03T09:30:00+05:30',
    },
    {
      id: 'EXP-02',
      storeId: 'TENANT-01',
      date: '2026-12-03',
      category: 'Store supplies',
      description: 'Thermal receipt rolls & dispensing bags',
      amount: 1850.0,
      status: 'recorded',
      corrections: [],
      createdBy: 'Asha Rao',
      createdAt: '2026-12-03T10:10:00+05:30',
    },
    {
      id: 'EXP-03',
      storeId: 'TENANT-01',
      date: '2026-12-01',
      category: 'Rent & facility',
      description: 'Monthly shop maintenance',
      amount: 7200.0,
      status: 'recorded',
      corrections: [],
      createdBy: 'Asha Rao',
      createdAt: '2026-12-01T11:00:00+05:30',
    },
  ];

  const dailyCloses: DailyClose[] = [
    {
      id: 'CLS-2026-12-02',
      storeId: 'TENANT-01',
      date: '2026-12-02',
      shiftLabel: 'Shift 1',
      expectedCash: 16400.0,
      countedCash: 16400.0,
      confirmedUpi: 46080.0,
      paidExpenses: 0,
      variance: 0,
      closedBy: 'Asha Rao',
      closedAt: '2026-12-02T21:15:00+05:30',
    },
  ];

  const auditEvents: AuditEvent[] = [
    {
      id: 'AUD-101',
      storeId: 'TENANT-01',
      actorName: 'Ravi Kumar (Pharmacist)',
      actorRole: 'pharmacist',
      action: 'SALE_COMPLETED',
      entity: 'INV-2026-1048',
      details: 'Counter sale completed via UPI (₹1,245.00)',
      requestId: 'req-9841a',
      createdAt: '2026-12-03T11:36:00+05:30',
    },
    {
      id: 'AUD-100',
      storeId: 'TENANT-01',
      actorName: 'Asha Rao (Owner)',
      actorRole: 'owner',
      action: 'BATCH_QUARANTINED',
      entity: 'CFX-2511B',
      details: 'Expired batch quarantined (28 units isolated)',
      reason: 'Expired on 30 Nov 2026',
      requestId: 'req-9810c',
      createdAt: '2026-12-03T09:15:00+05:30',
    },
    {
      id: 'AUD-099',
      storeId: null,
      actorName: 'Dev Sharma (Admin)',
      actorRole: 'admin',
      action: 'STORE_VERIFIED',
      entity: 'TENANT-05',
      details: 'Store verified and activated for Bengaluru patient search',
      beforeValue: 'pending',
      afterValue: 'active',
      requestId: 'req-9752f',
      createdAt: '2026-12-02T17:40:00+05:30',
    },
  ];

  const backups: BackupSnapshot[] = [
    {
      id: 'SNAP-2026-12-03-0400',
      createdAt: '2026-12-03T04:00:00+05:30',
      operatorName: 'Scheduled Backup Job',
      storeCount: 5,
      batchCount: 17,
      invoiceCount: 7,
      reconciledStatus: 'passed',
      lastRestoreTestedAt: '2026-12-03T04:12:00+05:30',
    },
  ];

  return {
    stores,
    users,
    medicines,
    batches,
    movements,
    suppliers,
    purchaseOrders,
    sales,
    expenses,
    dailyCloses,
    auditEvents,
    backups,
    patientSubscriptions: [],
  };
}

export class MediStockLedger {
  private state: DatabaseState;
  private sessions = new Map<string, SessionRecord>();
  private loginFailures = new Map<string, { count: number; resetAt: number }>();
  private writeLock: Promise<void> = Promise.resolve();

  constructor() {
    this.state = this.loadOrInit();
  }

  private loadOrInit(): DatabaseState {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as DatabaseState;
        if (parsed && Array.isArray(parsed.stores) && Array.isArray(parsed.batches)) {
          return parsed;
        }
      }
    } catch {
      // Fallback to fresh seed if file is corrupted
    }
    const seed = createSeedState();
    this.persistSync(seed);
    return seed;
  }

  private persistSync(snapshot: DatabaseState = this.state): void {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(snapshot, null, 2), 'utf-8');
    fs.renameSync(tmp, DB_FILE);
  }

  public async withTransaction<T>(fn: (db: DatabaseState) => T | Promise<T>): Promise<T> {
    const prev = this.writeLock;
    let release!: () => void;
    this.writeLock = new Promise<void>((res) => {
      release = res;
    });
    await prev;
    try {
      const result = await fn(this.state);
      this.persistSync(this.state);
      return result;
    } finally {
      release();
    }
  }

  public getState(): DatabaseState {
    return this.state;
  }

  public createSession(userId: string): SessionRecord {
    const token = crypto.randomBytes(32).toString('hex');
    const now = Date.now();
    const record: SessionRecord = {
      token,
      userId,
      createdAt: now,
      expiresAt: now + 12 * 60 * 60 * 1000,
    };
    this.sessions.set(token, record);
    return record;
  }

  public getSession(token: string): SessionRecord | null {
    const rec = this.sessions.get(token);
    if (!rec) return null;
    if (Date.now() > rec.expiresAt) {
      this.sessions.delete(token);
      return null;
    }
    return rec;
  }

  public deleteSession(token: string): void {
    this.sessions.delete(token);
  }

  public checkLoginThrottle(key: string): { allowed: boolean; retryAfterSec?: number } {
    const now = Date.now();
    const entry = this.loginFailures.get(key);
    if (!entry) return { allowed: true };
    if (now > entry.resetAt) {
      this.loginFailures.delete(key);
      return { allowed: true };
    }
    if (entry.count >= 5) {
      return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
    }
    return { allowed: true };
  }

  public recordLoginFailure(key: string): void {
    const now = Date.now();
    const entry = this.loginFailures.get(key);
    if (!entry || now > entry.resetAt) {
      this.loginFailures.set(key, { count: 1, resetAt: now + 5 * 60 * 1000 });
    } else {
      entry.count += 1;
    }
  }

  public clearLoginFailures(key: string): void {
    this.loginFailures.delete(key);
  }

  public appendAudit(event: Omit<AuditEvent, 'id' | 'createdAt' | 'requestId'> & { requestId?: string }): AuditEvent {
    const created: AuditEvent = {
      id: `AUD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      requestId: event.requestId ?? `req-${crypto.randomUUID().slice(0, 8)}`,
      createdAt: new Date().toISOString(),
      ...event,
    };
    this.state.auditEvents.unshift(created);
    return created;
  }

  public sanitizeUser(u: StoredUser): UserAccount {
    const { passwordHash: _ignored, ...safe } = u;
    return safe;
  }

  public registerStoreAndOwner(input: {
    storeName: string;
    city: string;
    address: string;
    phone: string;
    licenceNo: string;
    gstin: string;
    ownerName: string;
    email: string;
    password: string;
  }): { store: Store; user: UserAccount } {
    const normalizedEmail = input.email.trim().toLowerCase();
    if (this.state.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      throw new Error('EMAIL_EXISTS');
    }
    const storeId = `TENANT-${String(this.state.stores.length + 1).padStart(2, '0')}`;
    const store: Store = {
      id: storeId,
      name: input.storeName.trim(),
      shortName: input.storeName.trim().split(' ').slice(0, 2).join(' '),
      city: input.city.trim() || 'Bengaluru',
      address: input.address.trim(),
      distanceKm: 2.5,
      phone: input.phone.trim(),
      ownerName: input.ownerName.trim(),
      licenceNo: input.licenceNo.trim(),
      gstin: input.gstin.trim(),
      status: 'pending',
      lastStockUpdatedAt: new Date().toISOString(),
    };
    const initials = input.ownerName
      .trim()
      .split(/\s+/)
      .map((s) => s[0]?.toUpperCase() ?? '')
      .join('')
      .slice(0, 2);

    const user: StoredUser = {
      id: `USR-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
      name: input.ownerName.trim(),
      initials: initials || 'OW',
      email: normalizedEmail,
      passwordHash: hashPassword(input.password),
      role: 'owner',
      storeId,
      shiftLabel: 'Owner • Shift 1',
      status: 'active',
      permissions: { canViewExpenses: true, canApproveReturns: true, canAdjustStock: true },
    };

    this.state.stores.push(store);
    this.state.users.push(user);
    this.appendAudit({
      storeId,
      actorName: `${user.name} (Owner)`,
      actorRole: 'owner',
      action: 'STORE_REGISTERED',
      entity: storeId,
      details: `New store ${store.name} submitted for admin verification`,
    });
    return { store, user: this.sanitizeUser(user) };
  }

  public addStaffUser(input: {
    storeId: string;
    name: string;
    email: string;
    role: UserRole;
    permissions: UserPermissions;
    actorName: string;
  }): UserAccount {
    const normalizedEmail = input.email.trim().toLowerCase();
    if (this.state.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      throw new Error('DUPLICATE_STAFF_EMAIL');
    }
    const initials = input.name
      .trim()
      .split(/\s+/)
      .map((s) => s[0]?.toUpperCase() ?? '')
      .join('')
      .slice(0, 2);
    const created: StoredUser = {
      id: `USR-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
      name: input.name.trim(),
      initials: initials || 'ST',
      email: normalizedEmail,
      passwordHash: hashPassword('medistock123'),
      role: input.role === 'admin' ? 'pharmacist' : input.role,
      storeId: input.storeId,
      shiftLabel: input.role === 'owner' ? 'Owner • Shift 2' : 'Pharmacist • Counter 2',
      status: 'active',
      permissions: input.permissions,
    };
    this.state.users.push(created);
    this.appendAudit({
      storeId: input.storeId,
      actorName: input.actorName,
      actorRole: 'owner',
      action: 'STAFF_INVITED',
      entity: created.id,
      details: `Staff account provisioned for ${created.name} (${created.email})`,
    });
    return this.sanitizeUser(created);
  }
}

export function isBatchExpired(expiryDate: string, referenceDate = '2026-12-03'): boolean {
  return expiryDate <= referenceDate;
}

export function daysUntilExpiry(expiryDate: string, referenceDate = '2026-12-03'): number {
  const ref = new Date(`${referenceDate}T00:00:00Z`).getTime();
  const exp = new Date(`${expiryDate}T00:00:00Z`).getTime();
  return Math.ceil((exp - ref) / (1000 * 60 * 60 * 24));
}

export function formatISTTimeLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Updated recently';
  const hh = d.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `Updated ${hh} IST`;
}
