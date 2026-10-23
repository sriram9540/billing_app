import test from 'node:test';
import assert from 'node:assert/strict';
import { getDensitySettings, paginateBillItems } from './pagination.ts';
import { BillItem } from '../types/index.ts';

function createMockItems(count: number): BillItem[] {
  return Array.from({ length: count }, (_, i) => ({
    productId: `prod-${i + 1}`,
    barcode: `WINS-BARCODE-${i + 1}`,
    name: `Sample product ${i + 1}`,
    qty: 1,
    mrp: 100 + i * 10,
    rate: 90 + i * 10,
    amount: 90 + i * 10,
  }));
}

test('getDensitySettings: scales correctly from 1 to 6 items (spacious)', () => {
  const d1 = getDensitySettings(1);
  assert.equal(d1.mode, 'spacious');
  assert.equal(d1.fontSizePt, 10.5);

  const d6 = getDensitySettings(6);
  assert.equal(d6.mode, 'spacious');
  assert.equal(d6.fontSizePt, 10.5);
});

test('getDensitySettings: scales to compact for 7 to 15 items without dropping below 8.5pt minimum', () => {
  const d7 = getDensitySettings(7);
  assert.equal(d7.mode, 'compact');
  assert.equal(d7.fontSizePt >= 8.5, true);

  const d15 = getDensitySettings(15);
  assert.equal(d15.mode, 'compact');
  assert.equal(d15.fontSizePt >= 8.5, true);
});

test('paginateBillItems: single page for counts from 1 to 15', () => {
  for (const count of [1, 5, 10, 15]) {
    const items = createMockItems(count);
    const pages = paginateBillItems(items);
    assert.equal(pages.length, 1, `Failed for count ${count}`);
    assert.equal(pages[0].pageNumber, 1);
    assert.equal(pages[0].totalPages, 1);
    assert.equal(pages[0].items.length, count);
    assert.equal(pages[0].showTotals, true);
  }
});

test('paginateBillItems: 16 items cleanly splits into 2 pages with totals never alone', () => {
  const items = createMockItems(16);
  const pages = paginateBillItems(items);
  assert.equal(pages.length, 2);
  assert.equal(pages[0].pageNumber, 1);
  assert.equal(pages[0].totalPages, 2);
  assert.equal(pages[0].showTotals, false);
  assert.equal(pages[0].items.length, 14);

  assert.equal(pages[1].pageNumber, 2);
  assert.equal(pages[1].totalPages, 2);
  assert.equal(pages[1].items.length, 2); // Has rows! Totals are NOT alone on page!
  assert.equal(pages[1].showTotals, true);
});

test('paginateBillItems: 30 items splits cleanly across multiple pages with totals on last page', () => {
  const items = createMockItems(30);
  const pages = paginateBillItems(items);
  assert.equal(pages.length >= 2, true);

  const lastPage = pages[pages.length - 1];
  assert.equal(lastPage.isLastPage, true);
  assert.equal(lastPage.showTotals, true);
  assert.equal(lastPage.items.length > 0, true); // Totals block never alone
  const totalItemCount = pages.reduce((sum, p) => sum + p.items.length, 0);
  assert.equal(totalItemCount, 30);
});
