import test from 'node:test';
import assert from 'node:assert/strict';
import { TemporaryReversibleCipher, activePriceCipher } from './stickerCrypto.ts';

test('TemporaryReversibleCipher: encrypts and decrypts price correctly', () => {
  const cipher = new TemporaryReversibleCipher('TEST_KEY');
  const price = 115.5;
  const encrypted = cipher.encryptPrice(price);

  assert.match(encrypted, /^TMP-[0-9A-F]+$/);
  const decrypted = cipher.decryptPrice(encrypted);
  assert.equal(decrypted, 115.5);
});

test('TemporaryReversibleCipher: clearly identifies as temporary in scheme label', () => {
  assert.match(activePriceCipher.getSchemeLabel(), /TEMPORARY/);
  assert.match(activePriceCipher.getSchemeLabel(), /NOT SECURE/);
});

test('TemporaryReversibleCipher: handles invalid input safely without crashing', () => {
  assert.equal(activePriceCipher.decryptPrice(''), null);
  assert.equal(activePriceCipher.decryptPrice('NOT-A-TMP'), null);
  assert.equal(activePriceCipher.decryptPrice('TMP-ZZZZ'), null);
});
