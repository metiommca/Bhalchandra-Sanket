import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApiApp } from '../../backend/app.ts';
import { OutboxWorker } from '../../backend/jobs/outboxWorker.ts';
import { OutboxEventModel } from '../../backend/models/OutboxEvent.model.ts';
import { startTestMongoReplicaSet, type TestMongoContext } from './mongoTestHarness.ts';

process.env.REFERENCE_DATE = '2026-12-03';
process.env.NODE_ENV = 'test';

describe('MediStock Production Backend Integration Tests', () => {
  let mongo: TestMongoContext;
  const app = createApiApp();

  let ownerToken = '';
  let pharmacistToken = '';
  let adminToken = '';

  beforeAll(async () => {
    mongo = await startTestMongoReplicaSet();
  });

  afterAll(async () => {
    await mongo.stop();
  });

  it('exposes health and readiness endpoints on /api and /api/v1', async () => {
    const h1 = await request(app).get('/api/health');
    expect(h1.status).toBe(200);
    expect(h1.body.status).toBe('ok');
    expect(h1.headers['x-request-id']).toBeDefined();

    const r1 = await request(app).get('/api/v1/ready');
    expect(r1.status).toBe(200);
    expect(r1.body.db).toBe('connected');
  });

  it('enforces public patient discovery rules (verified stores only, excludes expired/quarantined, no substitutes)', async () => {
    const search = await request(app).get('/api/public/medicines?q=Metformin&city=Bengaluru');
    expect(search.status).toBe(200);
    expect(search.body.disclaimer).toContain('No clinical substitutes');
    const med = search.body.results.find(
      (r: { medicine: { id: string } }) => r.medicine.id === 'MED-MET-500'
    );
    expect(med).toBeDefined();
    // TENANT-04 is pending so must NOT be counted
    expect(med.verifiedStoreCount).toBe(4);

    const avail = await request(app).get('/api/public/medicines/MED-MET-500/availability?city=Bengaluru');
    expect(avail.status).toBe(200);
    const storeIds = avail.body.stores.map((s: { store: { id: string } }) => s.store.id);
    expect(storeIds).not.toContain('TENANT-04');

    // Quarantined expired medicine (Cefixime BAT-04) must have 0 verified availability
    const cfxAvail = await request(app).get('/api/public/medicines/MED-CFX-200/availability');
    expect(cfxAvail.status).toBe(200);
    expect(cfxAvail.body.stores).toHaveLength(0);

    // Patient alert subscribe & unsubscribe
    const sub = await request(app)
      .post('/api/public/alerts/subscribe')
      .send({ medicineId: 'MED-CFX-200', email: 'meera@example.com' });
    expect(sub.status).toBe(200);
    expect(sub.body.subscription.active).toBe(true);

    const unsub = await request(app)
      .post('/api/public/alerts/unsubscribe')
      .send({ medicineId: 'MED-CFX-200', email: 'meera@example.com' });
    expect(unsub.status).toBe(200);
    expect(unsub.body.unsubscribed).toBe(true);
  });

  it('authenticates users, supports rotating refresh cookies, and blocks invalid logins', async () => {
    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'asha@arogyacare.in', password: 'wrong' });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.success).toBe(false);
    expect(badLogin.body.code).toBe('UNAUTHORIZED');

    // Portal role mismatch
    const roleMismatch = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ravi@arogyacare.in', password: 'medistock123', portalRole: 'owner' });
    expect(roleMismatch.status).toBe(401);

    const ownerLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'asha@arogyacare.in', password: 'medistock123', portalRole: 'owner' });
    expect(ownerLogin.status).toBe(200);
    expect(ownerLogin.body.token).toBeTruthy();
    ownerToken = ownerLogin.body.token;
    const cookies = ownerLogin.headers['set-cookie'];
    expect(cookies).toBeDefined();

    // Refresh rotates cookie & issues new token
    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', cookies);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.token).toBeTruthy();
    ownerToken = refreshRes.body.token;

    // Reusing old refresh token triggers reuse detection (401)
    const reuseRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', cookies);
    expect(reuseRes.status).toBe(401);

    // Re-login owner, pharmacist, admin
    const o2 = await request(app)
      .post('/api/auth/login')
      .send({ email: 'asha@arogyacare.in', password: 'medistock123', portalRole: 'owner' });
    ownerToken = o2.body.token;

    const p1 = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ravi@arogyacare.in', password: 'medistock123', portalRole: 'pharmacist' });
    pharmacistToken = p1.body.token;

    const a1 = await request(app)
      .post('/api/auth/login')
      .send({ email: 'dev@medistock.in', password: 'medistock123', portalRole: 'admin' });
    adminToken = a1.body.token;
  });

  it('enforces tenant isolation and role/permission boundaries', async () => {
    // Cross-tenant header attempt
    const crossTenant = await request(app)
      .get('/api/store/dashboard')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-store-id', 'TENANT-02');
    expect(crossTenant.status).toBe(403);

    // Pharmacist denied finance & staff
    const pharmFinance = await request(app)
      .get('/api/store/finance')
      .set('Authorization', `Bearer ${pharmacistToken}`);
    expect(pharmFinance.status).toBe(403);

    const pharmStaff = await request(app)
      .get('/api/store/staff')
      .set('Authorization', `Bearer ${pharmacistToken}`);
    expect(pharmStaff.status).toBe(403);

    // Store user denied admin route
    const ownerAdmin = await request(app)
      .get('/api/admin/stores')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerAdmin.status).toBe(403);
  });

  it('handles atomic POS checkout, concurrent last-unit contention, idempotency, and return-to-quarantine', async () => {
    // Unconfirmed payment blocked
    const unconfirmed = await request(app)
      .post('/api/store/sales')
      .set('Authorization', `Bearer ${pharmacistToken}`)
      .send({
        idempotencyKey: 'pos-unconf-1',
        paymentMethod: 'UPI',
        paymentConfirmed: false,
        items: [{ batchId: 'BAT-07', qty: 1 }],
      });
    expect(unconfirmed.status).toBe(400);

    // Quarantined batch blocked
    const quarSale = await request(app)
      .post('/api/store/sales')
      .set('Authorization', `Bearer ${pharmacistToken}`)
      .send({
        idempotencyKey: 'pos-quar-1',
        paymentMethod: 'Cash',
        paymentConfirmed: true,
        items: [{ batchId: 'BAT-04', qty: 1 }],
      });
    expect(quarSale.status).toBe(400);

    // Concurrent last-unit race on BAT-07 (seed qty = 4, requiresPrescription = true)
    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/store/sales')
        .set('Authorization', `Bearer ${pharmacistToken}`)
        .send({
          idempotencyKey: 'pos-race-a',
          prescriptionVerified: true,
          paymentMethod: 'Cash',
          paymentConfirmed: true,
          items: [{ batchId: 'BAT-07', qty: 4 }],
        }),
      request(app)
        .post('/api/store/sales')
        .set('Authorization', `Bearer ${pharmacistToken}`)
        .send({
          idempotencyKey: 'pos-race-b',
          prescriptionVerified: true,
          paymentMethod: 'Cash',
          paymentConfirmed: true,
          items: [{ batchId: 'BAT-07', qty: 4 }],
        }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const winningRes = r1.status === 201 ? r1 : r2;
    const winningKey = winningRes.body.invoice.idempotencyKey;
    const winningInvoiceId = winningRes.body.invoice.id;

    // Idempotent retry returns same invoice without second decrement
    const retryRes = await request(app)
      .post('/api/store/sales')
      .set('Authorization', `Bearer ${pharmacistToken}`)
      .send({
        idempotencyKey: winningKey,
        prescriptionVerified: true,
        paymentMethod: 'Cash',
        paymentConfirmed: true,
        items: [{ batchId: 'BAT-07', qty: 4 }],
      });
    expect(retryRes.status).toBe(200);
    expect(retryRes.body.invoice.id).toBe(winningInvoiceId);

    // Return by owner creates separate quarantined batch (never restocks BAT-07)
    const retRes = await request(app)
      .post(`/api/store/invoices/${winningInvoiceId}/return`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        batchId: 'BAT-07',
        qty: 2,
        reason: 'Cold-chain seal broken',
      });
    expect(retRes.status).toBe(200);
    expect(retRes.body.invoice.status).toBe('partially_returned');

    const batchesRes = await request(app)
      .get('/api/store/batches')
      .set('Authorization', `Bearer ${ownerToken}`);
    const bat07 = batchesRes.body.batches.find((b: { id: string }) => b.id === 'BAT-07');
    expect(bat07.quantity).toBe(0);
    expect(bat07.status).toBe('depleted');

    const retBatch = batchesRes.body.batches.find(
      (b: { batchCode: string; status: string }) =>
        b.batchCode === 'INS-2703M-RET' && b.status === 'quarantined'
    );
    expect(retBatch).toBeDefined();
    expect(retBatch.quantity).toBe(2);
  });

  it('enforces stock adjustment non-negative bounds and PO receipt guards', async () => {
    const negAdj = await request(app)
      .post('/api/store/batches/BAT-05/adjust')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ delta: -999, reason: 'Count mismatch' });
    expect(negAdj.status).toBe(400);

    // Excess PO receipt blocked without owner approval
    const excessBlocked = await request(app)
      .post('/api/store/purchase-orders/PO-8840/receive')
      .set('Authorization', `Bearer ${pharmacistToken}`)
      .send({
        medicineId: 'MED-PNT-40',
        batchCode: 'PNT-EX1',
        expiryDate: '2027-10-01',
        receiveQty: 120,
      });
    expect(excessBlocked.status).toBe(409);

    // Idempotent partial PO receipt
    const rec1 = await request(app)
      .post('/api/store/purchase-orders/PO-8840/receive')
      .set('Authorization', `Bearer ${pharmacistToken}`)
      .send({
        medicineId: 'MED-PNT-40',
        batchCode: 'PNT-2710A',
        expiryDate: '2027-10-01',
        receiveQty: 50,
        idempotencyKey: 'po-rec-1',
      });
    expect(rec1.status).toBe(200);
    expect(rec1.body.purchaseOrder.status).toBe('partial');

    const recReplay = await request(app)
      .post('/api/store/purchase-orders/PO-8840/receive')
      .set('Authorization', `Bearer ${pharmacistToken}`)
      .send({
        medicineId: 'MED-PNT-40',
        batchCode: 'PNT-2710A',
        expiryDate: '2027-10-01',
        receiveQty: 50,
        idempotencyKey: 'po-rec-1',
      });
    expect(recReplay.status).toBe(200);
    expect(recReplay.body.batch).toBeNull();
  });

  it('records expenses, corrections, daily close, staff toggle, and demand forecasts', async () => {
    const expRes = await request(app)
      .post('/api/store/expenses')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        date: '2026-12-03',
        category: 'Utilities',
        description: 'Generator fuel',
        amount: 500,
      });
    expect(expRes.status).toBe(201);
    const expId = expRes.body.expense.id;

    const corrRes = await request(app)
      .post(`/api/store/expenses/${expId}/correct`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ newAmount: 650, reason: 'Receipt verified' });
    expect(corrRes.status).toBe(200);
    expect(corrRes.body.expense.status).toBe('corrected');
    expect(corrRes.body.expense.corrections).toHaveLength(1);

    const closeRes = await request(app)
      .post('/api/store/finance/daily-close')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ countedCash: 20000 });
    expect(closeRes.status).toBe(200);
    expect(typeof closeRes.body.dailyClose.variance).toBe('number');

    const forecastRes = await request(app)
      .get('/api/store/forecast')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(forecastRes.status).toBe(200);
    expect(forecastRes.body.windowDays).toBeGreaterThanOrEqual(3);

    // Invite & disable staff immediately revokes access
    const invStaff = await request(app)
      .post('/api/store/staff/invite')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Neha Singh', email: 'neha@arogyacare.in', canAdjustStock: true });
    expect(invStaff.status).toBe(201);

    const nehaLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'neha@arogyacare.in', password: 'medistock123', portalRole: 'pharmacist' });
    expect(nehaLogin.status).toBe(200);
    const nehaToken = nehaLogin.body.token;

    const toggleRes = await request(app)
      .post(`/api/store/staff/${invStaff.body.staff.id}/toggle`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(toggleRes.status).toBe(200);
    expect(toggleRes.body.staff.status).toBe('disabled');

    const nehaBlocked = await request(app)
      .get('/api/store/medicines')
      .set('Authorization', `Bearer ${nehaToken}`);
    expect(nehaBlocked.status).toBe(401);
  });

  it('supports admin store verification, suspension, audit logs, backup restore drill, and outbox worker', async () => {
    // Verify pending store TENANT-04 -> becomes visible in patient discovery
    const verifyRes = await request(app)
      .post('/api/admin/stores/TENANT-04/verify')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.store.status).toBe('active');

    const availAfterVerify = await request(app).get(
      '/api/public/medicines/MED-MET-500/availability?city=Bengaluru'
    );
    const storeIds = availAfterVerify.body.stores.map(
      (s: { store: { id: string } }) => s.store.id
    );
    expect(storeIds).toContain('TENANT-04');

    // Backup snapshot & isolated restore test
    const snapRes = await request(app)
      .post('/api/admin/backups/snapshot')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(snapRes.status).toBe(201);
    const snapId = snapRes.body.snapshot.id;

    const restoreRes = await request(app)
      .post(`/api/admin/backups/${snapId}/restore-test`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.snapshot.reconciledStatus).toBe('passed');

    // Audit trail contains security cross-tenant event
    const auditRes = await request(app)
      .get('/api/admin/audit-logs?q=SECURITY_CROSS_TENANT')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.logs.length).toBeGreaterThanOrEqual(1);

    // Outbox worker drains queued events to completed
    const pendingBefore = await OutboxEventModel.countDocuments({ status: 'pending' });
    expect(pendingBefore).toBeGreaterThan(0);

    const worker = new OutboxWorker();
    const drained = await worker.drainOnce(50);
    expect(drained).toBeGreaterThan(0);

    const pendingAfter = await OutboxEventModel.countDocuments({ status: 'pending' });
    expect(pendingAfter).toBe(0);
  });
});
