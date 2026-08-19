import { readFile } from 'node:fs/promises';

/**
 * What a font says about itself, read out of the font.
 *
 * The Open Font Licence asks for the copyright notice to travel with the file,
 * and Google Sans ships a licence file that carries none: the notice is inside
 * the font. So it is read from there rather than copied into a constant, which
 * is the same rule the build row on the account screen already keeps. The
 * name, the version and the licence address come from the same table, so a
 * font swapped for a newer cut restates itself without anything being retyped.
 *
 * Only the `name` table is read, and only the records a notice needs. This is
 * not a font parser and must not become one.
 */

/** Where the table directory starts, in bytes: after the sfnt header. */
const TABLE_DIRECTORY_OFFSET = 12;

/** How long one table directory record is, in bytes. */
const TABLE_RECORD_BYTES = 16;

/** Where the count of tables sits in the sfnt header, in bytes. */
const TABLE_COUNT_OFFSET = 4;

/** Where a table directory record states its own offset, in bytes from the record. */
const TABLE_OFFSET_IN_RECORD = 8;

/** The four-character tag of the table every string here comes from. */
const NAME_TABLE_TAG = 'name';

/** Where the name records start, in bytes from the head of the `name` table. */
const NAME_RECORDS_OFFSET = 6;

/** How long one name record is, in bytes. */
const NAME_RECORD_BYTES = 12;

/** Where a name record states its identifier, its length and its offset, in bytes. */
const NAME_ID_IN_RECORD = 6;
const NAME_LENGTH_IN_RECORD = 8;
const NAME_OFFSET_IN_RECORD = 10;

/** Where the `name` table states its own record count and string storage, in bytes. */
const NAME_COUNT_OFFSET = 2;
const NAME_STORAGE_OFFSET = 4;

/**
 * The platform identifiers whose strings are UTF-16, big-endian.
 *
 * Zero is Unicode and three is Windows, and every modern font states its
 * English names under one of them. Platform one is Macintosh, whose strings are
 * in a legacy single-byte encoding; it is skipped rather than decoded, because
 * a font that states a name only there is a font from before this century.
 */
const UTF16_PLATFORMS = new Set([0, 3]);

/** The name identifiers this reader takes, as the OpenType specification numbers them. */
const COPYRIGHT_NAME_ID = 0;
const FULL_NAME_ID = 4;
const VERSION_NAME_ID = 5;
const LICENCE_URL_NAME_ID = 14;

/**
 * The release number inside the version string.
 *
 * A font states its version as `Version 4.005;hotconv 1.1.0;makeotfexe 2.6.0`,
 * where everything after the number names the tools that built it. The number
 * is what the notice states, and it is the same figure the README beside the
 * file records.
 */
const VERSION_NUMBER = /^Version (\d+(?:\.\d+)*)/;

/** What one font states about itself. */
export interface FontIdentity {
  /** The full name, which is the family and the cut together. */
  readonly name: string;
  /** The release, or null where the font states none. */
  readonly version: string | null;
  /** The copyright notice, or null where the font carries none. */
  readonly copyright: string | null;
  /** Where the licence is published, or null where the font names nowhere. */
  readonly licenceUrl: string | null;
}

/**
 * Where one table sits in the file, or null where the font has no such table.
 *
 * @param font - The whole font file.
 * @param tag - The four-character table tag.
 * @returns The offset in bytes, or null.
 */
function tableOffset(font: Buffer, tag: string): number | null {
  const count = font.readUInt16BE(TABLE_COUNT_OFFSET);
  for (let index = 0; index < count; index += 1) {
    const record = TABLE_DIRECTORY_OFFSET + index * TABLE_RECORD_BYTES;
    if (font.toString('ascii', record, record + tag.length) === tag) {
      return font.readUInt32BE(record + TABLE_OFFSET_IN_RECORD);
    }
  }
  return null;
}

/**
 * One UTF-16 big-endian string, as JavaScript holds it.
 *
 * Copied before the byte swap, because `swap16` works in place and the buffer
 * it is given is a window onto the font itself.
 *
 * @param bytes - The string's own bytes.
 * @returns The string, or null where the length is not a whole number of units.
 */
function decodeUtf16BigEndian(bytes: Buffer): string | null {
  if (bytes.length % 2 !== 0) return null;
  return Buffer.from(bytes).swap16().toString('utf16le');
}

/** One name record, once it is known to be readable. */
interface NameString {
  readonly nameId: number;
  readonly value: string;
}

/**
 * One name record, or null where nothing here can read it.
 *
 * @param font - The whole font file.
 * @param record - Where this record starts, in bytes.
 * @param storage - Where the table's string storage starts, in bytes.
 * @returns The record, or null.
 */
function nameStringAt(font: Buffer, record: number, storage: number): NameString | null {
  if (!UTF16_PLATFORMS.has(font.readUInt16BE(record))) return null;
  const nameId = font.readUInt16BE(record + NAME_ID_IN_RECORD);
  const length = font.readUInt16BE(record + NAME_LENGTH_IN_RECORD);
  const start = storage + font.readUInt16BE(record + NAME_OFFSET_IN_RECORD);
  const value = decodeUtf16BigEndian(font.subarray(start, start + length));
  return value === null ? null : { nameId, value };
}

/**
 * Every name the font states, keyed by identifier.
 *
 * The records are walked backwards so that the first record for an identifier
 * is the one left standing, which is the order a font states its preferred
 * language in.
 *
 * @param font - The whole font file.
 * @returns The names, or an empty map where the font has no `name` table.
 */
function fontNames(font: Buffer): ReadonlyMap<number, string> {
  const table = tableOffset(font, NAME_TABLE_TAG);
  if (table === null) return new Map();
  const count = font.readUInt16BE(table + NAME_COUNT_OFFSET);
  const storage = table + font.readUInt16BE(table + NAME_STORAGE_OFFSET);
  const names = new Map<number, string>();
  for (let index = count - 1; index >= 0; index -= 1) {
    const found = nameStringAt(
      font,
      table + NAME_RECORDS_OFFSET + index * NAME_RECORD_BYTES,
      storage,
    );
    if (found !== null) names.set(found.nameId, found.value);
  }
  return names;
}

/**
 * The release number a font states, or null where it states none.
 *
 * @param version - The whole version string, or undefined.
 * @returns The number alone.
 */
function releaseIn(version: string | undefined): string | null {
  return VERSION_NUMBER.exec(version ?? '')?.[1] ?? null;
}

/**
 * What a font says about itself.
 *
 * @param font - The whole font file.
 * @returns Its name, release, copyright and licence address.
 * @throws {Error} When the font states no full name, which nothing can be
 *         noticed under.
 */
export function fontIdentity(font: Buffer): FontIdentity {
  const names = fontNames(font);
  const name = names.get(FULL_NAME_ID);
  if (name === undefined) {
    throw new Error('This font states no name of its own, so no notice can name it.');
  }
  return {
    name,
    version: releaseIn(names.get(VERSION_NAME_ID)),
    copyright: names.get(COPYRIGHT_NAME_ID) ?? null,
    licenceUrl: names.get(LICENCE_URL_NAME_ID) ?? null,
  };
}

/**
 * What the font at a path says about itself.
 *
 * @param file - The absolute path to the font.
 * @returns Its name, release, copyright and licence address.
 */
export async function readFontIdentity(file: string): Promise<FontIdentity> {
  return fontIdentity(await readFile(file));
}
