const ID_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

const DRAWN_CHARACTERS = 24;

const EARLIEST_EPOCH_MS = 0;

// The runtime makes no promise about how it seeded `Math.random`, so an id carries the instant it
// was minted as well as the drawn half.
const INSTALLATION_ID = /^[0-9a-z]{1,12}-[0-9a-z]{24}$/u;

function drawCharacter(draw: () => number): string {
  const at = Math.min(Math.floor(draw() * ID_ALPHABET.length), ID_ALPHABET.length - 1);
  return ID_ALPHABET[at] ?? '';
}

function mintedAt(at: Date): string {
  const epochMs = at.getTime();
  const usable = Number.isFinite(epochMs)
    ? Math.max(epochMs, EARLIEST_EPOCH_MS)
    : EARLIEST_EPOCH_MS;
  return usable.toString(ID_ALPHABET.length);
}

/**
 * Mints an installation id from the instant it is minted and a run of drawn characters. The instant
 * is there because the runtime makes no promise about how it seeded `Math.random`.
 */
export function mintInstallationId(draw: () => number, at: Date): string {
  const minted = mintedAt(at);
  const drawn = Array.from({ length: DRAWN_CHARACTERS }, () => drawCharacter(draw)).join('');
  return `${minted}-${drawn}`;
}

export function installationIdFrom(raw: unknown): string | null {
  return typeof raw === 'string' && INSTALLATION_ID.test(raw) ? raw : null;
}
