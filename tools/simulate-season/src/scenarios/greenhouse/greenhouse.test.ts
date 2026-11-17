import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  addDays,
  type CalendarDay,
  type ClimateCell,
  calendarDay,
  differenceInDays,
  forecastSchema,
  type GardenSpace,
  formatIsoDate,
  fromDayOfYear,
  type GreenhouseProfile,
  lastUsableDate,
  parseIsoDate,
  readForecast,
  type TaskCandidate,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import {
  endOfTheGrowingSeason,
  IN_HAND_LEAD_DAYS,
  indoorSowWindow,
  nextSowWindow,
  plantingIdsWateredBy,
  replaySeason,
  type SeededDay,
} from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason } from '../../simulate.js';

const FIRST_DAY = calendarDay('2027-03-01');

const [bed] = await loadSpaceFiles(['fixtures/minneapolis-nine-crop-bed.yaml']);
const [glass] = await loadSpaceFiles(['fixtures/minneapolis-nine-crop-greenhouse.yaml']);
const [growing] = await loadSpaceFiles(['fixtures/minneapolis-greenhouse.yaml']);
assert.ok(bed);
assert.ok(glass);
assert.ok(growing);
const recording = forecastSchema.parse(
  JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, '44.98_-93.26_2027-03-01.json'), 'utf8')),
);
const crops = indexCropsBySlug(await loadValidatedCrops());
const { cell: climate } = await loadGuardedCell(bed, FIRST_DAY);
const lettuce = crops.get('lettuce');
assert.ok(lettuce);
const lettuceWeeks = lettuce.sowing.sow_outdoor_weeks_relative_to_last_frost;
assert.ok(lettuceWeeks);

function fitted(change: Partial<GreenhouseProfile>, space: GardenSpace = glass): GardenSpace {
  assert.ok(space.greenhouse);
  return { ...space, greenhouse: { ...space.greenhouse, ...change } };
}

function lettuceSownIn(space: GardenSpace): GardenSpace {
  const [first] = space.plantings;
  assert.ok(first);
  return {
    ...space,
    plantings: [{ ...first, crop_slug: 'lettuce', raised_under_cover: false, status: 'planned' }],
  };
}

function lettuceOpensIn(space: GardenSpace): Date {
  assert.ok(lettuce && lettuceWeeks);
  const window = nextSowWindow(
    { crop: lettuce, climate, place: space, weeks: lettuceWeeks },
    parseIsoDate(FIRST_DAY),
  );
  assert.ok(window);
  return window.opens;
}

function released(space: GardenSpace): readonly (TaskCandidate & { readonly on: string })[] {
  const season = replaySeason({
    spaces: [space],
    crops,
    climate,
    forecast: readForecast(recording),
    from: FIRST_DAY,
  });
  return season.days.flatMap((day) =>
    day.released.map((candidate) => ({ ...candidate, on: day.date })),
  );
}

await test('an unheated greenhouse gets about two more weeks at each end of the season', () => {
  const unheated = fitted({ heating: 'none' });
  assert.equal(differenceInDays(lettuceOpensIn(unheated), lettuceOpensIn(bed)), 14);
  const outdoorEnd = endOfTheGrowingSeason({ climate, regime: 'outdoor' }, 2027);
  const glassEnd = endOfTheGrowingSeason({ climate, regime: 'unheated_greenhouse' }, 2027);
  assert.equal(differenceInDays(outdoorEnd, glassEnd), 14);
});

await test('a heated greenhouse can be sown on any day of the year', () => {
  const opens = lettuceOpensIn(fitted({ heating: 'frost_free_heater' }));
  assert.equal(opens.toISOString().slice(0, 10), '2027-01-01');
});

await test('sowing in a greenhouse never waits on the outdoor soil', () => {
  const soilHolds = (space: GardenSpace): number =>
    simulateSeason({
      spaces: [lettuceSownIn(space)],
      crops,
      climate,
      recording,
      units: unitPreferencesFrom(bed),
      timeBudget: null,
      behaviour: 'diligent',
      seed: 'trellis',
      from: FIRST_DAY,
      to: calendarDay('2027-05-01'),
    }).held.filter(
      (candidate) => candidate.family === 'sow.direct' && candidate.reason.includes('soil'),
    ).length;
  assert.ok(soilHolds(bed) > 0);
  assert.equal(soilHolds(fitted({ heating: 'none' })), 0);
});

await test('a hot spell asks for the greenhouse vents once', () => {
  const vents = released(growing).filter((candidate) => candidate.family === 'greenhouse.vent');
  assert.ok(vents.length > 0);
  const days = new Set(vents.map((vent) => vent.on));
  for (const vent of vents) {
    const dayBefore = formatIsoDate(addDays(parseIsoDate(vent.on), -1));
    assert.ok(
      !days.has(dayBefore),
      `the vent card was asked on ${dayBefore} and again on ${vent.on}`,
    );
  }
});

await test('a greenhouse with no thermometer is quoted no temperature to hold', () => {
  const families = (space: GardenSpace, family: string): readonly TaskCandidate[] =>
    released(space).filter((candidate) => candidate.family === family);
  const unread = fitted({ thermometer: 'none' }, growing);
  assert.ok(families(growing, 'greenhouse.condition').length > 0);
  assert.equal(families(unread, 'greenhouse.condition').length, 0);
  const vents = families(unread, 'greenhouse.vent');
  assert.ok(vents.length > 0);
  for (const vent of vents) assert.ok(vent.template_id.endsWith('_unread'));
});

await test('no greenhouse asks the gardener to read a thermometer', () => {
  const ever = [growing, fitted({ heating: 'frost_free_heater' }, growing)].flatMap((space) =>
    released(space).filter((candidate) => candidate.template_id.startsWith('greenhouse.read')),
  );
  assert.deepEqual(ever, []);
});

await test('an unheated greenhouse is told when to vent and given no night target', () => {
  const cards = released(growing).filter(
    (candidate) => candidate.family === 'greenhouse.condition',
  );
  assert.ok(cards.length > 0);
  for (const card of cards) {
    assert.equal(card.template_id, 'greenhouse.condition.vent_above');
    assert.deepEqual(Object.keys(card.slot_values), ['day_temp_max']);
  }
});

await test('a heated greenhouse keeps its day and night targets', () => {
  const cards = released(fitted({ heating: 'frost_free_heater' }, growing)).filter(
    (candidate) => candidate.family === 'greenhouse.condition',
  );
  assert.ok(cards.length > 0);
  for (const card of cards) assert.equal(card.template_id, 'greenhouse.condition.hold_band');
});

function lowestNightAhead(on: string): number {
  const last = formatIsoDate(addDays(parseIsoDate(on), 6));
  return Math.min(
    ...recording.days
      .filter((day) => day.date >= on && day.date <= last)
      .map((day) => day.temperature_min_c),
  );
}

await test('a tender plant goes into an unheated greenhouse only when the nights allow', () => {
  const plantOuts = released(growing).filter((candidate) => candidate.family === 'transplant');
  assert.ok(plantOuts.length > 0);
  for (const card of plantOuts) assert.ok(lowestNightAhead(card.on) >= 10, card.on);
  const [first] = plantOuts;
  assert.ok(first);
  assert.ok(lowestNightAhead('2027-04-20') < 10);
  assert.ok(first.on > '2027-04-20');
});

await test('a tender plant held by cold nights in a cell with no warm nights day is noted and potted on', () => {
  const season = replaySeason({
    spaces: [growing],
    crops,
    climate: { ...climate, warm_nights_day_of_year: null },
    forecast: readForecast(recording),
    from: FIRST_DAY,
  });
  const noted = season.days.filter((day) =>
    day.held.some((note) => note.reason.kind === 'plant_out_waits_for_warm_nights'),
  );
  assert.ok(noted.length > 0);
  assert.ok(noted.some((day) => day.released.some((candidate) => candidate.family === 'pot_on')));
});

await test('a plant with an open plant-out card is not also told to wait for warmer nights', () => {
  const season = replaySeason({
    spaces: [growing],
    crops,
    climate,
    forecast: readForecast(recording),
    from: FIRST_DAY,
  });
  const plantOuts = season.days.flatMap((day) =>
    day.released
      .filter((candidate) => candidate.family === 'transplant')
      .map((candidate) => ({ candidate, on: day.date })),
  );
  assert.ok(plantOuts.length > 0);
  for (const day of season.days) {
    for (const note of day.held) {
      if (note.reason.kind !== 'plant_out_waits_for_warm_nights') continue;
      const open = plantOuts.find(
        ({ candidate, on }) =>
          candidate.planting_id === note.planting_id &&
          on <= day.date &&
          lastUsableDate(candidate) >= day.date,
      );
      assert.equal(open, undefined, `${day.date} notes the wait beside an open plant-out card`);
    }
  }
});

await test('a plant is never told to pot on and plant out on the same day', () => {
  const season = replaySeason({
    spaces: [growing],
    crops,
    climate,
    forecast: readForecast(recording),
    from: FIRST_DAY,
  });
  const cards = season.days.flatMap((day) =>
    day.released.map((candidate) => ({ candidate, on: day.date })),
  );
  const ofFamily = (family: string) => cards.filter(({ candidate }) => candidate.family === family);
  const plantOuts = ofFamily('transplant');
  assert.ok(plantOuts.length > 0);
  for (const pot of ofFamily('pot_on')) {
    const clash = plantOuts.find(
      (plantOut) =>
        plantOut.candidate.planting_id === pot.candidate.planting_id &&
        plantOut.on <= lastUsableDate(pot.candidate) &&
        pot.on <= lastUsableDate(plantOut.candidate),
    );
    assert.equal(
      clash,
      undefined,
      `the pot-on card from ${pot.on} is open beside a plant-out card`,
    );
  }
});

await test('a greenhouse sowing card states no soil temperature', () => {
  const sowings = released(lettuceSownIn(fitted({ heating: 'none' }))).filter(
    (candidate) => candidate.family === 'sow.direct',
  );
  assert.ok(sowings.length > 0);
  for (const sowing of sowings)
    assert.equal(sowing.template_id, 'sow.direct.in_the_greenhouse_unread');
});

await test('a vent card quotes the hottest outdoor high of its spell', () => {
  const vents = released(growing).filter((candidate) => candidate.family === 'greenhouse.vent');
  assert.ok(vents.length > 0);
  for (const vent of vents) {
    const highs = recording.days
      .filter((day) => day.date >= vent.on && day.date < formatIsoDate(vent.window_end))
      .map((day) => day.temperature_max_c);
    assert.equal(vent.slot_values['outdoor_max'], Math.max(...highs));
    assert.equal(vent.template_id.startsWith('greenhouse.vent.hot_spell'), highs.length > 1);
  }
});

function seasonFrom(
  space: GardenSpace,
  weather: typeof recording,
  from: CalendarDay,
  carried: readonly SeededDay[],
) {
  return replaySeason({
    spaces: [space],
    crops,
    climate,
    forecast: readForecast(weather),
    from,
    carried,
  });
}

function aSpellCardRaised() {
  const first = seasonFrom(growing, recording, FIRST_DAY, []);
  const card = first.days
    .flatMap((day) => day.released.map((candidate) => ({ ...candidate, on: day.date })))
    .find(
      (candidate) =>
        candidate.family === 'greenhouse.vent' &&
        differenceInDays(parseIsoDate(candidate.on), candidate.window_end) >= 3,
    );
  assert.ok(card);
  const middle = formatIsoDate(addDays(parseIsoDate(card.on), 1));
  const carried = first.days.filter((day) => day.date < middle);
  return { card, middle, carried };
}

function ventsAskedWithin(
  season: ReturnType<typeof seasonFrom>,
  card: TaskCandidate,
): readonly TaskCandidate[] {
  return season.days
    .filter((day) => day.date < formatIsoDate(card.window_end))
    .flatMap((day) => day.released)
    .filter((candidate) => candidate.family === 'greenhouse.vent');
}

await test('a vent card stays up when the forecast later goes quiet mid-spell', () => {
  const { card, middle, carried } = aSpellCardRaised();
  for (const sunshine of [null, 0]) {
    const quiet = forecastSchema.parse({
      ...recording,
      days: recording.days.map((day) =>
        day.date === middle ? { ...day, sunshine_fraction: sunshine } : day,
      ),
    });
    const after = seasonFrom(growing, quiet, calendarDay(middle), carried);
    assert.ok(!after.withdrawn.includes(card.id), `withdrawn with sunshine ${String(sunshine)}`);
    assert.deepEqual(
      ventsAskedWithin(after, card),
      [],
      `asked again with sunshine ${String(sunshine)}`,
    );
  }
});

await test('a vent card stays with its plant when another is planted mid-spell', () => {
  const { card, middle, carried } = aSpellCardRaised();
  const [first] = growing.plantings;
  assert.ok(first);
  const joined: GardenSpace = {
    ...growing,
    plantings: [{ ...first, id: 'planting-greenhouse-tomato-second' }, ...growing.plantings],
  };
  const after = seasonFrom(joined, recording, calendarDay(middle), carried);
  assert.ok(!after.withdrawn.includes(card.id));
  assert.deepEqual(ventsAskedWithin(after, card), []);
});

await test('a frost cover card names every plant in the greenhouse container', () => {
  const grownOn: GardenSpace = {
    ...growing,
    plantings: growing.plantings.map((planting) => ({
      ...planting,
      current_stage_key: 'vegetative',
      raised_under_cover: false,
    })),
  };
  const covers = released(grownOn).filter(
    (candidate) =>
      candidate.template_id === 'frost.protect.cover_greenhouse' && candidate.on < '2027-06-01',
  );
  assert.ok(covers.length > 0);
  for (const card of covers)
    assert.equal(card.slot_values['plant_name'], 'cherry tomato and basil');
});

await test('plants sharing a greenhouse container are watered together on every card', () => {
  const result = simulateSeason({
    spaces: [growing],
    crops,
    climate,
    recording,
    units: unitPreferencesFrom(bed),
    timeBudget: 'hour_plus',
    behaviour: 'diligent',
    seed: 'trellis',
    from: calendarDay('2027-05-01'),
    to: calendarDay('2027-06-15'),
  });
  const waterings = result.resolutions.filter((entry) => entry.family === 'water.greenhouse');
  assert.ok(waterings.length > 0);
  for (const { task, releasedOn } of waterings) {
    assert.deepEqual(
      [...plantingIdsWateredBy(task)].sort(),
      growing.plantings.map((planting) => planting.id).sort(),
      releasedOn,
    );
  }
});

await test('a tender plant for an unheated greenhouse is bought no earlier than the warm nights allow', () => {
  const [first] = growing.plantings;
  assert.ok(first);
  const bought: GardenSpace = {
    ...growing,
    plantings: [
      {
        ...first,
        source: 'seedling',
        status: 'planned',
        current_stage_key: 'sown',
        stage_entered_on: FIRST_DAY,
        started_on: undefined,
        last_watered_on: undefined,
      },
    ],
  };
  const buys = released(bought).filter((candidate) =>
    candidate.template_id.startsWith('acquire.plant'),
  );
  const plantOut = released(growing).find((candidate) => candidate.family === 'transplant');
  assert.ok(buys.length > 0 && plantOut);
  for (const buy of buys) {
    assert.ok(lowestNightAhead(buy.on) >= 10, buy.on);
    assert.ok(
      differenceInDays(parseIsoDate(buy.on), parseIsoDate(plantOut.on)) <= IN_HAND_LEAD_DAYS,
      `bought on ${buy.on}, planted out on ${plantOut.on}`,
    );
  }
});

await test('a harvest stage with no typical length gets a 14 day greenhouse card', () => {
  const [planting] = growing.plantings;
  assert.ok(planting);
  const harvesting: GardenSpace = {
    ...growing,
    plantings: [
      { ...planting, current_stage_key: 'harvest', stage_entered_on: calendarDay('2027-05-01') },
    ],
  };
  const cards = released(harvesting).filter(
    (candidate) => candidate.family === 'greenhouse.condition',
  );
  assert.ok(cards.length > 0);
  for (const card of cards) {
    assert.equal(differenceInDays(card.window_start, card.window_end), 14);
  }
});

await test('a greenhouse card ticked done is not asked again until its window ends', () => {
  const season = simulateSeason({
    spaces: [growing],
    crops,
    climate,
    recording,
    units: unitPreferencesFrom(growing),
    timeBudget: null,
    behaviour: 'diligent',
    seed: 'trellis',
    from: FIRST_DAY,
    to: calendarDay('2027-09-30'),
  });
  const cards = season.resolutions.filter((entry) => entry.family === 'greenhouse.condition');
  const done = cards.filter((entry) => entry.outcome === 'completed');
  assert.ok(done.length > 0);
  for (const earlier of done) {
    const sameJob = JSON.stringify(earlier.task.slot_values);
    const repeated = cards.filter(
      (later) =>
        later.task.id !== earlier.task.id &&
        later.task.planting_id === earlier.task.planting_id &&
        later.task.template_id === earlier.task.template_id &&
        JSON.stringify(later.task.slot_values) === sameJob &&
        later.releasedOn > earlier.releasedOn &&
        later.releasedOn <= lastUsableDate(earlier.task),
    );
    assert.deepEqual(repeated, []);
  }
});

const WARM_NIGHTS_DAY = 160;

await test('a tender crop in an unheated greenhouse is sown for the day its nights are warm', () => {
  const cherryTomato = crops.get('cherry-tomato');
  assert.ok(cherryTomato);
  const warmNights = fromDayOfYear(2027, WARM_NIGHTS_DAY);
  const windowIn = (
    space: GardenSpace,
    cell: ClimateCell = { ...climate, warm_nights_day_of_year: WARM_NIGHTS_DAY },
  ) => indoorSowWindow({ crop: cherryTomato, climate: cell, place: space }, 2027);
  const unheated = windowIn(fitted({ heating: 'none' }));
  assert.equal(unheated?.plantOut?.getTime(), warmNights.getTime());
  const withoutTheDay = windowIn(fitted({ heating: 'none' }), {
    ...climate,
    warm_nights_day_of_year: null,
  });
  assert.ok(withoutTheDay?.plantOut && withoutTheDay.plantOut.getTime() < warmNights.getTime());
  const heated = windowIn(fitted({ heating: 'frost_free_heater' }));
  assert.equal(heated?.plantOut, null);
  assert.equal(windowIn(bed)?.plantOut?.getTime() === warmNights.getTime(), false);
});
