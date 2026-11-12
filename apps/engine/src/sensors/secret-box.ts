import { Buffer } from 'node:buffer';
import { createCipheriv, randomBytes } from 'node:crypto';

// The column holds this number beside the ciphertext, so a later key can be told from this one.
export const SENSOR_SECRET_KEY_VERSION = 1;

const CIPHER = 'aes-256-gcm';

const NONCE_BYTES = 12;

const TEXT_ENCODING = 'utf8';

// nonce, then tag, then the encrypted text.
export function sealSensorKeys(plain: string, key: Uint8Array): Uint8Array {
  const nonce = randomBytes(NONCE_BYTES);
  const cipher = createCipheriv(CIPHER, key, nonce);
  const sealed = Buffer.concat([cipher.update(plain, TEXT_ENCODING), cipher.final()]);
  return Buffer.concat([nonce, cipher.getAuthTag(), sealed]);
}
