import {
  WINDOW_BOUNDS_BY_FAMILY,
  addDays,
  formatIsoDate,
  lastUsableDate,
  parseIsoDate,
  weekdayName,
  type StageKey,
  type TaskFamily,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import type { GenerationContext } from './context.js';
import { dateFromLastFrost } from './frost-anchor.js';
import { generateCandidates } from './generate.js';
import { synthesise } from './synthesise.js';
import { validateCandidates } from './validate.js';
import {
  APRIL_DATES,
  IMPERIAL_UNITS,
  METRIC_UNITS,
  MINNEAPOLIS,
  contextAt,
  day,
  forecastFrom,
  planting,
} from './fixtures.test-helper.js';

/** Milliseconds in one hour, for asserting a window against its family's bounds. */
const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

/** Days in a week, which is how many the weekday sweep below has to spell. */
const DAYS_IN_A_WEEK = 7;

describe('the frost anchor', () => {
  it('offsets a hardy crop from the average last frost', () => {
    // Radish: 4 weeks before the average. 21 April minus 28 days is 24 March.
    const date = dateFromLastFrost(MINNEAPOLIS, 2027, -4, 'hardy');
    expect(formatIsoDate(date)).toBe('2027-03-24');
  });

  it('holds a tender crop back to the late frost date when the average would be earlier', () => {
    // Basil states zero weeks from the last frost. The average is 21 April and
    // the ninetieth percentile is 3 May, so the safety margin wins.
    const date = dateFromLastFrost(MINNEAPOLIS, 2027, 0, 'very_tender');
    expect(formatIsoDate(date)).toBe('2027-05-03');
  });

  it('lets a tender crop past the late frost date when its own offset is later still', () => {
    // Cherry tomato states two weeks after the average, which is 5 May, later
    // than the 3 May ninetieth percentile. The record's own figure wins.
    const date = dateFromLastFrost(MINNEAPOLIS, 2027, 2, 'tender');
    expect(formatIsoDate(date)).toBe('2027-05-05');
  });

  it('never applies the margin to a hardy crop, even when it would be later', () => {
    const date = dateFromLastFrost(MINNEAPOLIS, 2027, 0, 'hardy');
    expect(formatIsoDate(date)).toBe('2027-04-21');
  });
});

describe('sow.direct', () => {
  it('produces a candidate inside the window with the record values in its slots', async () => {
    const context = await contextAt('2027-04-15', [planting({ id: 'p1', crop_slug: 'radish' })]);
    const { candidates } = generateCandidates(context);
    const sow = candidates.find((candidate) => candidate.family === 'sow.direct');

    expect(sow).toBeDefined();
    expect(sow?.template_id).toBe('sow.direct.open_window');
    // Straight from the crop record: Utah State's half inch, and the widened
    // thinning distance.
    // Source native, and stored source native: the slot carries the record's own
    // metric figure whatever the gardener has chosen to read, so a change of
    // setting re-renders the sentence rather than losing the number.
    expect(sow?.slot_values['sow_depth']).toBe(12.7);
    expect(sow?.slot_values['spacing']).toBe(10.2);
    expect(sow?.justification.crop_fields).toContain(
      'sowing.sow_outdoor_weeks_relative_to_last_frost',
    );
  });

  it('holds when the soil is colder than the crop record allows', async () => {
    const context = await contextAt('2027-04-15', [planting({ id: 'p1', crop_slug: 'radish' })], {
      forecast: forecastFrom(APRIL_DATES, [{ soil_temperature_c: 2 }]),
    });
    const { candidates, held } = generateCandidates(context);

    expect(candidates.some((candidate) => candidate.family === 'sow.direct')).toBe(false);
    // Written in the units the account reads, which for this context is metric.
    // 4.4C is Utah State's 40F, and a whole degree is all the sentence needs.
    expect(held.find((item) => item.family === 'sow.direct')?.reason).toContain(
      'below the 4°C minimum',
    );
  });

  it('holds a very tender crop until the late frost date, not the average', async () => {
    // Basil names both ways of starting, so the gardener's own answer is what
    // says this one is waiting on the outdoor window rather than on a tray.
    const context = await contextAt('2027-04-15', [
      planting({ id: 'p1', crop_slug: 'basil', raised_under_cover: false }),
    ]);
    const { held } = generateCandidates(context);
    const reason = held.find((item) => item.family === 'sow.direct')?.reason ?? '';

    expect(reason).toContain('2027-05-03');
    expect(reason).toContain('nine years in ten');
  });

  it('holds once the year has no sowing left in it', async () => {
    // Radish's curated band closes six weeks after the average last frost, which
    // is 2 June, and the last sowing that still ripens before the frost has to
    // go in by 30 August. Both dates, and which window a given day falls in,
    // belong to `late-sowing.test.ts`; this asserts only that a pass past every
    // one of them offers nothing.
    const context = await contextAt('2027-09-15', [planting({ id: 'p1', crop_slug: 'radish' })], {
      forecast: forecastFrom(['2027-09-15']),
    });
    const { candidates, held } = generateCandidates(context);

    expect(candidates.some((candidate) => candidate.family === 'sow.direct')).toBe(false);
    expect(held.find((item) => item.family === 'sow.direct')?.reason).toContain(
      'had to go in by 2027-08-30',
    );
  });

  it('never emits language, only a template identifier and slots', async () => {
    const context = await contextAt('2027-04-15', [planting({ id: 'p1', crop_slug: 'radish' })]);
    const { candidates } = generateCandidates(context);

    for (const candidate of candidates) {
      expect(Object.keys(candidate)).not.toContain('headline');
      expect(Object.keys(candidate)).not.toContain('instructions');
    }
  });
});

describe('sow.indoor', () => {
  it('counts back from the planting-out date rather than from the frost date', async () => {
    // Cherry tomato plants out on 5 May and starts 5 to 8 weeks before that, so
    // the window runs 10 March to 31 March.
    const context = await contextAt(
      '2027-03-20',
      [planting({ id: 'p1', crop_slug: 'cherry-tomato' })],
      {
        forecast: forecastFrom(['2027-03-20']),
      },
    );
    const { candidates } = generateCandidates(context);
    const sow = candidates.find((candidate) => candidate.family === 'sow.indoor');

    expect(sow).toBeDefined();
    expect(sow?.justification.precondition).toContain('2027-05-05');
  });

  it('holds after the window has closed, naming the date', async () => {
    // Chosen in February, so the gardener really was offered this sowing and did
    // not take it. A crop chosen after the window shut is the other case and is
    // offered the sowing anyway; see `insisted-sowing.test.ts`.
    const context = await contextAt('2027-04-15', [
      planting({ id: 'p1', crop_slug: 'cherry-tomato', stage_entered_on: '2027-02-01' }),
    ]);
    const { held } = generateCandidates(context);

    expect(held.find((item) => item.family === 'sow.indoor')?.reason).toContain(
      'closed on 2027-03-31',
    );
  });
});

describe('watering', () => {
  it('is satisfied by forecast rain rather than cancelled by it', async () => {
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'radish',
          status: 'active',
          current_stage_key: 'seedling',
          last_watered_on: '2027-04-11',
        }),
      ],
      { forecast: forecastFrom(APRIL_DATES, [{ precipitation_mm: 20 }]) },
    );
    const { candidates, held } = generateCandidates(context);

    expect(candidates.some((candidate) => candidate.family === 'water.outdoor')).toBe(false);
    expect(held.find((item) => item.family === 'water.outdoor')?.reason).toContain(
      '20 mm of rain is forecast',
    );
  });

  it('produces a candidate in a dry spell, citing every weather row it read', async () => {
    const context = await contextAt('2027-04-15', [
      planting({
        id: 'p1',
        crop_slug: 'radish',
        status: 'active',
        current_stage_key: 'seedling',
        last_watered_on: '2027-04-11',
      }),
    ]);
    const { candidates } = generateCandidates(context);
    const water = candidates.find((candidate) => candidate.family === 'water.outdoor');

    expect(water).toBeDefined();
    expect(water?.weather_dependent).toBe(true);
    expect(water?.justification.weather_rows).toHaveLength(3);
  });
});

/** One active planting of a crop at a stage, on a dry day in Minneapolis. */
async function activeAt(slug: string, stageKey: StageKey) {
  return contextAt('2027-04-15', [
    planting({ id: 'p1', crop_slug: slug, status: 'active', current_stage_key: stageKey }),
  ]);
}

/** The one candidate of a family a pass produced, or undefined when it produced none. */
function candidateOfFamily(context: GenerationContext, family: TaskFamily) {
  return generateCandidates(context).candidates.find((candidate) => candidate.family === family);
}

describe('pinching', () => {
  it('takes out the side shoots on a crop whose record says side shoot', async () => {
    const context = await activeAt('cherry-tomato', 'vegetative');
    const pinch = candidateOfFamily(context, 'prune.pinch');
    const task = synthesise(pinch!, context.at, METRIC_UNITS);

    expect(pinch?.template_id).toBe('prune.pinch.side_shoots');
    expect(pinch?.justification.crop_fields).toContain('training.pinch_style');
    expect(task.headline).toBe('Pinch out the cherry tomato side shoots');
    expect(task.instructions).toContain('V where each leaf meets the main stem');
  });

  it('takes out the growing tip on a crop whose record says growing tip', async () => {
    const context = await activeAt('basil', 'vegetative');
    const pinch = candidateOfFamily(context, 'prune.pinch');
    const task = synthesise(pinch!, context.at, METRIC_UNITS);

    // The opposite instruction, from the same family and the same stage action.
    expect(pinch?.template_id).toBe('prune.pinch.growing_tip');
    expect(task.instructions).toContain('Cut the top off each stem');
    expect(task.instructions).not.toContain('side shoot');
  });

  it('says nothing at all on a crop that is never pinched', async () => {
    const context = await activeAt('radish', 'vegetative');

    expect(candidateOfFamily(context, 'prune.pinch')).toBeUndefined();
  });
});

describe('pollination', () => {
  it('speaks at flowering on a crop whose sexes sit in separate flowers', async () => {
    const context = await activeAt('courgette', 'flowering');
    const pollinate = candidateOfFamily(context, 'pollinate');
    const task = synthesise(pollinate!, context.at, METRIC_UNITS);

    expect(pollinate?.template_id).toBe('pollinate.by_insects');
    expect(pollinate?.justification.crop_fields).toContain('flower_sexes');
    expect(task.card_body).toContain('The first flowers are male and drop');
    expect(task.instructions).toContain('shrivels was never pollinated');
  });

  it('says nothing on a tomato, whose every flower can set fruit on its own', async () => {
    const context = await activeAt('cherry-tomato', 'flowering');

    expect(candidateOfFamily(context, 'pollinate')).toBeUndefined();
  });
});

describe('watering a crop that splits when the water is uneven', () => {
  it('names the two faults and their true cause once the fruit is on', async () => {
    const context = await activeAt('cherry-tomato', 'fruiting');
    const water = candidateOfFamily(context, 'water.outdoor');
    const task = synthesise(water!, context.at, METRIC_UNITS);

    expect(water?.template_id).toBe('water.outdoor.keep_it_even');
    expect(water?.justification.crop_fields).toContain('water.consistency_faults');
    expect(task.card_body).toContain('blossom end rot and fruit splitting');
    expect(task.instructions).toContain('looks like a disease when it is not one');
  });

  it('holds its tongue while the plant is still growing leaf', async () => {
    // Both faults are curated against the fruiting and harvest stages. Saying
    // it at vegetative would spend the one chance the product has to be
    // believed about it.
    const context = await activeAt('cherry-tomato', 'vegetative');
    const water = candidateOfFamily(context, 'water.outdoor');

    expect(water?.template_id).toBe('water.outdoor.dry_spell');
  });

  it('leaves the plain watering task alone on a crop that names no such fault', async () => {
    const context = await activeAt('radish', 'vegetative');
    const water = candidateOfFamily(context, 'water.outdoor');

    expect(water?.template_id).toBe('water.outdoor.dry_spell');
  });
});

describe('harvesting', () => {
  it('states what a ripe one looks like, from the record and not from a rule', async () => {
    const context = await activeAt('cherry-tomato', 'harvest');
    const harvest = candidateOfFamily(context, 'harvest');
    const task = synthesise(harvest!, context.at, METRIC_UNITS);

    expect(harvest?.justification.crop_fields).toContain('harvest.ripeness_cues');
    expect(task.instructions).toContain('coloured all over');
    expect(task.instructions).toContain('come off on its own');
  });

  it('states a size cue in the gardener s own units, because colour is not the cue here', async () => {
    const context = await activeAt('radish', 'harvest');
    const harvest = candidateOfFamily(context, 'harvest');

    // The curated cue carries `{{2.5 cm}}`, and a YAML field cannot carry a
    // template slot, so the same conversion layer renders it by the other door.
    expect(synthesise(harvest!, context.at, METRIC_UNITS).instructions).toContain('2.5 cm');
    expect(synthesise(harvest!, context.at, IMPERIAL_UNITS).instructions).toContain('1 in');
  });

  it('says what leaving it costs on a crop whose sources state a cost', async () => {
    const context = await activeAt('courgette', 'harvest');
    const harvest = candidateOfFamily(context, 'harvest');
    const task = synthesise(harvest!, context.at, METRIC_UNITS);

    // The single fact most likely to end a beginner's courgette harvest.
    expect(task.instructions).toContain('stops the plant setting any more');
  });
});

describe('frost protection', () => {
  it('fires for a tender crop inside the band lookahead', async () => {
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'basil',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
      ],
      {
        forecast: forecastFrom(APRIL_DATES, [
          {},
          { frost_probability: 0.75, frost_band: 'high', temperature_min_c: -1 },
        ]),
      },
    );
    const { candidates } = generateCandidates(context);
    const frost = candidates.find((candidate) => candidate.family === 'frost.protect');

    expect(frost?.urgency).toBe(5);
    expect(frost?.slot_values['frost_probability_percent']).toBe(75);
  });

  it('names no night on the card, in the headline or in the body', async () => {
    // The inverse of the gate that stood here until 23 August 2026, which held
    // the card to naming its own night in both sentences. Naming it was
    // reversed: a slot is filled at generation and frozen into the task at
    // promotion, so a phrase on a stored card is read on whatever later day the
    // card is still standing, and released task content never changes. The
    // design system's own urgency-5 frost specimen names no night either.
    //
    // Two nights out on the high band, which is the furthest that band reaches,
    // so a template that had kept the night would say a weekday here and could
    // not slip through on "tonight" reading as ordinary prose.
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'basil',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
      ],
      {
        forecast: forecastFrom(APRIL_DATES, [
          {},
          {},
          { frost_probability: 0.7, frost_band: 'high', temperature_min_c: -1 },
        ]),
      },
    );
    const { candidates } = generateCandidates(context);
    const frost = candidates.find((candidate) => candidate.family === 'frost.protect');
    const card = synthesise(frost!, context.at, METRIC_UNITS);

    // Swept rather than typed, so a weekday cannot come back under a name this
    // list forgot. Thursday the fifteenth, so the night in question is Saturday.
    const everyWeekday = Array.from({ length: DAYS_IN_A_WEEK }, (_unused, day) =>
      weekdayName(addDays(parseIsoDate('2027-04-12'), day)),
    );
    for (const sentence of [card.headline, card.card_body]) {
      expect(sentence).not.toContain('tonight');
      for (const weekday of everyWeekday) expect(sentence).not.toContain(weekday);
    }
    expect(card.card_body).toContain('Frost is likely, at about 70 percent');
  });

  it('counts the nights from the day the garden is having, not the UTC date', async () => {
    // Three in the Chicago afternoon is already the next day four hours later in
    // UTC. Counted from the instant, tomorrow night is four hours away, which
    // truncates to nought nights, and the window would then close with today
    // rather than with the night it is about. Counted from the garden's own
    // calendar day it is one night out and the window reaches that night. The
    // card says no night either way, so the window is the whole claim here.
    const chicagoAfternoon = new Date('2027-04-15T20:00:00.000Z');
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'basil',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
      ],
      {
        at: chicagoAfternoon,
        forecast: forecastFrom(APRIL_DATES, [
          {},
          { frost_probability: 0.75, frost_band: 'high', temperature_min_c: -1 },
        ]),
      },
    );
    const { candidates } = generateCandidates(context);
    const frost = candidates.find((candidate) => candidate.family === 'frost.protect');

    expect(frost?.window_end.toISOString()).toBe('2027-04-17T00:00:00.000Z');
  });

  it('reads a garden east of UTC on its own day too, where the UTC date is yesterday', async () => {
    // The mirror of the case above. Five in the Seoul morning is the previous
    // day in UTC, so the frost falls on the night the garden is already having
    // and the window has to close with that night rather than a day later.
    const seoulMorning = new Date('2027-04-15T20:00:00.000Z');
    const context = await contextAt(
      '2027-04-16',
      [
        planting({
          id: 'p1',
          crop_slug: 'basil',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
      ],
      {
        at: seoulMorning,
        forecast: forecastFrom(APRIL_DATES, [
          {},
          { frost_probability: 0.75, frost_band: 'high', temperature_min_c: -1 },
        ]),
      },
    );
    const { candidates } = generateCandidates(context);
    const frost = candidates.find((candidate) => candidate.family === 'frost.protect');

    expect(frost?.window_end.toISOString()).toBe('2027-04-17T00:00:00.000Z');
  });

  it('gives a pass that runs late in the frosty day the whole of that day', async () => {
    // The `trellis/forecast.changed` pass runs at whatever instant the event
    // fires, so a Minneapolis garden reaches this every afternoon. The window
    // opens on the pass's own day rather than on the pass's own instant, so
    // what is left of the frosty day is never what the card is measured by:
    // the job is the whole of the day the frost falls on, and the gardener's
    // own position inside it is what the window bar draws rather than what the
    // window states.
    const lateInTheDay = new Date('2027-04-15T20:00:00.000Z');
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'basil',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
      ],
      {
        at: lateInTheDay,
        forecast: forecastFrom(APRIL_DATES, [
          { frost_probability: 0.75, frost_band: 'high', temperature_min_c: -1 },
        ]),
      },
    );
    const { candidates } = generateCandidates(context);
    const frost = candidates.find((candidate) => candidate.family === 'frost.protect');

    expect(frost?.window_start.toISOString()).toBe('2027-04-15T00:00:00.000Z');
    expect(frost?.window_end.toISOString()).toBe('2027-04-16T00:00:00.000Z');
    expect(lastUsableDate(frost!)).toBe('2027-04-15');
    expect(frost?.window_clamped_to_band).toBe(false);
  });

  it('draws the card for tonight in an evening pass west of UTC', async () => {
    // This is the case the guard used to hold, and holding meant no card at
    // all. The latest instant `calendarDayIn` still answers the fifteenth for a
    // Minneapolis garden is five in the morning on the sixteenth in UTC terms,
    // which is past the UTC end of the day the window used to be measured
    // against, so an evening `trellis/forecast.changed` pass asked for a window
    // that ended before it began and every garden west of UTC was told nothing
    // about a frost it still had the evening to cover for.
    //
    // The window opens on `passDay` now, so the card is the whole of the
    // garden's own fifteenth and it still names the fifteenth.
    const theGardensOwnEvening = new Date('2027-04-16T02:00:00.000Z');
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'basil',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
      ],
      {
        at: theGardensOwnEvening,
        forecast: forecastFrom(APRIL_DATES, [
          { frost_probability: 0.75, frost_band: 'high', temperature_min_c: -1 },
        ]),
      },
    );
    const { candidates, held } = generateCandidates(context);
    const frost = candidates.find((candidate) => candidate.family === 'frost.protect');

    expect(frost?.window_end.toISOString()).toBe('2027-04-16T00:00:00.000Z');
    expect(lastUsableDate(frost!)).toBe('2027-04-15');
    expect(held.some((entry) => entry.family === 'frost.protect')).toBe(false);
  });

  it('holds a night already behind the day the pass is standing on', async () => {
    // The guard the case above used to fall into, restated as the one thing it
    // can still mean. A forecast that opens on today cannot hold such a row, so
    // this is the generator being handed a slice its caller sliced; the card is
    // held rather than written, because a window that ended before it opened is
    // born overdue and the expiry sweep reaches it on the same pass.
    const context = await contextAt(
      '2027-04-16',
      [
        planting({
          id: 'p1',
          crop_slug: 'basil',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
      ],
      {
        at: new Date('2027-04-16T10:00:00.000Z'),
        forecast: forecastFrom(APRIL_DATES, [
          { frost_probability: 0.75, frost_band: 'high', temperature_min_c: -1 },
        ]),
      },
    );
    const { candidates, held } = generateCandidates(context);

    expect(candidates.filter((candidate) => candidate.family === 'frost.protect')).toEqual([]);
    expect(held.find((entry) => entry.family === 'frost.protect')?.reason).toContain(
      'which is behind 2027-04-16, the day this pass is standing on',
    );
  });

  it('never fires for a hardy crop, whatever the forecast says', async () => {
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'radish',
          status: 'active',
          current_stage_key: 'seedling',
        }),
      ],
      {
        forecast: forecastFrom(APRIL_DATES, [
          { frost_probability: 1, frost_band: 'high', temperature_min_c: -3 },
        ]),
      },
    );
    const { candidates, held } = generateCandidates(context);

    expect(candidates.some((candidate) => candidate.family === 'frost.protect')).toBe(false);
    expect(held.some((item) => item.family === 'frost.protect')).toBe(false);
  });

  it('holds a frost beyond its band lookahead rather than acting on it early', async () => {
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'basil',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
      ],
      {
        forecast: forecastFrom(APRIL_DATES, [
          {},
          {},
          {},
          {},
          {},
          { frost_probability: 1, frost_band: 'high' },
        ]),
      },
    );
    const { candidates, held } = generateCandidates(context);

    expect(candidates.some((candidate) => candidate.family === 'frost.protect')).toBe(false);
    expect(held.find((item) => item.family === 'frost.protect')?.reason).toContain(
      'beyond the 2 day lookahead',
    );
  });

  it('raises one card for a bed, however many plants of the crop stand in it', async () => {
    // Throwing the fleece over a bed covers every basil in it, which is one job
    // and was one card per plant until 21 August 2026.
    const plants = ['a', 'b', 'c'].map((label) =>
      planting({
        id: `basil-${label}`,
        crop_slug: 'basil',
        status: 'active',
        current_stage_key: 'vegetative',
      }),
    );
    const context = await contextAt('2027-04-15', plants, {
      forecast: forecastFrom(APRIL_DATES, [
        { frost_probability: 0.75, frost_band: 'high', temperature_min_c: -1 },
      ]),
    });
    const { candidates } = generateCandidates(context);
    const frost = candidates.filter((candidate) => candidate.family === 'frost.protect');

    expect(frost).toHaveLength(1);
    expect(frost[0]?.planting_id).toBe('basil-a');
  });

  it('raises one card for a bed holding two crops, in the words of the more sensitive', async () => {
    // The sheet does not ask what is under it. Basil is very tender and a cherry
    // tomato is tender, so the card is basil's own card and the tomato beside it
    // is covered by the same act. See `the_container` in the domain.
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'tomato',
          crop_slug: 'cherry-tomato',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
        planting({
          id: 'basil',
          crop_slug: 'basil',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
      ],
      {
        forecast: forecastFrom(APRIL_DATES, [
          { frost_probability: 0.75, frost_band: 'high', temperature_min_c: -1 },
        ]),
      },
    );
    const { candidates } = generateCandidates(context);
    const frost = candidates.filter((candidate) => candidate.family === 'frost.protect');

    expect(frost).toHaveLength(1);
    expect(frost[0]?.planting_id).toBe('basil');
    expect(frost[0]?.slot_values['plant_name']).toBe('basil');
    // The card cites the record it speaks from and no other, so the sentence
    // stays one a curated record stands behind.
    expect(frost[0]?.justification.crop_fields).toEqual([
      'stages.vegetative.frost_tolerance_at_stage',
    ]);
  });

  it('reads how sensitive a plant is at the stage it is standing on', async () => {
    // Broccoli is a hardy crop that is only half hardy while it is still under
    // its seed leaves, so at `sown` it needs covering and is still the more
    // tolerant of the two. The tomato speaks.
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'broccoli',
          crop_slug: 'broccoli',
          status: 'active',
          current_stage_key: 'sown',
        }),
        planting({
          id: 'tomato',
          crop_slug: 'cherry-tomato',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
      ],
      {
        forecast: forecastFrom(APRIL_DATES, [
          { frost_probability: 0.75, frost_band: 'high', temperature_min_c: -1 },
        ]),
      },
    );
    const { candidates } = generateCandidates(context);
    const frost = candidates.filter((candidate) => candidate.family === 'frost.protect');

    expect(frost).toHaveLength(1);
    expect(frost[0]?.planting_id).toBe('tomato');
  });

  it('raises a card for each container, because one sheet covers one bed', async () => {
    // The boundary is the fleece rather than the roof: a second bed is a second
    // sheet and a second card, and it is the only boundary `container_label`
    // can be filled from.
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'in-the-bed',
          crop_slug: 'basil',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
        planting({
          id: 'in-the-pot',
          crop_slug: 'basil',
          container_id: 'pot',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
      ],
      {
        forecast: forecastFrom(APRIL_DATES, [
          { frost_probability: 0.75, frost_band: 'high', temperature_min_c: -1 },
        ]),
      },
    );
    const twoContainers = {
      ...context,
      space: {
        ...context.space,
        containers: [
          ...context.space.containers,
          {
            id: 'pot',
            kind: 'pot' as const,
            label: 'the pot by the door',
            depth_cm: 30,
            volume_l: 20,
            quantity: 1,
          },
        ],
      },
    };
    const { candidates } = generateCandidates(twoContainers);
    const frost = candidates.filter((candidate) => candidate.family === 'frost.protect');

    expect(frost.map((candidate) => candidate.planting_id)).toEqual(['in-the-bed', 'in-the-pot']);
  });

  it('keeps its per-night window, because the fleece comes off at dawn', async () => {
    // Unlike the heat interrupt beside it. A night is what kills, the fleece
    // comes off in the morning so the plants get light, and it goes back on the
    // next evening, so two frosty nights are two cards.
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'basil',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
      ],
      {
        forecast: forecastFrom(APRIL_DATES, [
          { frost_probability: 0.75, frost_band: 'high', temperature_min_c: -1 },
          { frost_probability: 0.75, frost_band: 'high', temperature_min_c: -1 },
        ]),
      },
    );
    const { candidates } = generateCandidates(context);
    const frost = candidates.find((candidate) => candidate.family === 'frost.protect');

    expect(frost?.window_end.toISOString()).toBe('2027-04-16T00:00:00.000Z');
  });

  it('is one card a night, because a later pass overlaps the morning card', async () => {
    // The whole of what stops a second card for one night, and it is checked
    // rather than assumed. Every window on one night ends at that night's own
    // end, whatever instant the pass ran at, so the morning card and any later
    // candidate always overlap and `rejectForDuplicate` refuses the later one.
    // No guard of its own is needed and none is written.
    const morning = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'basil',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
      ],
      {
        forecast: forecastFrom(APRIL_DATES, [
          { frost_probability: 0.75, frost_band: 'high', temperature_min_c: -1 },
        ]),
      },
    );
    const raised = generateCandidates(morning).candidates.find(
      (candidate) => candidate.family === 'frost.protect',
    );
    const open = synthesise(raised!, morning.at, morning.units);

    const afternoon = {
      ...morning,
      at: new Date('2027-04-15T19:00:00.000Z'),
      openTasks: [open],
    };
    const { candidates } = generateCandidates(afternoon);
    const again = candidates.find((candidate) => candidate.family === 'frost.protect');
    const { validated, judged } = validateCandidates(afternoon, candidates);
    const verdict = judged.find((entry) => entry.candidate.family === 'frost.protect');

    expect(again?.window_end.toISOString()).toBe(open.window_end.toISOString());
    expect(validated.filter((candidate) => candidate.family === 'frost.protect')).toEqual([]);
    expect(verdict?.reason).toBe(
      'a frost.protect task for this planting is already open in an overlapping window',
    );
  });
});

describe('heat.protect', () => {
  /** A week whose first days are hot, which is the shape every case below varies. */
  const hotWeek = (maxima: readonly number[], minima: readonly number[] = []) =>
    forecastFrom(
      APRIL_DATES,
      APRIL_DATES.map((_date, index) => ({
        temperature_max_c: maxima[index] ?? 15,
        temperature_min_c: minima[index] ?? 10,
      })),
    );

  it('warns a bolting crop, at the interrupt level, with the record’s own onset', async () => {
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'radish',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
      ],
      { forecast: hotWeek([28, 30]) },
    );
    const { candidates } = generateCandidates(context);
    const heat = candidates.find((candidate) => candidate.family === 'heat.protect');

    expect(heat?.template_id).toBe('heat.protect.bolt');
    // Utah State's 80 F, as the record states it and not as anything rounded.
    expect(heat?.slot_values['onset_temperature']).toBe(26.7);
    expect(heat?.slot_values['peak_temperature']).toBe(30);
    expect(heat?.slot_values['run_days']).toBe(2);
    // The run starts today, so it is a loss inside 24 hours and it earns the
    // one channel that breaks through.
    expect(heat?.urgency).toBe(5);
    expect(heat?.justification.crop_fields).toContain('heat.day_max_temp_c');
  });

  it('tells the gardener what to do about it, from the crop record', async () => {
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'radish',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
      ],
      { forecast: hotWeek([28, 30]) },
    );
    const { candidates } = generateCandidates(context);
    const heat = candidates.find((candidate) => candidate.family === 'heat.protect');
    const task = synthesise(heat!, parseIsoDate('2027-04-15'), METRIC_UNITS);

    // Radish names all three reliefs, and every one of them has to reach the
    // person. An interrupt with no action is bad news and nothing else.
    expect(task.instructions).toContain('Put shade over the bed');
    expect(task.instructions).toContain('Water early in the morning');
    expect(task.instructions).toContain('Take what is ready now');
  });

  it('never warns a crop whose record carries no heat group', async () => {
    // Basil flowers in heat and no consulted source publishes a temperature, so
    // the record states none and the product says nothing rather than
    // inventing one. Silence, not a held reason: there is nothing to explain.
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'basil',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
      ],
      { forecast: hotWeek([38, 39, 40, 41, 42]) },
    );
    const { candidates, held } = generateCandidates(context);

    expect(candidates.some((candidate) => candidate.family === 'heat.protect')).toBe(false);
    expect(held.some((item) => item.family === 'heat.protect')).toBe(false);
  });

  it('never tells a crop that cannot bolt that it is about to bolt', async () => {
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'cherry-tomato',
          status: 'active',
          current_stage_key: 'flowering',
        }),
      ],
      { forecast: hotWeek([32, 33], [22, 22]) },
    );
    const { candidates } = generateCandidates(context);
    const heat = candidates.find((candidate) => candidate.family === 'heat.protect');

    expect(heat?.template_id).toBe('heat.protect.flower_drop');
    expect(heat?.template_id).not.toBe('heat.protect.bolt');
    // Minnesota's 85 F, which is the bottom of the band the three sources span.
    expect(heat?.slot_values['onset_temperature']).toBe(29.4);
  });

  it('says nothing at a stage the record does not put at risk', async () => {
    // A tomato seedling has no flowers to drop. Warning it would be the noise
    // that gets an interrupt channel muted.
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'cherry-tomato',
          status: 'active',
          current_stage_key: 'seedling',
        }),
      ],
      { forecast: hotWeek([36, 37], [24, 24]) },
    );
    const { candidates, held } = generateCandidates(context);

    expect(candidates.some((candidate) => candidate.family === 'heat.protect')).toBe(false);
    expect(held.some((item) => item.family === 'heat.protect')).toBe(false);
  });

  it('says nothing when the days are hot and the nights let the plant recover', async () => {
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'cherry-tomato',
          status: 'active',
          current_stage_key: 'flowering',
        }),
      ],
      { forecast: hotWeek([32, 33], [12, 12]) },
    );
    const { candidates } = generateCandidates(context);

    expect(candidates.some((candidate) => candidate.family === 'heat.protect')).toBe(false);
  });

  it('drops to the digest for a run that is still days away', async () => {
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'radish',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
      ],
      { forecast: hotWeek([15, 15, 28, 30]) },
    );
    const { candidates } = generateCandidates(context);
    const heat = candidates.find((candidate) => candidate.family === 'heat.protect');

    expect(heat?.urgency).toBe(4);
  });

  it('holds a run beyond the lookahead rather than acting on it early', async () => {
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'radish',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
      ],
      { forecast: hotWeek([15, 15, 15, 15, 28, 30]) },
    );
    const { candidates, held } = generateCandidates(context);

    expect(candidates.some((candidate) => candidate.family === 'heat.protect')).toBe(false);
    expect(held.find((item) => item.family === 'heat.protect')?.reason).toContain(
      'beyond the 3 day lookahead',
    );
  });

  it('raises one card for a bed, however many sowings of the crop stand in it', async () => {
    // Three sowings of one radish crop under one sheet of shade cloth, which is
    // one act. It was three cards until 21 August 2026.
    const sowings = ['april', 'may', 'june'].map((label) =>
      planting({
        id: `radish-${label}`,
        crop_slug: 'radish',
        status: 'active',
        current_stage_key: 'vegetative',
      }),
    );
    const context = await contextAt('2027-04-15', sowings, { forecast: hotWeek([28, 30]) });
    const { candidates } = generateCandidates(context);
    const heat = candidates.filter((candidate) => candidate.family === 'heat.protect');

    expect(heat).toHaveLength(1);
    expect(heat[0]?.planting_id).toBe('radish-april');
  });

  it('raises one card per crop, because each states its own onset and its own harm', async () => {
    // A bed holding radish and courgette is two cards and not one: radish bolts
    // at 26.7 C and a courgette sets no fruit at 32.2 C, and no curated record
    // stands behind a single sentence covering both.
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'radish',
          crop_slug: 'radish',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
        planting({
          id: 'courgette',
          crop_slug: 'courgette',
          status: 'active',
          current_stage_key: 'flowering',
        }),
      ],
      { forecast: hotWeek([34, 35], [22, 22]) },
    );
    const { candidates } = generateCandidates(context);
    const heat = candidates.filter((candidate) => candidate.family === 'heat.protect');

    expect(heat.map((candidate) => candidate.template_id).sort()).toEqual([
      'heat.protect.bolt',
      'heat.protect.poor_fruit_set',
    ]);
  });

  it('gives the card a window that runs to the end of the spell', async () => {
    // Two hot days, one mild one, then two more hot: the cloth stays up for the
    // whole of it rather than one card being raised each hot morning.
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'radish',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
      ],
      { forecast: hotWeek([28, 30, 15, 29, 28]) },
    );
    const { candidates } = generateCandidates(context);
    const heat = candidates.find((candidate) => candidate.family === 'heat.protect');

    // 2027-04-19 is the last hot day, and the window holds the whole of it.
    expect(heat?.window_end.toISOString()).toBe('2027-04-20T00:00:00.000Z');
  });

  it('says nothing while the shade the gardener put up is still standing', async () => {
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'radish',
          status: 'active',
          current_stage_key: 'vegetative',
          shade_up_until: '2027-04-16',
        }),
      ],
      { forecast: hotWeek([28, 30]) },
    );
    const { candidates, held } = generateCandidates(context);

    expect(candidates.some((candidate) => candidate.family === 'heat.protect')).toBe(false);
    expect(held.find((item) => item.family === 'heat.protect')?.reason).toContain(
      'already up until 2027-04-16',
    );
  });

  it('asks again once the shade the gardener put up has come down', async () => {
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'radish',
          status: 'active',
          current_stage_key: 'vegetative',
          shade_up_until: '2027-04-14',
        }),
      ],
      { forecast: hotWeek([28, 30]) },
    );
    const { candidates } = generateCandidates(context);

    expect(candidates.some((candidate) => candidate.family === 'heat.protect')).toBe(true);
  });

  it('says nothing to a batch sown under a cloth that is already up', async () => {
    // The day is read across the crop's whole group in the container, so nothing
    // has to reach forward and write to a planting that did not exist yet.
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'shaded',
          crop_slug: 'radish',
          status: 'active',
          current_stage_key: 'vegetative',
          shade_up_until: '2027-04-16',
        }),
        planting({
          id: 'sown-under-it',
          crop_slug: 'radish',
          status: 'active',
          current_stage_key: 'seedling',
        }),
      ],
      { forecast: hotWeek([28, 30]) },
    );
    const { candidates } = generateCandidates(context);

    expect(candidates.some((candidate) => candidate.family === 'heat.protect')).toBe(false);
  });

  it('says nothing under cover, because the outdoor maximum is not the interior one', async () => {
    const outdoor = await contextAt('2027-04-15', []);
    const greenhouseSpace = {
      ...outdoor.space,
      exposure: 'greenhouse' as const,
      plantings: [
        planting({
          id: 'p1',
          crop_slug: 'radish',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
      ],
    };
    const context = await contextAt('2027-04-15', [], {
      space: greenhouseSpace,
      forecast: hotWeek([32, 33]),
    });
    const { candidates } = generateCandidates(context);

    expect(candidates.some((candidate) => candidate.family === 'heat.protect')).toBe(false);
  });
});

describe('every candidate', () => {
  it('carries a window its own family permits', async () => {
    const context = await contextAt('2027-04-15', [
      planting({ id: 'p1', crop_slug: 'radish' }),
      planting({ id: 'p2', crop_slug: 'radish', status: 'active', current_stage_key: 'seedling' }),
      planting({ id: 'p3', crop_slug: 'radish', status: 'active', current_stage_key: 'harvest' }),
    ]);
    const { candidates } = generateCandidates(context);

    expect(candidates.length).toBeGreaterThan(0);
    for (const candidate of candidates) {
      const bounds = WINDOW_BOUNDS_BY_FAMILY[candidate.family];
      const hours =
        (candidate.window_end.getTime() - candidate.window_start.getTime()) / MILLISECONDS_PER_HOUR;
      expect(hours).toBeGreaterThanOrEqual(bounds.minHours);
      expect(hours).toBeLessThanOrEqual(bounds.maxHours);
    }
  });

  it('is reproducible: the same context produces the same candidates', async () => {
    const build = async () =>
      generateCandidates(
        await contextAt('2027-04-15', [
          planting({ id: 'p1', crop_slug: 'radish' }),
          planting({
            id: 'p2',
            crop_slug: 'radish',
            status: 'active',
            current_stage_key: 'seedling',
          }),
        ]),
      );
    const first = await build();
    const second = await build();

    expect(JSON.stringify(second.candidates)).toBe(JSON.stringify(first.candidates));
    expect(JSON.stringify(second.held)).toBe(JSON.stringify(first.held));
  });

  it('reads no clock of its own', async () => {
    // Two runs a day apart must differ, which proves the date came from the
    // context and not from the wall clock.
    const one = generateCandidates(
      await contextAt('2027-04-15', [planting({ id: 'p1', crop_slug: 'radish' })]),
    );
    const two = generateCandidates(
      await contextAt('2027-04-16', [planting({ id: 'p1', crop_slug: 'radish' })], {
        forecast: forecastFrom(APRIL_DATES.slice(1).concat('2027-04-22')),
      }),
    );
    const first = one.candidates[0];
    const second = two.candidates[0];

    expect(first).toBeDefined();
    expect(second).toBeDefined();
    expect(formatIsoDate(second?.window_start ?? parseIsoDate('1970-01-01'))).toBe('2027-04-16');
    expect(second?.id).not.toBe(first?.id);
  });
});

describe('the greenhouse rule', () => {
  it('says nothing at all when the record carries no target for the stage', async () => {
    const greenhouseSpace = {
      ...(await contextAt('2027-04-15', [])).space,
      exposure: 'greenhouse' as const,
      greenhouse: {
        structure: 'freestanding_polycarbonate' as const,
        heating: 'none' as const,
        heater_set_point_c: undefined,
        ventilation: 'manual_vents_only' as const,
        shading: 'none' as const,
        thermometer: 'min_max_thermometer' as const,
        glazing_layers: 1,
        floor_area_m2: 6,
      },
      plantings: [
        planting({
          id: 'p1',
          crop_slug: 'basil',
          status: 'active',
          current_stage_key: 'germinated',
        }),
      ],
    };
    const context = await contextAt('2027-04-15', [], { space: greenhouseSpace });
    const { candidates, held } = generateCandidates(context);

    expect(candidates.some((candidate) => candidate.family === 'greenhouse.condition')).toBe(false);
    expect(held.find((item) => item.family === 'greenhouse.condition')?.reason).toContain(
      'no curated greenhouse target',
    );
  });
});

describe('the forecast day helper', () => {
  it('defaults to a day with no frost, so a test that wants one has to say so', () => {
    expect(day('2027-04-15').frost_band).toBe('none');
  });
});
