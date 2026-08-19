import { NOTICES, NOTICE_TEXTS, type Notice } from '../generated/notices';
import {
  FONTS_MARKS_AND_DATA,
  NOTE_BY_BUNDLED_ID,
  NO_LICENCE_FILE,
  OPEN_SOURCE_CODE,
} from './copy';

/**
 * What the notices screen states, worked out before anything is drawn.
 *
 * The same split every other surface in this app keeps: this half decides what
 * the screen says and `screens/notices-screen.tsx` draws it. There is no rule
 * here a person has to hold in their head while reading a component, and the
 * whole of it is covered by ordinary tests with no renderer.
 *
 * The list itself is generated. See `tools/notices` and `docs/licensing.md`.
 */

/** How a version and its terms are joined on one line. */
const BETWEEN_VERSION_AND_TERMS = ' · ';

/** One thing the app carries, as the screen states it. */
export interface NoticeEntry {
  /** What identifies it in a list, which is its name and its version together. */
  readonly key: string;
  /** What it is called. */
  readonly name: string;
  /** Its release and its terms on one line, or the terms alone where it has no release. */
  readonly terms: string;
  /**
   * What the app has to say about it, or null where the licence text says it all.
   *
   * Two different sentences land here, which is deliberate: the four bundled
   * things carry the app's own sentence about what each one is for, and a
   * package that publishes no licence text carries the sentence saying so. Both
   * are the product speaking in the slot above the quoted terms, and a screen
   * drawing two slots for them would leave one empty on every row.
   */
  readonly note: string | null;
  /** The copyright line, where it lives outside the licence text. */
  readonly copyright: string | null;
  /** Where the terms are published, or null where nowhere is named. */
  readonly origin: string | null;
  /** The licence text as published, or null where nothing publishes one. */
  readonly text: string | null;
}

/** A heading and the notices under it. */
export interface NoticeSection {
  readonly label: string;
  readonly entries: readonly NoticeEntry[];
}

/**
 * The line under a notice's name.
 *
 * The release and the terms, or the terms alone. Google's mark and the weather
 * have no release to state: neither is a thing with versions, and stating an
 * empty one would leave a separator hanging.
 *
 * @param notice - The notice.
 * @returns The line.
 */
function termsLine(notice: Notice): string {
  if (notice.version === null) return notice.terms;
  return `${notice.version}${BETWEEN_VERSION_AND_TERMS}${notice.terms}`;
}

/**
 * The licence text, where one was published.
 *
 * @param notice - The notice.
 * @returns The text, or null.
 */
function textOf(notice: Notice): string | null {
  if (notice.textIndex === null) return null;
  return NOTICE_TEXTS[notice.textIndex] ?? null;
}

/**
 * What the app says above the terms, or null where it has nothing to add.
 *
 * @param notice - The notice.
 * @param text - Its licence text, or null.
 * @returns The sentence, or null.
 */
function noteOf(notice: Notice, text: string | null): string | null {
  if (notice.id !== null) return NOTE_BY_BUNDLED_ID[notice.id];
  return text === null ? NO_LICENCE_FILE : null;
}

/**
 * One notice, as the screen states it.
 *
 * @param notice - The notice, as the generator wrote it.
 * @returns The entry.
 */
function entryFor(notice: Notice): NoticeEntry {
  const text = textOf(notice);
  return {
    key: `${notice.name}@${notice.version ?? ''}`,
    name: notice.name,
    terms: termsLine(notice),
    note: noteOf(notice, text),
    copyright: notice.copyright,
    origin: notice.origin,
    text,
  };
}

/**
 * The whole screen, in the two groups it draws.
 *
 * The bundled things keep the order the generator states them in, because that
 * order says what they are. The packages are already sorted by name, so this
 * splits the one list rather than sorting it again: two sorts of one list is
 * two places for an order to be decided.
 *
 * A group with nothing in it is left out rather than drawn empty, which cannot
 * happen today and would be a heading over nothing if a tree ever emptied.
 *
 * @returns The sections, in the order the screen draws them.
 */
export function noticeSections(): readonly NoticeSection[] {
  const bundled = NOTICES.filter((notice) => notice.id !== null).map(entryFor);
  const packages = NOTICES.filter((notice) => notice.id === null).map(entryFor);
  return [
    { label: FONTS_MARKS_AND_DATA, entries: bundled },
    { label: OPEN_SOURCE_CODE, entries: packages },
  ].filter((section) => section.entries.length > 0);
}
