import { describe, expect, it } from 'vitest';

import { NOTICES } from '../generated/notices';
import {
  FONTS_MARKS_AND_DATA,
  NOTE_BY_BUNDLED_ID,
  NO_LICENCE_FILE,
  OPEN_SOURCE_CODE,
} from './copy';
import { noticeSections, type NoticeEntry } from './notices';

/**
 * The notices screen is a release gate rather than a feature, so what is
 * checked here is that it is complete and that it says nothing it cannot stand
 * behind: every bundled thing carries the app's own sentence, every package is
 * on the list, and no notice states terms with nothing under them.
 */

/** The screen, as it draws today. */
const SECTIONS = noticeSections();

/** Every entry on it, in the order it draws them. */
const ENTRIES: readonly NoticeEntry[] = SECTIONS.flatMap((section) => section.entries);

/** One entry, by name. */
function entryNamed(name: string): NoticeEntry | undefined {
  return ENTRIES.find((entry) => entry.name === name);
}

describe('the shape of the screen', () => {
  it('draws two groups: what the app carries, and the code it is built on', () => {
    expect(SECTIONS.map((section) => section.label)).toStrictEqual([
      FONTS_MARKS_AND_DATA,
      OPEN_SOURCE_CODE,
    ]);
  });

  it('states every notice the generator wrote, and invents none', () => {
    expect(ENTRIES).toHaveLength(NOTICES.length);
  });

  it('identifies every notice on its own, so a list can draw them', () => {
    expect(new Set(ENTRIES.map((entry) => entry.key)).size).toBe(ENTRIES.length);
  });

  it('puts the four things no dependency tree names in the first group', () => {
    const bundled = SECTIONS[0]?.entries ?? [];

    expect(bundled).toHaveLength(Object.keys(NOTE_BY_BUNDLED_ID).length);
    expect(bundled.map((entry) => entry.name)).toStrictEqual([
      'Source Serif 4 Semibold',
      'Google Sans Medium',
      "Google's mark",
      'Open-Meteo',
    ]);
  });

  it('holds the whole production dependency tree in the second group', () => {
    // Five hundred rather than a handful, which is what makes it a generated
    // list rather than one somebody kept up to date.
    expect((SECTIONS[1]?.entries ?? []).length).toBeGreaterThan(400);
  });
});

describe('what each notice says', () => {
  it('says what each bundled thing is, in the app’s own voice', () => {
    for (const entry of SECTIONS[0]?.entries ?? []) {
      expect(Object.values(NOTE_BY_BUNDLED_ID)).toContain(entry.note);
    }
  });

  it('carries the copyright a font states in its own name table', () => {
    expect(entryNamed('Google Sans Medium')?.copyright).toContain(
      'The Google Sans Project Authors',
    );
    expect(entryNamed('Source Serif 4 Semibold')?.copyright).toContain('Adobe');
  });

  it('states the release and the terms together where a thing has a release', () => {
    expect(entryNamed('Source Serif 4 Semibold')?.terms).toBe('4.005 · SIL Open Font Licence 1.1');
  });

  it('states the terms alone where a thing has no release', () => {
    expect(entryNamed('Open-Meteo')?.terms).toBe('CC BY 4.0');
  });

  it('credits the weather, which is what asking for attribution means here', () => {
    const openMeteo = entryNamed('Open-Meteo');

    expect(openMeteo?.note).toContain('national weather services');
    expect(openMeteo?.origin).toBe('https://open-meteo.com');
  });

  it('never leaves a notice with neither terms in full nor a word about why not', () => {
    for (const entry of ENTRIES) {
      expect(entry.text ?? entry.note).not.toBeNull();
    }
  });

  it('says so plainly where a package publishes no licence file', () => {
    const quiet = (SECTIONS[1]?.entries ?? []).filter((entry) => entry.text === null);

    expect(quiet.length).toBeGreaterThan(0);
    for (const entry of quiet) expect(entry.note).toBe(NO_LICENCE_FILE);
  });

  it('adds nothing of its own to a package that publishes its licence', () => {
    const loud = (SECTIONS[1]?.entries ?? []).filter((entry) => entry.text !== null);

    for (const entry of loud) expect(entry.note).toBeNull();
  });

  it('resolves every licence text it points at', () => {
    const pointing = NOTICES.filter((notice) => notice.textIndex !== null);
    const resolved = ENTRIES.filter((entry) => entry.text !== null);

    expect(resolved).toHaveLength(pointing.length);
    for (const entry of resolved) expect(entry.text).not.toBe('');
  });
});
