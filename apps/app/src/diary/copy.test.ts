import { describe, expect, it } from 'vitest';

import {
  NOTHING_YET,
  STOPPED_PLANNING_A_SOWING,
  STOPPED_PLANNING_WORK,
  chapterCount,
  nothingCameOf,
  nothingCameOfNote,
  seasonProgressLine,
  sowingTimeRanOut,
  sowingTimeRanOutNote,
} from './copy';

describe('the line under the diary’s title', () => {
  it('says how much growing is left, in the sheet’s own words', () => {
    expect(seasonProgressLine(7)).toBe('One more growing week.');
    expect(seasonProgressLine(49)).toBe('Seven more growing weeks.');
    expect(seasonProgressLine(84)).toBe('12 more growing weeks.');
  });

  it('counts the last part-week in days rather than rounding it either way', () => {
    // Rounding up gave a garden with one growing day left a whole week of them,
    // and flooring on its own would tell a gardener with six growing days that
    // the season was over. Both are the same fault, so the days under a week are
    // a rung of their own and the week itself is floored.
    expect(seasonProgressLine(13)).toBe('One more growing week.');
    expect(seasonProgressLine(6)).toBe('Six more growing days.');
    expect(seasonProgressLine(1)).toBe('One more growing day.');
  });

  it('says the season is over rather than counting nought days of it', () => {
    expect(seasonProgressLine(0)).toBe('The growing season is over.');
  });
});

describe('a chapter heading', () => {
  it('counts a finished month in entries', () => {
    expect(chapterCount(1, 'behind')).toBe('1 entry');
    expect(chapterCount(3, 'behind')).toBe('3 entries');
  });

  it('says how much of the current month is in, because the number will move', () => {
    expect(chapterCount(0, 'current')).toBe('0 so far');
    expect(chapterCount(4, 'current')).toBe('4 so far');
  });

  it('answers a month the book has not reached rather than counting nothing', () => {
    // The strip opens a month ahead of today, and nothing is ever filed ahead
    // of today, so the heading has to say so in words: a gardener asked a
    // question and an empty answer is still an answer.
    expect(chapterCount(0, 'ahead')).toBe(NOTHING_YET);
  });

  it('states a month ahead that does hold something the way the current one is stated', () => {
    // Nothing files ahead of today today, and a count that could still move is
    // stated as one either way, so the branch stays true rather than total by
    // luck.
    expect(chapterCount(2, 'ahead')).toBe('2 so far');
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

describe('the entry that says a plant’s sowing time ran out', () => {
  it('states the outcome and never uses the words the voice rules ban', () => {
    const banned = /\b(?:error|invalid|failed)\b/iu;

    for (const line of [
      sowingTimeRanOut('cantaloupe'),
      sowingTimeRanOutNote('2027-05-05'),
      STOPPED_PLANNING_A_SOWING,
    ]) {
      expect(line).not.toMatch(banned);
    }
  });

  it('blames the calendar rather than the gardener, and names the engine’s own day', () => {
    expect(sowingTimeRanOut('cantaloupe')).toBe('Sowing time ran out for the cantaloupe');
    expect(sowingTimeRanOutNote('2027-05-05')).toBe(
      'The last day it could have gone in was 5 May, and it was still to plant.',
    );
  });

  it('claims only the rule the code really changed, which is narrower than the ending’s', () => {
    // The plant is still in the garden and the gardener may do something with it
    // next year, so the sowing is what stopped rather than the whole plan.
    expect(STOPPED_PLANNING_A_SOWING).toBe('We stopped planning a sowing for it.');
    expect(STOPPED_PLANNING_A_SOWING).not.toBe(STOPPED_PLANNING_WORK);
  });
});
