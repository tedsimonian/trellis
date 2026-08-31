/**
 * The name this product measures itself under, and the rule that it names an
 * installation rather than a person.
 *
 * **It is minted here and derived from nothing.** Not the auth user, not the
 * profile, not an email, not a device identifier the platform hands out, and
 * not anything the gardener told the product. It is a value this app draws once,
 * writes down under a handset key, and reads back for the life of that
 * installation. Nothing anywhere can join it to a person, because there is
 * nothing on either side of the join.
 *
 * **It has to survive taking an account away, and that is why it is a handset
 * key.** `purge_profile` deletes the profile row and everything hanging off it,
 * and `forgetGardenerState` clears every key one gardener told this phone. The
 * measurement must not be reachable from either of those: a record that could be
 * deleted along with an account is a record that was joined to that account, and
 * an identity that is cleared when a person leaves is an identity whose lifetime
 * traces theirs. So the id sits on the other side of that line, in
 * `device-keys.ts`, beside the theme and the bright-light answer.
 *
 * **It is unique, and it is deliberately not a secret.** Nothing is authorised
 * by it. PostHog's project key ships inside every installed copy of this app, so
 * anybody holding one can already post a measurement under any name they like,
 * and an id nobody could guess would protect exactly nothing. What it does have
 * to be is different on two handsets, which is what the two halves below are for.
 *
 * Pure. The device is `installation-store.ts`, and the two platform facts this
 * needs, a draw and an instant, are arguments.
 */

/**
 * The alphabet an id is written in.
 *
 * Lowercase letters and digits, so an id survives being read aloud, pasted into
 * a dashboard filter and put in a URL without anything having to escape it.
 */
const ID_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

/**
 * How many drawn characters an id carries.
 *
 * Each character is one of thirty-six, so it carries log2(36), which is 5.17
 * bits, and twenty-four of them carry 124. At a million installations the
 * birthday bound on a collision is about n squared over 2 to the 125, which is
 * roughly ten to the minus twenty-five: the product will run out of gardeners
 * long before two of them share a name.
 */
const DRAWN_CHARACTERS = 24;

/** The earliest instant an id may record, which is the epoch itself. */
const EARLIEST_EPOCH_MS = 0;

/**
 * The form every id takes: when it was minted, then what was drawn.
 *
 * Both halves, because uniqueness rests on neither alone. The drawn half is
 * `Math.random`, which is not a promise about how it was seeded on a runtime
 * this repository does not build; the minted half is the millisecond the app
 * was first opened on this handset, which two installations share only by
 * coincidence. Two ids collide only where both halves collide at once.
 */
const INSTALLATION_ID = /^[0-9a-z]{1,12}-[0-9a-z]{24}$/u;

/**
 * Draws one character.
 *
 * @param draw - Answers a number in [0, 1).
 * @returns One character of the alphabet.
 */
function drawCharacter(draw: () => number): string {
  // Clamped rather than trusted. A draw of exactly 1 would index past the end of
  // the alphabet and write `undefined` into the id.
  const at = Math.min(Math.floor(draw() * ID_ALPHABET.length), ID_ALPHABET.length - 1);
  return ID_ALPHABET[at] ?? '';
}

/**
 * The instant an id records, written so the pattern above can read it back.
 *
 * A phone whose clock is set before 1970 and a date that is not a date at all
 * both answer the epoch instead. Neither can be allowed to reach the id: one
 * writes a minus sign and the other writes letters that are not in the alphabet,
 * and either way the id is refused on the next launch and minted again, which is
 * one installation counted as many.
 *
 * @param at - The instant.
 * @returns The instant in the alphabet's own base.
 */
function mintedAt(at: Date): string {
  const epochMs = at.getTime();
  const usable = Number.isFinite(epochMs)
    ? Math.max(epochMs, EARLIEST_EPOCH_MS)
    : EARLIEST_EPOCH_MS;
  return usable.toString(ID_ALPHABET.length);
}

/**
 * Draws a name for this installation.
 *
 * @param draw - Answers a number in [0, 1). `Math.random` on a phone.
 * @param at - The instant it is being minted, read at the edge.
 * @returns The id, in the form `INSTALLATION_ID` describes.
 */
export function mintInstallationId(draw: () => number, at: Date): string {
  const minted = mintedAt(at);
  const drawn = Array.from({ length: DRAWN_CHARACTERS }, () => drawCharacter(draw)).join('');
  return `${minted}-${drawn}`;
}

/**
 * A stored id, or nothing where there is nothing to believe.
 *
 * A malformed value is discarded rather than repaired, which is the same rule
 * the answer log keeps: it can only come from a build that wrote a different
 * shape, and a new id costs one installation counted twice where repairing a
 * value nobody wrote could cost anything.
 *
 * @param raw - Whatever the device answered.
 * @returns The id, or null.
 */
export function installationIdFrom(raw: unknown): string | null {
  return typeof raw === 'string' && INSTALLATION_ID.test(raw) ? raw : null;
}
