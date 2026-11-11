import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import { calendarDay, forecastSchema, positiveInt } from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { simulateSeason } from '../../simulate.js';

const BOUGHT_INSTEAD = 'acquire.plant.sowing_closed';

const THE_BUY_LIST_OPENS = '2027-04-18';

const BOUGHT_INSTEAD_WHILE_THE_RUN_STANDS = 'acquire.plant.sowing_closed.run_open';

type Spaces = Awaited<ReturnType<typeof loadSpaceFiles>>;

async function weekFrom(
  first: string,
  last: string,
  arrange: (spaces: Spaces) => Spaces = (spaces) => spaces,
  recordingFile = '44.98_-93.26_2027-03-01.json',
): Promise<ReturnType<typeof simulateSeason>> {
  const spaces = arrange(await loadSpaceFiles(['fixtures/minneapolis-cherry-tomato-alone.yaml']));
  const [account] = spaces;
  assert.ok(account);
  const recording = forecastSchema.parse(
    JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, recordingFile), 'utf8')),
  );
  const { cell: climate } = await loadGuardedCell(account, calendarDay(first));
  return simulateSeason({
    spaces,
    crops: indexCropsBySlug(await loadValidatedCrops()),
    climate,
    recording,
    units: unitPreferencesFrom(account),
    timeBudget: 'hour_plus',
    behaviour: 'diligent',
    seed: 'trellis',
    from: calendarDay(first),
    to: calendarDay(last),
  });
}

function templatesOf(result: ReturnType<typeof simulateSeason>): readonly string[] {
  return result.resolutions.map((entry) => entry.task.template_id);
}

function nextSowingsOf(result: ReturnType<typeof simulateSeason>): readonly string[] {
  return result.held.flatMap((entry) =>
    entry.note?.kind === 'sowing_opens' ? [entry.note.opens_on] : [],
  );
}

function shutNotesOf(result: ReturnType<typeof simulateSeason>): readonly (readonly string[])[] {
  return result.held.flatMap((entry) =>
    entry.note?.kind === 'sowing_shut'
      ? [[entry.note.shut_on, entry.note.next_chance_on ?? '']]
      : [],
  );
}

await test('a seed window that has closed falls back to bought plants and names no next chance', async () => {
  const result = await weekFrom(THE_BUY_LIST_OPENS, THE_BUY_LIST_OPENS);
  assert.ok(templatesOf(result).includes(BOUGHT_INSTEAD));
  assert.deepEqual(shutNotesOf(result), []);
});

await test('bought plants after the hardening run opens start the run the day they arrive', async () => {
  const result = await weekFrom('2027-05-20', '2027-05-22');
  assert.ok(templatesOf(result).some((id) => id.startsWith(BOUGHT_INSTEAD_WHILE_THE_RUN_STANDS)));
  assert.ok(!templatesOf(result).includes(BOUGHT_INSTEAD));
});

await test('once bought plants are too late too, the next chance to sow is named', async () => {
  const result = await weekFrom('2027-10-10', '2027-10-12');
  assert.ok(!templatesOf(result).some((id) => id.startsWith(BOUGHT_INSTEAD)));
  const next = nextSowingsOf(result);
  assert.ok(next.length > 0);
  assert.deepEqual(
    next,
    next.map(() => '2028-03-09'),
  );
});

for (const day of ['2027-05-23', '2027-06-01', '2027-06-20']) {
  await test(`a gardener back on ${day} is still offered bought plants while they can crop`, async () => {
    const result = await weekFrom(day, day);
    assert.ok(templatesOf(result).some((id) => id.startsWith(BOUGHT_INSTEAD_WHILE_THE_RUN_STANDS)));
    assert.deepEqual(shutNotesOf(result), []);
  });
}

await test('a seed window that is still open buys no plants', async () => {
  const result = await weekFrom('2027-03-10', '2027-03-12');
  assert.ok(!templatesOf(result).some((id) => id.startsWith(BOUGHT_INSTEAD)));
});

function withASecondTomato([space, ...rest]: Spaces): Spaces {
  const [tomato] = space.plantings;
  assert.ok(tomato);
  return [
    { ...space, plantings: [...space.plantings, { ...tomato, id: `${tomato.id}-second` }] },
    ...rest,
  ];
}

await test('two seed tomatoes whose window has closed are bought on one card', async () => {
  const result = await weekFrom(THE_BUY_LIST_OPENS, THE_BUY_LIST_OPENS, withASecondTomato);
  const bought = result.resolutions.filter((entry) =>
    entry.task.template_id.startsWith(BOUGHT_INSTEAD),
  );
  assert.equal(bought.length, 1);
  assert.equal(bought[0]?.task.slot_values['plant_count'], 6);
});

function courgettesUnderCoverAndInPlace([space, ...rest]: Spaces): Spaces {
  const [tomato] = space.plantings;
  assert.ok(tomato);
  const courgette = { ...tomato, crop_slug: 'courgette', cultivar: 'Black Beauty' };
  return [
    {
      ...space,
      plantings: [
        {
          ...courgette,
          id: 'courgette-under-cover',
          quantity: positiveInt(2),
          raised_under_cover: true,
        },
        {
          ...courgette,
          id: 'courgette-in-place',
          quantity: positiveInt(3),
          raised_under_cover: false,
        },
      ],
    },
    ...rest,
  ];
}

await test('bought plants stand in only for the courgette whose window has closed', async () => {
  const result = await weekFrom('2027-05-25', '2027-05-27', courgettesUnderCoverAndInPlace);
  const bought = result.resolutions.filter((entry) =>
    entry.task.template_id.startsWith(BOUGHT_INSTEAD),
  );
  assert.equal(bought.length, 1);
  assert.equal(bought[0]?.task.slot_values['plant_count'], 2);
  const inPlace = result.spaces
    .flatMap((space) => space.plantings)
    .find((planting) => planting.id === 'courgette-in-place');
  assert.equal(inPlace?.source, 'seed');
  assert.equal(inPlace.raised_under_cover, false);
});

function tomatoesInTwoPots([space, ...rest]: Spaces): Spaces {
  const [tomato] = space.plantings;
  const [bed] = space.containers;
  assert.ok(tomato && bed);
  const pots = [
    { ...bed, id: 'pot-one', kind: 'container' as const, label: 'the first pot', volume_l: 40 },
    { ...bed, id: 'pot-two', kind: 'container' as const, label: 'the second pot', volume_l: 40 },
  ];
  return [
    {
      ...space,
      containers: pots,
      plantings: pots.map((pot) => ({
        ...tomato,
        id: `tomato-in-${pot.id}`,
        container_id: pot.id,
      })),
    },
    ...rest,
  ];
}

function tomatoesAddedOnDifferentDays([space, ...rest]: Spaces): Spaces {
  const [tomato] = space.plantings;
  assert.ok(tomato);
  return [
    {
      ...space,
      plantings: [
        { ...tomato, id: 'tomato-first-day', stage_entered_on: calendarDay('2027-03-01') },
        { ...tomato, id: 'tomato-later-day', stage_entered_on: calendarDay('2027-03-04') },
      ],
    },
    ...rest,
  ];
}

for (const [shape, arrange] of [
  ['in two pots', tomatoesInTwoPots],
  ['added on different days', tomatoesAddedOnDifferentDays],
] as const) {
  await test(`two seed tomatoes ${shape} whose window has closed are bought on one card that covers both`, async () => {
    const result = await weekFrom(THE_BUY_LIST_OPENS, THE_BUY_LIST_OPENS, arrange);
    const bought = result.resolutions.filter((entry) =>
      entry.task.template_id.startsWith(BOUGHT_INSTEAD),
    );
    assert.equal(bought.length, 1);
    assert.equal(bought[0]?.task.slot_values['plant_count'], 6);
    const tomatoes = result.spaces.flatMap((space) => space.plantings);
    assert.equal(tomatoes.length, 2);
    assert.ok(tomatoes.every((planting) => planting.source === 'seedling'));
  });
}

function aCourgetteUnderCover([space, ...rest]: Spaces): Spaces {
  const [tomato] = space.plantings;
  assert.ok(tomato);
  return [
    {
      ...space,
      plantings: [
        {
          ...tomato,
          crop_slug: 'courgette',
          cultivar: 'Black Beauty',
          raised_under_cover: true,
        },
      ],
    },
    ...rest,
  ];
}

await test('bought plants standing in for a courgette leave no card to find its seed', async () => {
  const result = await weekFrom('2027-06-25', '2027-06-25', aCourgetteUnderCover);
  assert.ok(templatesOf(result).some((id) => id.startsWith(BOUGHT_INSTEAD)));
  assert.ok(!templatesOf(result).some((id) => id.startsWith('acquire.seed')));
});

function anAubergineUnderCoverInFlagstaff([space, ...rest]: Spaces): Spaces {
  const [tomato] = space.plantings;
  assert.ok(tomato);
  return [
    {
      ...space,
      location: {
        ...space.location,
        label: 'Flagstaff, AZ',
        latitude: 35.14,
        longitude: -111.67,
        timezone: 'America/Phoenix',
        admin1: 'Arizona',
      },
      plantings: [{ ...tomato, crop_slug: 'aubergine', cultivar: undefined }],
    },
    ...rest,
  ];
}

await test('when bought plants could not crop either, the closed sowing names its next chance', async () => {
  const result = await weekFrom(
    '2027-05-13',
    '2027-05-13',
    anAubergineUnderCoverInFlagstaff,
    '35.14_-111.67_2027-03-01.json',
  );
  assert.ok(!templatesOf(result).some((id) => id.startsWith(BOUGHT_INSTEAD)));
  assert.deepEqual(shutNotesOf(result), [['2027-05-07', '2028-04-08']]);
});

function aCourgetteUnderCoverInFlagstaff(spaces: Spaces): Spaces {
  const [space, ...rest] = anAubergineUnderCoverInFlagstaff(spaces);
  return [
    {
      ...space,
      plantings: space.plantings.map((planting) => ({
        ...planting,
        crop_slug: 'courgette',
        cultivar: 'Black Beauty',
        raised_under_cover: true,
      })),
    },
    ...rest,
  ];
}

await test('a closed sowing that bought plants cannot rescue leaves no card to find its seed', async () => {
  const result = await weekFrom(
    '2027-07-06',
    '2027-07-12',
    aCourgetteUnderCoverInFlagstaff,
    '35.14_-111.67_2027-03-01.json',
  );
  assert.ok(!templatesOf(result).some((id) => id.startsWith(BOUGHT_INSTEAD)));
  assert.ok(!templatesOf(result).some((id) => id.startsWith('acquire.seed')));
  assert.ok(shutNotesOf(result).length > 0);
});
