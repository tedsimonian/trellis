import { describe, expect, it } from 'vitest';

import { chapterCount, seasonProgressLine } from './copy';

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
