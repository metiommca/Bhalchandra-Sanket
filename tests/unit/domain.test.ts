import { describe, expect, it } from 'vitest';
import type { Batch, Medicine } from '../../src/shared/types.ts';
import { computeStoreAlerts } from '../../backend/services/inventory.service.ts';
import { computeDemandForecasts } from '../../backend/services/staffForecast.service.ts';
import { hashPassword, verifyPassword } from '../../backend/utils/crypto.ts';
import { daysUntilExpiry, filterByPeriod, isBatchExpired } from '../../backend/utils/date.ts';
import { loginSchema } from '../../backend/validators/auth.validator.ts';
import { adjustBatchSchema } from '../../backend/validators/inventory.validator.ts';
import { createSaleSchema } from '../../backend/validators/sales.validator.ts';

describe('Crypto & Password Hashing', () => {
  it('hashes and verifies matching passwords with timing-safe comparison', () => {
    const hash = hashPassword('medistock123');
    expect(hash).toContain(':');
    expect(verifyPassword('medistock123', hash)).toBe(true);
    expect(verifyPassword('wrong-password', hash)).toBe(false);
    expect(verifyPassword('medistock123', 'malformed')).toBe(false);
  });
});

describe('Date & Expiry Rules', () => {
  it('treats expiryDate <= referenceDate as expired', () => {
    expect(isBatchExpired('2026-12-03', '2026-12-03')).toBe(true);
    expect(isBatchExpired('2026-11-30', '2026-12-03')).toBe(true);
    expect(isBatchExpired('2026-12-04', '2026-12-03')).toBe(false);
    expect(daysUntilExpiry('2026-12-18', '2026-12-03')).toBe(15);
  });

  it('filters period ranges accurately', () => {
    expect(filterByPeriod('2026-12-03T10:00:00+05:30', 'today', '2026-12-03')).toBe(true);
    expect(filterByPeriod('2026-12-02T10:00:00+05:30', 'today', '2026-12-03')).toBe(false);
    expect(filterByPeriod('2026-12-01T10:00:00+05:30', '7d', '2026-12-03')).toBe(true);
    expect(filterByPeriod('2026-11-20T10:00:00+05:30', '7d', '2026-12-03')).toBe(false);
  });
});

describe('Store Alert Computation', () => {
  const meds: Medicine[] = [
    {
      id: 'MED-1',
      name: 'Med A',
      strength: '500 mg',
      form: 'Tablet',
      packSize: '10s',
      barcode: '123',
      mrp: 50,
      gstRate: 12,
      reorderThreshold: 20,
      requiresPrescription: false,
      status: 'active',
    },
  ];

  it('categorizes expiring, low-stock, and quarantined batches while ignoring disposed', () => {
    const batches: Batch[] = [
      {
        id: 'B1',
        storeId: 'T1',
        medicineId: 'MED-1',
        medicineName: 'Med A',
        form: 'Tablet',
        batchCode: 'C1',
        expiryDate: '2026-12-20',
        costPrice: 30,
        sellingPrice: 50,
        quantity: 100,
        initialQuantity: 100,
        status: 'available',
        receivedAt: '2026-11-01T00:00:00Z',
      },
      {
        id: 'B2',
        storeId: 'T1',
        medicineId: 'MED-1',
        medicineName: 'Med A',
        form: 'Tablet',
        batchCode: 'C2',
        expiryDate: '2027-06-01',
        costPrice: 30,
        sellingPrice: 50,
        quantity: 10,
        initialQuantity: 50,
        status: 'available',
        receivedAt: '2026-11-01T00:00:00Z',
      },
      {
        id: 'B3',
        storeId: 'T1',
        medicineId: 'MED-1',
        medicineName: 'Med A',
        form: 'Tablet',
        batchCode: 'C3',
        expiryDate: '2026-11-01',
        costPrice: 30,
        sellingPrice: 50,
        quantity: 5,
        initialQuantity: 5,
        status: 'quarantined',
        receivedAt: '2026-10-01T00:00:00Z',
      },
      {
        id: 'B4',
        storeId: 'T1',
        medicineId: 'MED-1',
        medicineName: 'Med A',
        form: 'Tablet',
        batchCode: 'C4',
        expiryDate: '2026-10-01',
        costPrice: 30,
        sellingPrice: 50,
        quantity: 0,
        initialQuantity: 5,
        status: 'disposed',
        receivedAt: '2026-09-01T00:00:00Z',
      },
    ];

    const alerts = computeStoreAlerts(batches, meds, '2026-12-03');
    expect(alerts.map((a) => `${a.batchId}:${a.category}`)).toEqual([
      'B1:expiring',
      'B2:low-stock',
      'B3:quarantined',
    ]);
  });
});

describe('Demand Forecast Logic', () => {
  it('suppresses forecast when historyDays < 3 and computes forecast + MAPE when >= 3', () => {
    const meds = [{ id: 'M1', name: 'Paracetamol', reorderThreshold: 20 }];
    const stockMap = new Map([['M1', 30]]);
    const dailyMap = new Map([
      [
        'M1',
        new Map([
          ['2026-12-01', 10],
          ['2026-12-02', 20],
          ['2026-12-03', 30],
        ]),
      ],
    ]);

    const suppressed = computeDemandForecasts({
      medicines: meds,
      eligibleStockByMed: stockMap,
      dailyUnitsByMed: dailyMap,
      historyDays: 2,
      leadDays: 2,
    });
    expect(suppressed[0].sufficientData).toBe(false);
    expect(suppressed[0].suggestedReorderQty).toBe(0);

    const active = computeDemandForecasts({
      medicines: meds,
      eligibleStockByMed: stockMap,
      dailyUnitsByMed: dailyMap,
      historyDays: 3,
      leadDays: 2,
    });
    expect(active[0].sufficientData).toBe(true);
    expect(active[0].avgDailyDemand).toBe(20);
    expect(active[0].forecast7d).toBe(140);
    expect(active[0].suggestedReorderQty).toBe(130); // 140 + 20 - 30
    expect(active[0].errorMape).toBeGreaterThan(0);
  });
});

describe('Zod Validators', () => {
  it('rejects invalid login, zero adjustment delta, and empty sale items', () => {
    expect(loginSchema.safeParse({ email: 'bad', password: '' }).success).toBe(false);
    expect(adjustBatchSchema.safeParse({ delta: 0, reason: 'test' }).success).toBe(false);
    expect(
      createSaleSchema.safeParse({
        idempotencyKey: 'k1',
        paymentMethod: 'UPI',
        paymentConfirmed: true,
        items: [],
      }).success
    ).toBe(false);
  });
});
