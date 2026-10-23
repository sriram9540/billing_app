/**
 * Sticker Price Encryption Interface & Implementation
 *
 * NOTE: As requested by the user, this is a TEMPORARY placeholder encryption version.
 * IT IS NOT CRYPTOGRAPHICALLY SECURE.
 * When the store owner supplies their custom production encryption cipher and secret keys,
 * only this file needs to be replaced.
 */

export interface IPriceCipher {
  encryptPrice(price: number, saltOrKey?: string): string;
  decryptPrice(encoded: string, saltOrKey?: string): number | null;
  getSchemeLabel(): string;
}

export class TemporaryReversibleCipher implements IPriceCipher {
  private defaultKey: string;

  constructor(defaultKey = 'TMP_KEY_REPLACE_ME') {
    this.defaultKey = defaultKey;
  }

  getSchemeLabel(): string {
    return 'TEMPORARY (NOT SECURE - PENDING OWNER CIPHER)';
  }

  /**
   * Temporary reversible encoding:
   * Multiplies price by 100 to keep cents, converts to integer, XORs with key stream,
   * and encodes as uppercase alphanumeric block.
   */
  encryptPrice(price: number, saltOrKey = this.defaultKey): string {
    const cents = Math.round(price * 100);
    const centsStr = cents.toString();
    let result = '';

    for (let i = 0; i < centsStr.length; i++) {
      const charCode = centsStr.charCodeAt(i);
      const keyChar = saltOrKey.charCodeAt(i % saltOrKey.length);
      const xor = charCode ^ (keyChar & 0x0f);
      result += xor.toString(16).padStart(2, '0');
    }

    return `TMP-${result.toUpperCase()}`;
  }

  decryptPrice(encoded: string, saltOrKey = this.defaultKey): number | null {
    if (!encoded || !encoded.startsWith('TMP-')) return null;
    const hex = encoded.replace(/^TMP-/, '').toLowerCase();
    if (hex.length % 2 !== 0) return null;

    let centsStr = '';
    for (let i = 0; i < hex.length; i += 2) {
      const byteVal = parseInt(hex.slice(i, i + 2), 16);
      const keyChar = saltOrKey.charCodeAt((i / 2) % saltOrKey.length);
      const originalCharCode = byteVal ^ (keyChar & 0x0f);
      centsStr += String.fromCharCode(originalCharCode);
    }

    const cents = parseInt(centsStr, 10);
    if (isNaN(cents)) return null;
    return cents / 100;
  }
}

// Active default cipher instance
export const activePriceCipher = new TemporaryReversibleCipher();
