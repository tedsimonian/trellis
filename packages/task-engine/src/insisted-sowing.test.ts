import { describe, expect, it } from 'vitest';

import type { GenerationContext } from './context.js';
import { generateCandidates } from './generate.js';
import { validateCandidates } from './validate.js';
import { contextAt, forecastFrom, planting } from './fixtures.test-helper.js';

/*
 * A crop the gardener chose after its own sowing window had shut.
 *
 * The captain's principle of 24 August 2026: "a user can still grow a crop at
 * any point, we only suggest never hard gate". `scenario-plant-list.html` has
 * said the same since it was drawn: "it never refuses ... Grow it anyway is a
 * real control."
 *
 * It was not. A pick taken through that control on a row reading `Past its
 * sowing window` produced a plan with nothing in it: the sowing rules declined
 * every morning for the rest of the year, so the crop was chosen and never
 * mentioned again. This file is the claim that it is a real control now, and it
 * makes that claim the only way it can be made, which is by comparing the same
 * crop in the same bed with the two days swapped.
 *
 * **Cantaloupe outdoors is the sharpest case in the catalogue.** It is
 * `very_tender`, so its opening is held to the ninth-in-ten frost on 3 May, its
 * curated band closes two weeks after the average on 5 May, and it states no
 * late sowing at all. Three days, once a year, and every day after 5 May used to
 * be silence.
 *
 * **Kale under cover is the other half**, because a crop raised only in a tray
 * never reaches `ruleSowDirect` and so has no outdoor route to fall back on.
 * Its one window shuts on 17 February.
 */

/** A day inside cantaloupe's three-day outdoor window. */
const IN_THE_WINDOW = '2027-05-04';

/** A day well past it, which is the day the design system's own specimen is drawn on. */
const PAST_THE_WINDOW = '2027-06-20';

/** A day past kale's one window under cover, which shut on 17 February. */
const PAST_THE_TRAY = '2027-03-01';

/**
 * Warm enough for any curated germination minimum.
 *
 * The soil gate is a real check on a real day and it is not what this file is
 * about: cantaloupe asks for 18.3C and the Minneapolis archive sits near 10 in
 * May, so a fixture at the default reading would hold both arms alike and prove
 * nothing about either.
 */
const WARM_SOIL = { soil_temperature_c: 24 };

/** One bed, one crop, chosen on the day the pass runs. */
async function chosenOn(
  slug: string,
  day: string,
  overrides: Partial<GenerationContext> = {},
): Promise<GenerationContext> {
  return contextAt(day, [planting({ id: 'p1', crop_slug: slug, stage_entered_on: day })], {
    forecast: forecastFrom([day], [WARM_SOIL]),
    ...overrides,
  });
}

/** Which jobs a pass offers, by the rule that raised each one, in order. */
function rules(context: GenerationContext): readonly string[] {
  return generateCandidates(context).candidates.map((candidate) => candidate.rule_id);
}

/** Which of those jobs the caps really hand over. */
function releasedRules(context: GenerationContext): readonly string[] {
  const { candidates } = generateCandidates(context);
  return validateCandidates(context, candidates).validated.map((candidate) => candidate.rule_id);
}

describe('a crop chosen after its sowing window shut', () => {
  it('is offered the same jobs as the same crop chosen inside the window', async () => {
    const inSeason = await chosenOn('cantaloupe', IN_THE_WINDOW);
    const insisted = await chosenOn('cantaloupe', PAST_THE_WINDOW);

    // The whole claim of the branch, and it is an equality rather than a
    // presence check on purpose: "the same as growing it in season" has to mean
    // the same set of jobs, not a sowing card bolted onto an empty plan.
    expect(rules(insisted)).toStrictEqual(rules(inSeason));
    expect(rules(insisted)).toContain('sow.direct.open_window');
  });

  it('hands the sowing over rather than only generating it', async () => {
    const insisted = await chosenOn('cantaloupe', PAST_THE_WINDOW);

    expect(releasedRules(insisted)).toContain('sow.direct.open_window');
  });

  it('hands over the seed for it, so no sowing goes out unfunded', async () => {
    // `orderForRelease` states the invariant. A seed dated against a window that
    // shut in May would hold itself under the very sowing the same pass offers.
    const insisted = await chosenOn('cantaloupe', PAST_THE_WINDOW);
    const released = releasedRules(insisted);

    expect(released.some((rule) => rule.startsWith('acquire.seed'))).toBe(true);
  });

  it('offers the sowing under cover too, where the tray is the only route in', async () => {
    const insisted = await chosenOn('kale', PAST_THE_TRAY);

    expect(rules(insisted)).toContain('sow.indoor.open_window');
  });

  it('names no curated calendar figure, because none of them dated it', async () => {
    // A rule cites the fields it used. The day this sowing is offered from is
    // the gardener's own, so citing `late_sowing_habit` would be the product
    // claiming the record says there is a sowing left when it says the opposite.
    const insisted = await chosenOn('cantaloupe', PAST_THE_WINDOW);
    const sow = generateCandidates(insisted).candidates.find(
      (candidate) => candidate.family === 'sow.direct',
    );

    expect(sow?.justification.crop_fields).not.toContain('sowing.late_sowing_habit');
  });
});

describe('a crop chosen while its window was still open', () => {
  it('is silent once that window shuts, exactly as it always was', async () => {
    // The gardener really was offered this sowing and did not take it, so the
    // door closing on them is the honest answer and the diary's own entry
    // saying the sowing time ran out is the record of it.
    const context = await contextAt(
      PAST_THE_WINDOW,
      [planting({ id: 'p1', crop_slug: 'cantaloupe', stage_entered_on: IN_THE_WINDOW })],
      { forecast: forecastFrom([PAST_THE_WINDOW], [WARM_SOIL]) },
    );
    const { candidates, held } = generateCandidates(context);

    expect(candidates.some((candidate) => candidate.family === 'sow.direct')).toBe(false);
    expect(held.find((item) => item.family === 'sow.direct')?.reason).toContain('2027-05-05');
  });
});

describe('the one card the insistence buys', () => {
  it('stops asking once its own run is over, rather than asking all year', async () => {
    // Suggested once and then out of the way. The run is the family's own
    // ceiling, which is the longest the product ever offers one sowing over.
    const context = await contextAt(
      '2027-08-01',
      [planting({ id: 'p1', crop_slug: 'cantaloupe', stage_entered_on: PAST_THE_WINDOW })],
      { forecast: forecastFrom(['2027-08-01'], [WARM_SOIL]) },
    );

    expect(rules(context)).not.toContain('sow.direct.open_window');
  });
});
