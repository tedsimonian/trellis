import { findFolkMeasure, findHardcodedUnit } from '@trellis/crop-schema/pure';
import { tokens } from '@trellis/design-tokens';
import { HELD_REASON_KINDS, type HeldReasonKind } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { NOTHING_CLOSING_CLAUSE, restReasonLine } from '../day/copy';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { HELD_SENTENCE, LONGEST_DAY_AND_MONTH } from './spoken';

/**
 * The gate over every sentence the app can say about a job it decided not to
 * raise.
 *
 * **Held prose passed no gate at all until 22 August 2026**, because none of it
 * had ever left a terminal: the engine writes a reason for every rule that
 * declines, a sweep counted at least 102 distinct shapes across 13 families, and
 * every one of them went to a developer's log. This is the change that puts them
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
 * **Measured at what a gardener actually reads, and at every value of it rather
 * than at one example.** A sentence with two dates in it is longest when both
 * are the longest day and month there is, so the gate builds that. The rain
 * clause is never drawn alone, so the gate measures it inside the quiet day's
 * joined line, and it measures every horizon the curated catalogue can produce
 * rather than reasoning about which count word is the longest.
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
 * The shortest horizon a rain hold can carry, which is the day being planned.
 *
 * `waterFacts` slices the forecast from that day, and a hold needs rain in the
 * slice, so the slice is never empty.
 */
const SHORTEST_RAIN_HORIZON = 1;

/**
 * Every watering cadence the curated catalogue states, which is every horizon a
 * rain hold can carry.
 *
 * Read rather than written down, because the horizon is `min(cadence, forecast
 * length)`, so the largest cadence in the catalogue is the largest figure the
 * sentence can ever name. A record curated to want water less often than any
 * record does today re-runs this gate at its new figure instead of leaving the
 * longest sentence unmeasured.
 */
const CURATED_CADENCES: readonly number[] = Object.values(CROP_CATALOGUE).flatMap((crop) =>
  crop.stages.flatMap((stage) =>
    stage.task_cadence_days === undefined ? [] : [stage.task_cadence_days],
  ),
);

/** Every horizon the rain clause can be asked for, from one to the deepest cadence. */
const RAIN_HORIZONS: readonly number[] = Array.from(
  { length: Math.max(...CURATED_CADENCES) },
  (_unused, index) => SHORTEST_RAIN_HORIZON + index,
);

/**
 * The rain clause at one horizon, inside the line the quiet day really draws.
 *
 * Both halves, because both is the longest the line ever gets and the rain half
 * is the one that opens it.
 *
 * @param days - How many forecast days the rain was counted over.
 * @returns The whole sentence a gardener reads on that day.
 */
function rainLineOf(days: number): string {
  const line = restReasonLine([
    HELD_SENTENCE.rain_covers_watering({ kind: 'rain_covers_watering', forecast_days: days }),
    NOTHING_CLOSING_CLAUSE,
  ]);
  if (line === null) throw new Error('the quiet day drew no line from two clauses');
  return line;
}

/**
 * Everything this table can put in front of a gardener, keyed by kind.
 *
 * One entry per kind that says anything at all, and every rendering of it that a
 * curated record can produce. A kind whose entry is null says nothing, and the
 * first test is what holds that to a decision rather than an omission.
 */
const RENDERINGS: Readonly<Partial<Record<HeldReasonKind, readonly string[]>>> = {
  sowing_opens: [
    HELD_SENTENCE.sowing_opens({
      kind: 'sowing_opens',
      opens_on: LONGEST_ISO_DAY,
      last_sowing_on: LONGEST_ISO_DAY,
    }),
  ],
  rain_covers_watering: RAIN_HORIZONS.map(rainLineOf),
};

describe('the closed vocabulary', () => {
  it('has an entry for every kind, so nothing reaches a phone unread', () => {
    const written = Object.keys(HELD_SENTENCE);

    expect(written.toSorted()).toStrictEqual([...HELD_REASON_KINDS].toSorted());
  });

  it('says nothing at all for a kind the design system publishes no sentence for', () => {
    // Silence is the same rule the product already applies to a crop field
    // marked low confidence, and `spoken.ts` records why beside the null.
    expect(HELD_SENTENCE.watered_recently).toBeNull();
  });

  it('renders every kind that says anything, at every value it can be asked for', () => {
    const speaking = Object.entries(HELD_SENTENCE)
      .filter(([, entry]) => entry !== null)
      .map(([kind]) => kind);

    expect(Object.keys(RENDERINGS).toSorted()).toStrictEqual(speaking.toSorted());
  });

  it('measures the rain clause at every cadence the catalogue curates', () => {
    // The claim the gate rests on: the horizons swept are the horizons a real
    // garden can produce. Today that is one to seven, and sweetcorn at harvest
    // is the only stage that asks for one.
    expect(RAIN_HORIZONS).toStrictEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(rainLineOf(1)).toContain('Rain today');
    expect(rainLineOf(3)).toContain('Rain in the next three days');
  });
});

describe('every held sentence', () => {
  const sentences = Object.entries(RENDERINGS).flatMap(([kind, drawn]) =>
    drawn.map((sentence, index) => [`${kind} ${String(index)}`, sentence] as const),
  );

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
    // measurement, and a count of days is not one.
    expect(findHardcodedUnit(sentence)).toBeNull();
  });

  it.each(sentences)('%s says no word the voice rules ban', (_kind, sentence) => {
    expect(sentence).not.toMatch(BANNED_WORDS);
  });

  it('names the longest month the gate claims to measure at', () => {
    // The one thing `LONGEST_DAY_AND_MONTH` asserts about itself: that it is
    // what `dayAndMonth` really writes for that day. A drifted constant would
    // quietly measure the cap against a shorter sentence than a gardener sees.
    expect(RENDERINGS.sowing_opens?.[0]).toContain(LONGEST_DAY_AND_MONTH);
  });
});
