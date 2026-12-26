import { describe, expect, it } from 'vitest';
import { calculateRestockRecommendation } from '../src/services/restock.service';
import { computeAlertState } from '../src/services/notification.service';
import { escapeCsvCell, toCsv, slugify } from '../src/utils/csv';
import { generateResetToken, hashPassword, hashResetToken, verifyPassword } from '../src/utils/password';

describe('Smart Restock Intelligence Engine', () => {
  it('flags out-of-stock products as CRITICAL with positive reorder qty', () => {
    const res = calculateRestockRecommendation({
      currentStock: 0,
      minStockThreshold: 10,
      safetyStock: 5,
      leadTimeDays: 7,
      unitsSoldInWindow: 30,
      windowDays: 30,
    });
    expect(res.needsRestock).toBe(true);
    expect(res.priority).toBe('CRITICAL');
    expect(res.avgDailySales).toBe(1);
    expect(res.daysOfCover).toBe(0);
    expect(res.suggestedReorderQty).toBeGreaterThanOrEqual(26);
    expect(res.reason).toContain('Out of stock');
  });

  it('flags CRITICAL when days of cover <= supplier lead time', () => {
    const res = calculateRestockRecommendation({
      currentStock: 6,
      minStockThreshold: 5,
      safetyStock: 4,
      leadTimeDays: 7,
      unitsSoldInWindow: 60,
      windowDays: 30,
    });
    expect(res.needsRestock).toBe(true);
    expect(res.priority).toBe('CRITICAL');
    expect(res.daysOfCover).toBe(3);
  });

  it('flags HIGH when stock <= minStockThreshold without imminent lead-time stockout', () => {
    const res = calculateRestockRecommendation({
      currentStock: 8,
      minStockThreshold: 10,
      safetyStock: 5,
      leadTimeDays: 5,
      unitsSoldInWindow: 0,
      windowDays: 30,
    });
    expect(res.needsRestock).toBe(true);
    expect(res.priority).toBe('HIGH');
    expect(res.suggestedReorderQty).toBeGreaterThan(0);
  });

  it('returns needsRestock=false when well-stocked above reorder point', () => {
    const res = calculateRestockRecommendation({
      currentStock: 100,
      minStockThreshold: 10,
      safetyStock: 5,
      leadTimeDays: 7,
      unitsSoldInWindow: 30,
      windowDays: 30,
    });
    expect(res.needsRestock).toBe(false);
    expect(res.suggestedReorderQty).toBe(0);
  });
});

describe('Alert state computation', () => {
  it('computes OUT, LOW, and OK states accurately', () => {
    expect(computeAlertState(0, 5)).toBe('OUT');
    expect(computeAlertState(5, 5)).toBe('LOW');
    expect(computeAlertState(6, 5)).toBe('OK');
  });
});

describe('Security & CSV helpers', () => {
  it('hashes and verifies passwords with bcrypt', async () => {
    const hash = await hashPassword('SecurePass123');
    expect(hash).not.toBe('SecurePass123');
    expect(await verifyPassword('SecurePass123', hash)).toBe(true);
    expect(await verifyPassword('WrongPass', hash)).toBe(false);
  });

  it('generates deterministic SHA-256 reset token hashes', () => {
    const { rawToken, tokenHash } = generateResetToken();
    expect(rawToken.length).toBeGreaterThanOrEqual(32);
    expect(hashResetToken(rawToken)).toBe(tokenHash);
  });

  it('neutralizes CSV formula injection and escapes quotes', () => {
    expect(escapeCsvCell('=CMD|"/c calc"!A0')).toContain("'=CMD");
    expect(escapeCsvCell('Hello, "World"')).toBe('"Hello, ""World"""');
    const csv = toCsv(['Name', 'Value'], [['Item A', 10]]);
    expect(csv).toBe('Name,Value\nItem A,10');
  });

  it('slugifies business names cleanly', () => {
    expect(slugify('StockPilot Demo Mart!!')).toBe('stockpilot-demo-mart');
  });
});
