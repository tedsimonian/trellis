import type { IncomingMessage } from 'node:http';

const MOST_PHOTO_MEGABYTES = 4;
const BYTES_IN_A_MEGABYTE = 1_048_576;
export const MOST_PHOTO_BYTES = MOST_PHOTO_MEGABYTES * BYTES_IN_A_MEGABYTE;

function declaredBytes(request: IncomingMessage): number {
  return Number(request.headers['content-length'] ?? 0);
}

/**
 * Reads up to {@link MOST_PHOTO_BYTES}. A longer body is let run out unread, so the phone hears
 * the refusal rather than a dropped connection.
 *
 * @returns null when the body is too large.
 */
export async function readPhotoBytes(request: IncomingMessage): Promise<Buffer | null> {
  if (declaredBytes(request) > MOST_PHOTO_BYTES) {
    request.resume();
    return null;
  }
  const chunks: Buffer[] = [];
  let held = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    const bytes = Buffer.from(chunk as Uint8Array);
    held += bytes.byteLength;
    if (held > MOST_PHOTO_BYTES) {
      request.resume();
      return null;
    }
    chunks.push(bytes);
  }
  return Buffer.concat(chunks);
}
