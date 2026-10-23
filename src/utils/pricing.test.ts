import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeProductForTier, calculateBillTotals, formatAmount } from './pricing.ts';
import { Product, BillItem } from '../types/index.ts';

const mockProduct: Product = {
  id: 'prod-001',
  name: 'Sample product 1',
  mrp: 120.0,
  purchasePrice: 60.0,
  customerPrice: 115.0,
  mechanicPrice: 100.0,
  wholesalePrice: 90.0,
  bargainPrice: 110.0,
  barcode: 'ST-A1B2C3D4',
  createdAt: '2026-10-23T00:00:00.000Z',
  updatedAt: '2026-10-23T00:00:00.000Z',
};

test('sanitizeProductForTier: Customer tier gets only Customer price and MRP, no purchase or other tier prices', () => {
  const sanitized = sanitizeProductForTier(mockProduct, 'customer');
  assert.equal(sanitized.tierPrice, 115.0);
  assert.equal(sanitized.mrp, 120.0);
  assert.equal((sanitized as unknown as Record<string, unknown>).purchasePrice, undefined);
  assert.equal((sanitized as unknown as Record<string, unknown>).wholesalePrice, undefined);
  assert.equal((sanitized as unknown as Record<string, unknown>).mechanicPrice, undefined);
  assert.equal((sanitized as unknown as Record<string, unknown>).bargainPrice, undefined);
});

test('sanitizeProductForTier: Mechanic tier gets only Mechanic price, no customer or wholesale price', () => {
  const sanitized = sanitizeProductForTier(mockProduct, 'mechanic');
  assert.equal(sanitized.tierPrice, 100.0);
  assert.equal((sanitized as unknown as Record<string, unknown>).customerPrice, undefined);
  assert.equal((sanitized as unknown as Record<string, unknown>).wholesalePrice, undefined);
  assert.equal((sanitized as unknown as Record<string, unknown>).purchasePrice, undefined);
});

test('sanitizeProductForTier: Wholesale tier gets only Wholesale price', () => {
  const sanitized = sanitizeProductForTier(mockProduct, 'wholesale');
  assert.equal(sanitized.tierPrice, 90.0);
  assert.equal((sanitized as unknown as Record<string, unknown>).customerPrice, undefined);
  assert.equal((sanitized as unknown as Record<string, unknown>).mechanicPrice, undefined);
});

test('calculateBillTotals: accurately sums 6 items matching sample customer bill', () => {
  const items: BillItem[] = [
    { productId: '1', barcode: 'B1', name: 'Sample product 1', qty: 2, mrp: 120.0, rate: 115.0, amount: 230.0 },
    { productId: '2', barcode: 'B2', name: 'Sample product 2', qty: 1, mrp: 350.0, rate: 340.0, amount: 340.0 },
    { productId: '3', barcode: 'B3', name: 'Sample product 3', qty: 3, mrp: 80.0, rate: 75.0, amount: 225.0 },
    { productId: '4', barcode: 'B4', name: 'Sample product 4', qty: 1, mrp: 640.0, rate: 620.0, amount: 620.0 },
    { productId: '5', barcode: 'B5', name: 'Sample product 5', qty: 4, mrp: 45.0, rate: 42.0, amount: 168.0 },
    { productId: '6', barcode: 'B6', name: 'Sample product 6', qty: 2, mrp: 210.0, rate: 200.0, amount: 400.0 },
  ];

  const totals = calculateBillTotals(items);
  assert.equal(totals.totalItems, 6);
  assert.equal(totals.totalQty, 13);
  assert.equal(totals.grandTotal, 1983.0);
});

test('formatAmount: formats numbers without currency symbol', () => {
  assert.equal(formatAmount(1983), '1,983.00');
  assert.equal(formatAmount(120), '120.00');
  assert.equal(formatAmount(0), '0.00');
});
