import { describe, expect, it } from 'vitest';

import {
  STOPPED_PLANNING_WORK,
  chapterCount,
  nothingCameOf,
  nothingCameOfNote,
  seasonProgressLine,
} from './copy';

describe('the line under the diary’s title', () => {
  it('says the book covers the whole garden, every week of the season', () => {
    expect(seasonProgressLine(1)).toBe('Your first week. Everything, everywhere.');
    expect(seasonProgressLine(7)).toBe('7 weeks in. Everything, everywhere.');
  });
});

describe('a chapter heading', () => {
  it('counts a finished month in entries', () => {
    expect(chapterCount(1, false)).toBe('1 entry');
    expect(chapterCount(3, false)).toBe('3 entries');
  });

  it('says how much of the current month is in, because the number will move', () => {
    expect(chapterCount(0, true)).toBe('0 so far');
    expect(chapterCount(4, true)).toBe('4 so far');
  });
});

describe('the entry that says a plant came to nothing', () => {
  it('states the outcome and never uses the words the voice rules ban', () => {
    // `voice-rules.html` names all three. The status behind this entry is
    // called `failed` in the catalogue, and that is a word for the record
    // rather than a word for a gardener.
    const banned = /\b(?:error|invalid|failed)\b/iu;

    for (const line of [
      nothingCameOf('bush bean'),
      nothingCameOfNote('2027-07-06'),
      nothingCameOfNote(null),
      STOPPED_PLANNING_WORK,
    ]) {
      expect(line).not.toMatch(banned);
    }
  });

  it('names the day the plant went in, and says the fact without one', () => {
    expect(nothingCameOf('bush bean')).toBe('Nothing came of the bush bean');
    expect(nothingCameOfNote('2027-07-06')).toBe(
      'It went in on 6 Jul and the season ended before there was anything to pick.',
    );
    expect(nothingCameOfNote(null)).toBe('The season ended before there was anything to pick.');
  });
});
