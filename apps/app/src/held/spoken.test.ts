import { findFolkMeasure, findHardcodedUnit } from '@trellis/crop-schema/pure';
import { tokens } from '@trellis/design-tokens';
import { HELD_REASON_KINDS, type HeldReasonKind } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { HELD_SENTENCE, LONGEST_DAY_AND_MONTH } from './spoken';

/**
 * The gate over every sentence the app can say about a job it decided not to
 * raise.
 *
 * **Held prose passed no gate at all until 22 August 2026**, because none of it
 * had ever left a terminal: the engine writes a reason for every rule that
 * declines, a sweep counted at least 102 distinct shapes across 13 families, and
 * every one of them went to a developer's log. This is the change that puts one
 * on a phone, so this is where that stops being fine.
 *
 * Four checks, and the first is the one that makes the other three complete.
 *
 * 1. Every kind in the closed vocabulary has an entry, so a kind added to
 *    `@trellis/domain` cannot reach a phone without meeting this file. The
 *    compiler already refuses a missing key through `satisfies`; this is the
 *    other half, because a table annotated more loosely later would still fail
 *    here.
 * 2. The card body's cap, read from `@trellis/design-tokens` and never restated,
 *    so moving it in the design system moves the gate.
 * 3. The folk-measure vocabulary and the hardcoded-unit vocabulary, through the
 *    same two functions the crop schema runs over curated prose. Amendments A5
 *    and A6 apply to a held sentence exactly as they apply to a task. There is
 *    no second rendering in imperial to compare against, because a held sentence
 *    is a function of the fact alone: no entry in the table takes unit
 *    preferences, and nothing in the vocabulary carries a measurement to
 *    convert.
 * 4. The three words `voice-rules.html` bans from anything the agent says about
 *    something not happening.
 *
 * **Measured at the longest rendering rather than at one example.** A sentence
 * with two dates in it is longest when both dates are the longest day and month
 * there is, so the gate builds that rather than picking a date and hoping.
 */

/** The card body's cap, which is the nearest length the design system states. */
const CARD_BODY_MAX_CHARS = tokens.renderRule.cardBodyMaxChars;

/** `voice-rules.html` names all three, and a held reason is the agent speaking. */
const BANNED_WORDS = /\b(?:error|invalid|failed)\b/iu;

/**
 * The day behind `LONGEST_DAY_AND_MONTH`, which is what the wire carries.
 *
 * The sentence renders from an ISO day, so the gate hands it a real one and
 * lets `dayAndMonth` produce the longest words rather than writing them out.
 */
const LONGEST_ISO_DAY = '2027-09-30';

/**
 * Every sentence this table can produce, at its longest.
 *
 * One entry per kind that says anything at all. A kind whose entry is null says
 * nothing, and the first test is what holds that to a decision rather than an
 * omission.
 */
const LONGEST: Readonly<Partial<Record<HeldReasonKind, string>>> = {
  sowing_opens: HELD_SENTENCE.sowing_opens({
    kind: 'sowing_opens',
    opens_on: LONGEST_ISO_DAY,
    last_sowing_on: LONGEST_ISO_DAY,
  }),
};

describe('the closed vocabulary', () => {
  it('has an entry for every kind, so nothing reaches a phone unread', () => {
    const written = Object.keys(HELD_SENTENCE);

    expect(written.toSorted()).toStrictEqual([...HELD_REASON_KINDS].toSorted());
  });

  it('says nothing at all for a kind the design system publishes no sentence for', () => {
    // Silence is the same rule the product already applies to a crop field
    // marked low confidence, and `spoken.ts` records why beside each null.
    expect(HELD_SENTENCE.rain_covers_watering).toBeNull();
    expect(HELD_SENTENCE.watered_recently).toBeNull();
  });

  it('builds a longest rendering for every kind that says anything', () => {
    const speaking = Object.entries(HELD_SENTENCE)
      .filter(([, entry]) => entry !== null)
      .map(([kind]) => kind);

    expect(Object.keys(LONGEST).toSorted()).toStrictEqual(speaking.toSorted());
  });
});

describe('every held sentence', () => {
  const sentences = Object.entries(LONGEST);

  it.each(sentences)('%s fits the card body the design system draws', (_kind, sentence) => {
    expect(sentence.length).toBeLessThanOrEqual(CARD_BODY_MAX_CHARS);
  });

  it.each(sentences)('%s states no folk measure', (_kind, sentence) => {
    expect(findFolkMeasure(sentence)).toBeNull();
  });

  it.each(sentences)('%s writes no unit into the string', (_kind, sentence) => {
    // Amendment A6, and it is also why every entry in the table is a function of
    // the fact alone and takes no unit preferences: a figure with a unit on it
    // has to go through `formatMeasurement`, so a sentence that could carry one
    // could not be a plain string at all. Nothing in this vocabulary carries a
    // measurement, and a day count is not one.
    expect(findHardcodedUnit(sentence)).toBeNull();
  });

  it.each(sentences)('%s says no word the voice rules ban', (_kind, sentence) => {
    expect(sentence).not.toMatch(BANNED_WORDS);
  });

  it('names the longest month the gate claims to measure at', () => {
    // The one thing `LONGEST_DAY_AND_MONTH` asserts about itself: that it is
    // what `dayAndMonth` really writes for that day. A drifted constant would
    // quietly measure the cap against a shorter sentence than a gardener sees.
    expect(LONGEST.sowing_opens).toContain(LONGEST_DAY_AND_MONTH);
  });
});
