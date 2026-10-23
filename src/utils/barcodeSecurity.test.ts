import test from 'node:test';
import assert from 'node:assert/strict';
import { generateUniqueBarcode, isValidAppBarcode } from './barcodeSecurity.ts';

test('generateUniqueBarcode: produces valid opaque app barcode', () => {
  const used = new Set<string>();
  const code = generateUniqueBarcode(used);
  assert.match(code, /^WINS-[A-Z0-9]{8}-[A-F0-9]{2}$/);
  assert.equal(isValidAppBarcode(code), true);
});

test('generateUniqueBarcode: guarantees uniqueness and avoids reused codes', () => {
  const used = new Set<string>();
  const generatedCodes = new Set<string>();

  for (let i = 0; i < 50; i++) {
    const code = generateUniqueBarcode(used);
    assert.equal(used.has(code), false);
    assert.equal(generatedCodes.has(code), false);
    used.add(code);
    generatedCodes.add(code);
  }
  assert.equal(generatedCodes.size, 50);
});

test('isValidAppBarcode: rejects foreign or corrupted barcodes', () => {
  assert.equal(isValidAppBarcode('1234567890123'), false);
  assert.equal(isValidAppBarcode('QR-UNKNOWN-CODE'), false);
  assert.equal(isValidAppBarcode('WINS-INVALID-99'), false);
  assert.equal(isValidAppBarcode(''), false);
});
