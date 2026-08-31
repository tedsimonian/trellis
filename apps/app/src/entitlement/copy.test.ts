import { describe, expect, it } from 'vitest';

import * as COPY from './copy';
import { capHeading, roomHeading } from './copy';

/**
 * Every sentence the caps say, held to the voice rules.
 *
 * These strings are extensions to the design system rather than its own words,
 * which is exactly why they are gated here: nothing upstream is checking them.
 * The rules are `voice-rules.html`'s, and the one that matters most for a
 * sentence about money is rule 7, which bans a price, a currency mark, a total
 * and a shop outright.
 */

/**
 * Every sentence this module can say, with the numbers filled in.
 *
 * The fixed ones are swept off the module rather than listed, so a sentence
 * added to `copy.ts` is gated by the fact of being exported. It was a hand-kept
 * list until 25 August 2026 and `GROWING_MORE_IS_PAID` had been off it since the
 * day it was written, so the plant flow's own refusal was ungated for nine days;
 * the container one added beside it would have gone the same way.
 *
 * The two that take a figure cannot be swept, because a function has no sentence
 * until it is called, so each is called at every ceiling this product sets.
 *
 * The namespace is widened to `unknown` first because every fixed sentence is a
 * literal type, so the union of what this module exports is those literals and
 * the two functions rather than `string`, and a `value is string` guard cannot
 * narrow that.
 */
const EXPORTED: readonly unknown[] = Object.values(COPY);

const EVERY_SENTENCE: readonly string[] = [
  ...EXPORTED.filter((value): value is string => typeof value === 'string'),
  capHeading('spaces', 1),
  capHeading('containers', 3),
  capHeading('plantings', 10),
  roomHeading('spaces', 1),
  roomHeading('containers', 3),
  roomHeading('plantings', 10),
];

/**
 * The longest an instruction sentence may be, in words.
 *
 * `renderRule.instructionMaxWords` is the engine's own gate on the same figure.
 * It is restated here as the design system's stated cap rather than imported,
 * because the token names an instruction and these are statements; both come
 * from the same sentence in the voice rules and both are eighteen.
 */
const MAX_WORDS_PER_SENTENCE = 18;

/** Words the voice rules ban by name, and the marks it bans with them. */
const BANNED = [
  'error',
  'invalid',
  'failed',
  'oops',
  'whoops',
  'just',
  'simply',
  'please',
  'might',
  'sorry',
  'unfortunately',
];

describe('what the agent says at a cap', () => {
  it.each(EVERY_SENTENCE)('keeps every sentence under nineteen words: %s', (line) => {
    for (const sentence of line.split('.')) {
      const words = sentence.trim().split(/\s+/u).filter(Boolean);
      expect(words.length).toBeLessThanOrEqual(MAX_WORDS_PER_SENTENCE);
    }
  });

  it.each(EVERY_SENTENCE)('uses none of the words the voice rules ban: %s', (line) => {
    const words = line.toLowerCase().split(/[^a-z]+/u);
    expect(words.filter((word) => BANNED.includes(word))).toEqual([]);
  });

  it.each(EVERY_SENTENCE)('carries no exclamation mark and no em dash: %s', (line) => {
    expect(line).not.toContain('!');
    expect(line).not.toContain('—');
  });

  it.each(EVERY_SENTENCE)('names no price, no currency and no shop: %s', (line) => {
    // Voice rule 7, which is the rule a sentence about a paid plan is most
    // likely to break. Naming the plan is allowed; naming what it costs, where
    // to get it or how often it is billed is not. A bare digit is fine and is
    // the house form for a count of ten or more.
    expect(line).not.toMatch(/[$£€¥]/u);
    expect(line.toLowerCase()).not.toMatch(
      /\b(?:price|prices|cost|costs|buy|purchase|shop|store|sale|discount|trial)\b/u,
    );
  });

  it('counts in words, which is what the number rule asks of a small count', () => {
    expect(capHeading('spaces', 1)).toBe('One space is what your plan holds');
    expect(capHeading('containers', 3)).toBe('Three containers is what your plan holds');
    // Words to nine and digits from ten, which is `day/copy.ts`'s own rule for
    // a count inside a sentence, so a cap sentence reads like every other one.
    expect(roomHeading('plantings', 10)).toBe('10 plantings is what your plan has room for');
  });

  it('says one of a thing in the singular', () => {
    expect(roomHeading('plantings', 1)).toBe('One planting is what your plan has room for');
    expect(roomHeading('containers', 1)).toBe('One container is what your plan has room for');
  });
});
