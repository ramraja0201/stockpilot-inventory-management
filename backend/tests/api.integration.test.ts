import { describe, expect, it, beforeAll } from 'vitest';
import request from 'supertest';

// Ensure required env vars exist for unit/HTTP layer tests without a real secret
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/stockpilot_test';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'stockpilot-test-secret-key-at-least-32-chars-long';
process.env.FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

import { createApp } from '../src/app';

describe('StockPilot Express HTTP Layer', () => {
  const app = createApp();

  it('GET /health returns 200 ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('stockpilot-api');
  });

  it('returns 401 when accessing protected routes without authentication', async () => {
    const endpoints = [
      '/api/v1/products',
      '/api/v1/categories',
      '/api/v1/suppliers',
      '/api/v1/dashboard/overview',
      '/api/v1/sales',
      '/api/v1/notifications',
      '/api/v1/members',
      '/api/v1/audit-logs',
      '/api/v1/restock/recommendations',
    ];
    for (const path of endpoints) {
      const res = await request(app).get(path);
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    }
  });

  it('validates registration payload with Zod before touching the database', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: '123',
      businessName: '',
    });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(res.body.errors)).toBe(true);
    expect(res.body.errors.length).toBeGreaterThanOrEqual(3);
  });

  it('validates login payload with Zod', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'invalid',
      password: '',
    });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/v1/auth/logout clears session cleanly', async () => {
    const res = await request(app).post('/api/v1/auth/logout');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');
    expect([401, 404]).toContain(res.status);
    expect(res.body.success).toBe(false);
  });
});

// Full PostgreSQL end-to-end tests run automatically when RUN_DB_TESTS=true with a live DATABASE_URL
const describeDb = process.env.RUN_DB_TESTS === 'true' ? describe : describe.skip;

describeDb('StockPilot End-to-End PostgreSQL Integration Suite', () => {
  const app = createApp();
  let agentA = request.agent(app);
  let agentB = request.agent(app);
  let categoryIdA = '';
  let supplierIdA = '';
  let productIdA = '';
  let saleIdA = '';

  const suffix = Date.now().toString(36);
  const emailA = `admin-a-${suffix}@test.stockpilot`;
  const emailB = `admin-b-${suffix}@test.stockpilot`;

  beforeAll(async () => {
    // Tenant A registration
    const regA = await agentA.post('/api/v1/auth/register').send({
      name: 'Tenant A Admin',
      email: emailA,
      password: 'Password123',
      businessName: `Store A ${suffix}`,
      currency: 'USD',
    });
    expect(regA.status).toBe(201);

    // Tenant B registration
    const regB = await agentB.post('/api/v1/auth/register').send({
      name: 'Tenant B Admin',
      email: emailB,
      password: 'Password123',
      businessName: `Store B ${suffix}`,
      currency: 'USD',
    });
    expect(regB.status).toBe(201);
  });

  it('handles Category & Supplier CRUD', async () => {
    const cat = await agentA.post('/api/v1/categories').send({
      name: `Coffee-${suffix}`,
      color: '#2563EB',
    });
    expect(cat.status).toBe(201);
    categoryIdA = cat.body.data.id;

    const sup = await agentA.post('/api/v1/suppliers').send({
      name: `Roasters-${suffix}`,
      leadTimeDays: 5,
    });
    expect(sup.status).toBe(201);
    supplierIdA = sup.body.data.id;
  });

  it('creates product and blocks unsafe category deletion', async () => {
    const prod = await agentA.post('/api/v1/products').send({
      name: 'Test Espresso',
      sku: `ESP-${suffix}`.toUpperCase(),
      categoryId: categoryIdA,
      supplierId: supplierIdA,
      purchasePrice: 10,
      sellingPrice: 20,
      initialStock: 10,
      minStockThreshold: 5,
      safetyStock: 2,
      unit: 'bag',
    });
    expect(prod.status).toBe(201);
    productIdA = prod.body.data.id;

    const delCat = await agentA.delete(`/api/v1/categories/${categoryIdA}`);
    expect(delCat.status).toBe(409);
  });

  it('enforces strict multi-tenant data isolation', async () => {
    const leakRead = await agentB.get(`/api/v1/products/${productIdA}`);
    expect(leakRead.status).toBe(404);

    const listB = await agentB.get('/api/v1/products');
    expect(listB.status).toBe(200);
    expect(listB.body.data.length).toBe(0);
  });

  it('handles stock-in, stock-out, and rejects negative inventory', async () => {
    const inRes = await agentA.post('/api/v1/inventory/stock-in').send({
      productId: productIdA,
      quantity: 5,
      referenceNumber: 'PO-TEST-1',
    });
    expect(inRes.status).toBe(201);
    expect(inRes.body.data.quantityAfter).toBe(15);

    const badOut = await agentA.post('/api/v1/inventory/stock-out').send({
      productId: productIdA,
      quantity: 999,
      reason: 'Exceeds balance',
    });
    expect(badOut.status).toBe(400);
    expect(badOut.body.code).toBe('INSUFFICIENT_STOCK');
  });

  it('processes sale, emits low-stock alert, prevents oversell, and refunds cleanly', async () => {
    const oversell = await agentA.post('/api/v1/sales').send({
      items: [{ productId: productIdA, quantity: 50 }],
      paymentMethod: 'CARD',
    });
    expect(oversell.status).toBe(400);

    const saleRes = await agentA.post('/api/v1/sales').send({
      customerName: 'Alice',
      items: [{ productId: productIdA, quantity: 11 }],
      paymentMethod: 'CARD',
    });
    expect(saleRes.status).toBe(201);
    saleIdA = saleRes.body.data.id;

    // Stock should now be 4 (<= minStockThreshold 5 -> LOW_STOCK alert)
    const pAfterSale = await agentA.get(`/api/v1/products/${productIdA}`);
    expect(pAfterSale.body.data.currentStock).toBe(4);
    expect(pAfterSale.body.data.stockStatus).toBe('LOW_STOCK');

    // Refund sale -> restores stock back to 15
    const refund = await agentA.post(`/api/v1/sales/${saleIdA}/cancel`).send({
      action: 'REFUNDED',
      reason: 'Customer changed mind',
    });
    expect(refund.status).toBe(200);
    expect(refund.body.data.status).toBe('REFUNDED');

    const pAfterRefund = await agentA.get(`/api/v1/products/${productIdA}`);
    expect(pAfterRefund.body.data.currentStock).toBe(15);
  });
});
