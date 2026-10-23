/**
 * Owner Authentication Service
 * Uses Web Crypto API SHA-256 with random salt.
 * Password is NEVER stored in plaintext.
 */

export interface StoredAuth {
  saltHex: string;
  hashHex: string;
}

export async function hashPasswordWithSalt(password: string, existingSaltHex?: string): Promise<StoredAuth> {
  const encoder = new TextEncoder();
  let saltBytes: Uint8Array;

  if (existingSaltHex) {
    const match = existingSaltHex.match(/.{1,2}/g) || [];
    saltBytes = new Uint8Array(match.map((byte) => parseInt(byte, 16)));
  } else {
    saltBytes = new Uint8Array(16);
    crypto.getRandomValues(saltBytes);
  }

  const saltHex = Array.from(saltBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  const passwordBytes = encoder.encode(password + ':' + saltHex);
  const hashBuffer = await crypto.subtle.digest('SHA-256', passwordBytes);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');

  return { saltHex, hashHex };
}

export async function verifyOwnerPassword(password: string, storedAuth: StoredAuth): Promise<boolean> {
  const { hashHex } = await hashPasswordWithSalt(password, storedAuth.saltHex);
  return hashHex === storedAuth.hashHex;
}
