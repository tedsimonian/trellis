import { createDecipheriv } from 'node:crypto';

import { z } from 'zod';

const SENSOR_SECRET_KEY_VARIABLE = 'TRELLIS_SENSOR_SECRET_KEY';

const CURRENT_KEY_VERSION = 1;

const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;

const ecowittKeysSchema = z.object({
  application_key: z.string().min(1),
  api_key: z.string().min(1),
});

export type EcowittKeys = z.infer<typeof ecowittKeysSchema>;

function keyFrom(base64: string | undefined): Buffer {
  if (base64 === undefined) {
    throw new Error(
      `${SENSOR_SECRET_KEY_VARIABLE} is not set, so a gardener's sensor keys cannot be opened.`,
    );
  }
  const key = Buffer.from(base64, 'base64');
  if (key.length !== KEY_BYTES) {
    throw new Error(`${SENSOR_SECRET_KEY_VARIABLE} must be ${KEY_BYTES} bytes, base64 encoded.`);
  }
  return key;
}

// PostgREST returns a bytea column as `\x` and hex.
function bytesOf(ciphertext: string): Buffer {
  return Buffer.from(ciphertext.startsWith('\\x') ? ciphertext.slice(2) : ciphertext, 'hex');
}

/**
 * Opens keys stored as `sealSensorKeys` writes them: the IV, then the GCM tag, then the encrypted
 * JSON.
 */
export function openEcowittKeys(
  stored: { readonly ciphertext: string; readonly key_version: number },
  secretKey: string | undefined,
): EcowittKeys {
  if (stored.key_version !== CURRENT_KEY_VERSION) {
    throw new Error(`Sensor keys were sealed under key version ${stored.key_version}.`);
  }
  const bytes = bytesOf(stored.ciphertext);
  const decipher = createDecipheriv('aes-256-gcm', keyFrom(secretKey), bytes.subarray(0, IV_BYTES));
  decipher.setAuthTag(bytes.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
  const plain = Buffer.concat([
    decipher.update(bytes.subarray(IV_BYTES + TAG_BYTES)),
    decipher.final(),
  ]);
  return ecowittKeysSchema.parse(JSON.parse(plain.toString('utf8')));
}
