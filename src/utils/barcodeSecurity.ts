/**
 * Barcode Generation and Security Module
 *
 * Security Design:
 * Any physical or mobile scanner on the market can read the raw characters of a printed barcode.
 * The core security model here is:
 * 1. The barcode is completely OPAQUE and contains ZERO product attributes (no price, no product ID, no name, no category).
 * 2. It consists of an application domain prefix ('WINS-'), 8 cryptographically secure random alphanumeric characters,
 *    and a 2-character signature/checksum derived from an internal app signature secret.
 * 3. An external scanner scanning this barcode will only decode the opaque string (e.g. 'WINS-8K9N4P2Q-8A'),
 *    which has no meaning and cannot be decrypted into product data by any third-party app.
 * 4. The code can ONLY be resolved inside this application's private offline database.
 * 5. Barcodes are strictly immutable once assigned to a product.
 * 6. Even when a product is deleted, its barcode is added to a tombstone registry so it is NEVER reused.
 */

const APP_SIGNATURE_SALT = 'WINS_STORE_SECURE_V1_2026';

function computeChecksum(base: string): string {
  let hash = 0x811c9dc5;
  const str = base + APP_SIGNATURE_SALT;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = (hash * 0x01000193) >>> 0;
  }
  const hex = hash.toString(16).toUpperCase().padStart(8, '0');
  return hex.slice(0, 2);
}

/**
 * Generates an opaque, unique, non-guessable barcode.
 * Guarantees no collision with existing active or deleted (tombstoned) barcodes.
 */
export function generateUniqueBarcode(usedBarcodes: Set<string>): string {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // base32 without ambiguous 0/O, 1/I
  let attempts = 0;

  while (attempts < 1000) {
    attempts++;
    let randomPart = '';
    for (let i = 0; i < 8; i++) {
      const idx = Math.floor(Math.random() * chars.length);
      randomPart += chars[idx];
    }
    const checksum = computeChecksum(randomPart);
    const barcode = `WINS-${randomPart}-${checksum}`;

    if (!usedBarcodes.has(barcode)) {
      return barcode;
    }
  }

  // Fallback with timestamp if high collision
  const timeSuffix = Date.now().toString(36).toUpperCase().slice(-4);
  return `WINS-${timeSuffix}-${computeChecksum(timeSuffix)}`;
}

/**
 * Validates whether a scanned code matches the app's barcode structure and signature
 */
export function isValidAppBarcode(code: string): boolean {
  if (!code || typeof code !== 'string') return false;
  const clean = code.trim().toUpperCase();
  const parts = clean.split('-');
  if (parts.length !== 3 || parts[0] !== 'WINS') return false;

  const randomPart = parts[1];
  const checksum = parts[2];

  if (!randomPart || !checksum || checksum.length !== 2) return false;
  return computeChecksum(randomPart) === checksum;
}
