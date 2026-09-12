import {
  withJobDone,
  withResting,
  withRestOffered,
  withShadeUp,
  withStillTending,
  withWatering,
  type GardenSpace,
  type StageKey,
} from '@trellis/domain';
import { plantingAfterHardeningDay } from '@trellis/task-engine';
import { describe, expect, it } from 'vitest';

import {
  answersIn,
  editsOwed,
  knownAfter,
  NOTHING_PUBLISHED,
  type PublishedAnswers,
} from './edits';
import { gardenSpaceOf } from './garden.test-helper';

/**
 * What the account has not heard yet, which is the whole of what this module
 * decides.
 *
 * Some of the answers are stored on the device the moment they are pressed and
 * the rest are derived from the answer log, so the question is never "what did
 * the gardener do" but "what has the account not been told". The cases below are
 * the ways that can happen: a value that moved, a value that appeared, a value
 * that could not be sent, a seed going into the ground, which is one of the
 * answers no flow ever writes a row with, where that seed went, which is the one
 * answer that appears on a row the account already holds, the stage a plant is
 * standing on, which is another answer a send alone can establish, and what the
 * gardener did on the day, which is two more of them.
 *
 * **The last two are where the shapes divide.** A finished one-time job is the
 * first answer and never moves; the day a plant was watered is the latest answer
 * and moves every time; and how far a hardening-off run has come is a count that
 * travels whole rather than a day at a time, so a send that never left is caught
 * up by the next one rather than leaving the account permanently a day behind.
 */

/** The day the gardener says they sowed, wherever a case puts a seed in. */
const SOWN_ON = '2027-04-20';

/**
 * One bed holding two groups of one plant each, neither of them in the ground.
 *
 * Chosen and not yet sown, which is what every planting is written as. It states
 * what it is for because the column is still on the row that `create_garden`
 * writes, and nothing here reads it: the question left the product on the
 * captain's playtest of 11 September 2026 and no answer is owed about it.
 */
function bedOf(id: string): GardenSpace {
  return gardenSpaceOf({
    id,
    name: `The ${id}`,
    purpose: 'food',
    containers: [{ id: `${id}-bed`, label: 'one raised bed' }],
    plantings: [
      { id: `${id}-radish`, container: `${id}-bed`, crop: 'radish', status: 'planned' },
      { id: `${id}-radish-2`, container: `${id}-bed`, crop: 'radish', status: 'planned' },
    ],
  });
}

/** The same bed with one answer moved. */
function moved(space: GardenSpace, patch: Partial<GardenSpace>): GardenSpace {
  return { ...space, ...patch };
}

/** The same bed with one group counted again. */
function counted(space: GardenSpace, plantingId: string, count: number): GardenSpace {
  return moved(space, {
    plantings: space.plantings.map((planting) =>
      planting.id === plantingId ? { ...planting, quantity: count } : planting,
    ),
  });
}

/** The same bed with one container called something else. */
function relabelled(space: GardenSpace, containerId: string, label: string): GardenSpace {
  return moved(space, {
    containers: space.containers.map((container) =>
      container.id === containerId ? { ...container, label } : container,
    ),
  });
}

/** The same bed with one plant saying where it was started. */
function raised(space: GardenSpace, plantingId: string, under: boolean): GardenSpace {
  return moved(space, {
    plantings: space.plantings.map((planting) =>
      planting.id === plantingId ? { ...planting, raised_under_cover: under } : planting,
    ),
  });
}

/**
 * The same bed with one seed in the ground, exactly as `season/sown.ts` leaves it.
 *
 * The status, the stage and both dates, because a planting that went in carries
 * all four and this module reads two of them.
 */
function sown(space: GardenSpace, plantingId: string, on: string): GardenSpace {
  return moved(space, {
    plantings: space.plantings.map((planting) =>
      planting.id === plantingId
        ? {
            ...planting,
            status: 'active',
            current_stage_key: 'sown',
            stage_entered_on: on,
            started_on: on,
          }
        : planting,
    ),
  });
}

/** The same bed with one plant standing further along, as a look leaves it. */
function grown(
  space: GardenSpace,
  plantingId: string,
  stageKey: StageKey,
  on: string,
): GardenSpace {
  return moved(space, {
    plantings: space.plantings.map((planting) =>
      planting.id === plantingId
        ? { ...planting, current_stage_key: stageKey, stage_entered_on: on }
        : planting,
    ),
  });
}

/** The same bed with one job settled on one plant, as `season/once.ts` leaves it. */
function settled(
  space: GardenSpace,
  plantingId: string,
  templateId: string,
  on: string,
): GardenSpace {
  return moved(space, {
    plantings: space.plantings.map((planting) =>
      planting.id === plantingId ? withJobDone(planting, templateId, on) : planting,
    ),
  });
}

/** The same bed with one plant watered, as `season/watered.ts` leaves it. */
function watered(space: GardenSpace, plantingId: string, on: string): GardenSpace {
  return moved(space, {
    plantings: space.plantings.map((planting) =>
      planting.id === plantingId ? withWatering(planting, on) : planting,
    ),
  });
}

/** The same bed with a cloth over one plant, as `season/shaded.ts` leaves it. */
function shaded(space: GardenSpace, plantingId: string, until: string): GardenSpace {
  return moved(space, {
    plantings: space.plantings.map((planting) =>
      planting.id === plantingId ? withShadeUp(planting, until) : planting,
    ),
  });
}

/** The same bed with one day of a run counted on, as `season/worked.ts` leaves it. */
function hardened(space: GardenSpace, plantingId: string, on: string): GardenSpace {
  return moved(space, {
    plantings: space.plantings.map((planting) =>
      planting.id === plantingId ? plantingAfterHardeningDay(planting, on) : planting,
    ),
  });
}

/**
 * What the account holds once it has been told everything this garden says.
 *
 * The two answers a row is written whole with are taken without being sent, and
 * every seed in the ground is marked as landed, because nothing else can put one
 * there. That is what a run whose sends all succeeded leaves behind.
 *
 * @param spaces - The garden.
 * @returns What the account is known to hold.
 */
function told(spaces: readonly GardenSpace[]): PublishedAnswers {
  return knownAfter(spaces, NOTHING_PUBLISHED, editsOwed(spaces, NOTHING_PUBLISHED));
}

const BED = bedOf('space-1');

/**
 * The same bed with its radish in the ground, which both answers below need.
 *
 * A watering card and a day of a hardening-off run are only ever offered for a
 * plant that is growing, and `plantingAfterHardeningDay` refuses to count a day
 * onto anything that is not `active`, so a bed of chosen-but-unsown plants would
 * be a garden neither answer can happen in.
 */
const IN_THE_GROUND = sown(BED, 'space-1-radish', SOWN_ON);

/** What the account holds once it has been told everything that bed says. */
function toldIn(): PublishedAnswers {
  return told([IN_THE_GROUND]);
}

describe('answersIn', () => {
  it('states what every space and every group says now', () => {
    expect(answersIn([BED])).toStrictEqual({
      names: { 'space-1': 'The space-1', 'space-1-bed': 'one raised bed' },
      // Nobody was asked whether the bed is already filled, so it says nothing
      // about it rather than claiming an answer; see `filledOwed`.
      filled: {},
      counts: { 'space-1-radish': 1, 'space-1-radish-2': 1 },
      // Where each plant is standing, which every flow that writes a planting
      // names, so it is stated from the garden like the count beside it.
      containers: { 'space-1-radish': 'space-1-bed', 'space-1-radish-2': 'space-1-bed' },
      covers: {},
      sun: { 'space-1': { hours: 6, shade: 'light' } },
      // The bed is in the open sky, so it has nothing fitted in it to say
      // anything about.
      thermometers: {},
      vents: {},
      containerSizes: {
        'space-1-bed': {
          depthCm: 30,
          depthBand: null,
          lengthCm: null,
          lengthBand: null,
          widthCm: null,
          widthBand: null,
          volumeL: 340,
        },
      },
      containerCounts: { 'space-1-bed': 1 },
    });
  });

  it('says nothing about a plant nobody has said where they started', () => {
    // Which is every plant of a crop that can be sown either way, until the
    // gardener presses Done on one of its two sowing jobs.
    expect(answersIn([raised(BED, 'space-1-radish', true)]).covers).toStrictEqual({
      'space-1-radish': true,
    });
  });
});

describe('editsOwed', () => {
  it('owes nothing about a garden it has never seen', () => {
    // A bed and a plant that have just appeared were written whole by the flow
    // that added them, so restating their answers would be a second write of
    // something the account already holds.
    expect(editsOwed([BED], NOTHING_PUBLISHED)).toStrictEqual([]);
  });

  it('owes nothing while every answer is the one the account holds', () => {
    expect(editsOwed([BED], told([BED]))).toStrictEqual([]);
  });

  it('names how many plants a group now holds, and the bed it stands in', () => {
    const changed = counted(BED, 'space-1-radish-2', 5);

    expect(editsOwed([changed], told([BED]))).toStrictEqual([
      { kind: 'count', spaceId: 'space-1', plantingId: 'space-1-radish-2', count: 5 },
    ]);
  });

  it('names both when both moved, in the order the garden is read in', () => {
    const changed = counted(moved(BED, { shade_level: 'heavy' }), 'space-1-radish', 3);

    expect(editsOwed([changed], told([BED]))).toStrictEqual([
      { kind: 'sun', spaceId: 'space-1', hours: BED.sun_hours_estimate, shade: 'heavy' },
      { kind: 'count', spaceId: 'space-1', plantingId: 'space-1-radish', count: 3 },
    ]);
  });
});

describe('what the gardener calls a bed', () => {
  it('is owed the moment they call it something else', () => {
    const changed = moved(BED, { name: 'Back beds' });

    expect(editsOwed([changed], told([BED]))).toStrictEqual([
      { kind: 'name', spaceId: 'space-1', name: 'Back beds' },
    ]);
  });

  it('leads every other answer about the same bed', () => {
    // The account has to be told what a bed is called before anything else on it
    // can be recognised again; see `space-identity.ts`.
    const changed = counted(
      moved(BED, { name: 'Back beds', shade_level: 'heavy' }),
      'space-1-radish',
      3,
    );

    expect(editsOwed([changed], told([BED])).map((edit) => edit.kind)).toStrictEqual([
      'name',
      'sun',
      'count',
    ]);
  });

  it('owes nothing about a bed the account has never been told about', () => {
    // Written whole by the flow that added it, so restating its name would be a
    // second write of something the account already holds.
    expect(editsOwed([moved(BED, { name: 'Back beds' })], NOTHING_PUBLISHED)).toStrictEqual([]);
  });

  it('is owed no longer once the send has landed', () => {
    const changed = moved(BED, { name: 'Back beds' });
    const owed = editsOwed([changed], told([BED]));

    expect(editsOwed([changed], knownAfter([changed], told([BED]), owed))).toStrictEqual([]);
  });

  it('is still owed where the send did not land', () => {
    const changed = moved(BED, { name: 'Back beds' });

    expect(editsOwed([changed], knownAfter([changed], told([BED]), []))).toStrictEqual([
      { kind: 'name', spaceId: 'space-1', name: 'Back beds' },
    ]);
  });
});

describe('what the gardener calls the thing the plants are in', () => {
  it('is owed the moment they call it something else, and names the bed it is in', () => {
    const changed = relabelled(BED, 'space-1-bed', 'Bed one');

    expect(editsOwed([changed], told([BED]))).toStrictEqual([
      { kind: 'label', spaceId: 'space-1', containerId: 'space-1-bed', label: 'Bed one' },
    ]);
  });

  it('follows the bed own name, which is the order they are drawn in', () => {
    const changed = relabelled(moved(BED, { name: 'Back beds' }), 'space-1-bed', 'Bed one');

    expect(editsOwed([changed], told([BED])).map((edit) => edit.kind)).toStrictEqual([
      'name',
      'label',
    ]);
  });

  it('owes nothing about a container the account has never been told about', () => {
    expect(editsOwed([relabelled(BED, 'space-1-bed', 'Bed one')], NOTHING_PUBLISHED)).toStrictEqual(
      [],
    );
  });

  it('is owed no longer once the send has landed', () => {
    const changed = relabelled(BED, 'space-1-bed', 'Bed one');
    const owed = editsOwed([changed], told([BED]));

    expect(editsOwed([changed], knownAfter([changed], told([BED]), owed))).toStrictEqual([]);
  });
});

describe('a seed the gardener put in the ground', () => {
  it('is owed the moment the answer puts it there', () => {
    const changed = sown(BED, 'space-1-radish', SOWN_ON);

    expect(editsOwed([changed], told([BED]))).toStrictEqual([
      { kind: 'sown', spaceId: 'space-1', plantingId: 'space-1-radish', on: SOWN_ON },
      // Where it stands travels beside it, because a plant in the ground is a
      // plant standing somewhere and the account holding it anywhere is only
      // ever something a send said. The call writes nothing here, because the
      // stage the seed enters is the one the row was written with.
      {
        kind: 'stage',
        spaceId: 'space-1',
        plantingId: 'space-1-radish',
        stageKey: 'sown',
        on: SOWN_ON,
      },
    ]);
  });

  it('is owed even by a garden no run has ever seen', () => {
    // The one answer that is never taken as read. A plant is written into the
    // account `planned` whichever flow wrote it, so a plant standing in the
    // ground on a handset is something only a send can have told the account.
    // This is the gardener who answered with no signal and then closed the app.
    const changed = sown(BED, 'space-1-radish', SOWN_ON);

    expect(editsOwed([changed], NOTHING_PUBLISHED)).toStrictEqual([
      { kind: 'sown', spaceId: 'space-1', plantingId: 'space-1-radish', on: SOWN_ON },
      {
        kind: 'stage',
        spaceId: 'space-1',
        plantingId: 'space-1-radish',
        stageKey: 'sown',
        on: SOWN_ON,
      },
    ]);
  });

  it('is named before the count on the same plant', () => {
    // Two answers about one plant reach the account in the order they happened
    // in: the seed went in, and then somebody counted the group again.
    const changed = counted(sown(BED, 'space-1-radish', SOWN_ON), 'space-1-radish', 3);

    expect(editsOwed([changed], told([BED]))).toStrictEqual([
      { kind: 'sown', spaceId: 'space-1', plantingId: 'space-1-radish', on: SOWN_ON },
      {
        kind: 'stage',
        spaceId: 'space-1',
        plantingId: 'space-1-radish',
        stageKey: 'sown',
        on: SOWN_ON,
      },
      { kind: 'count', spaceId: 'space-1', plantingId: 'space-1-radish', count: 3 },
    ]);
  });

  it('is owed no longer once the send has landed', () => {
    const changed = sown(BED, 'space-1-radish', SOWN_ON);
    const owed = editsOwed([changed], told([BED]));

    expect(editsOwed([changed], knownAfter([changed], told([BED]), owed))).toStrictEqual([]);
  });

  it('is still owed where the send did not land', () => {
    const changed = sown(BED, 'space-1-radish', SOWN_ON);
    const known = knownAfter([changed], told([BED]), []);

    expect(editsOwed([changed], known)).toStrictEqual([
      { kind: 'sown', spaceId: 'space-1', plantingId: 'space-1-radish', on: SOWN_ON },
      {
        kind: 'stage',
        spaceId: 'space-1',
        plantingId: 'space-1-radish',
        stageKey: 'sown',
        on: SOWN_ON,
      },
    ]);
  });

  it('says nothing about a plant that is growing and never said when it started', () => {
    // A garden read back out of the account before this existed, or one whose
    // plant the gardener bought rather than sowed. There is no day to send, so
    // there is nothing to say rather than a day to invent.
    const growing = moved(BED, {
      plantings: BED.plantings.map((planting) => ({ ...planting, status: 'active' as const })),
    });

    expect(editsOwed([growing], told([BED])).filter((edit) => edit.kind === 'sown')).toStrictEqual(
      [],
    );
  });
});

describe('where the gardener says the seed went', () => {
  it('is owed once the answer appears on a plant the account already holds', () => {
    // The one answer here that appears on a row rather than moving on one. The
    // plant was written with nothing, because nothing knew, and the account has
    // to be told the moment something does.
    const changed = raised(BED, 'space-1-radish', true);

    expect(editsOwed([changed], told([BED]))).toStrictEqual([
      { kind: 'cover', spaceId: 'space-1', plantingId: 'space-1-radish', raisedUnderCover: true },
    ]);
  });

  it('owes nothing about a plant the account has never been told about', () => {
    // Written whole by the flow that added it, carrying whatever the crop record
    // settled at the time, so restating it would be a second write.
    const changed = raised(BED, 'space-1-radish', false);

    expect(editsOwed([changed], NOTHING_PUBLISHED)).toStrictEqual([]);
  });

  it('owes nothing while the account already holds the same answer', () => {
    const answered = raised(BED, 'space-1-radish', true);

    expect(editsOwed([answered], told([answered]))).toStrictEqual([]);
  });

  it('is named beside the seed going in, because one answer establishes both', () => {
    const changed = raised(sown(BED, 'space-1-radish', SOWN_ON), 'space-1-radish', true);

    expect(editsOwed([changed], told([BED]))).toStrictEqual([
      { kind: 'sown', spaceId: 'space-1', plantingId: 'space-1-radish', on: SOWN_ON },
      { kind: 'cover', spaceId: 'space-1', plantingId: 'space-1-radish', raisedUnderCover: true },
      {
        kind: 'stage',
        spaceId: 'space-1',
        plantingId: 'space-1-radish',
        stageKey: 'sown',
        on: SOWN_ON,
      },
    ]);
  });

  it('is owed no longer once the send has landed', () => {
    const changed = raised(BED, 'space-1-radish', true);
    const owed = editsOwed([changed], told([BED]));

    expect(editsOwed([changed], knownAfter([changed], told([BED]), owed))).toStrictEqual([]);
  });

  it('is still owed where the send did not land', () => {
    // The trap this record is shaped around. A plant with no answer yet is
    // absent from `covers` and present in `counts`, so taking the absence for a
    // plant nobody has been told about would mark the answer as known and send
    // nothing, which is the reinstall this field exists to survive.
    const changed = raised(BED, 'space-1-radish', true);
    const known = knownAfter([changed], told([BED]), []);

    expect(editsOwed([changed], known)).toStrictEqual([
      { kind: 'cover', spaceId: 'space-1', plantingId: 'space-1-radish', raisedUnderCover: true },
    ]);
  });
});

describe('the stage a plant is standing on', () => {
  /** The day the gardener looked and could see shoots. */
  const LOOKED_ON = '2027-04-27';

  /** The bed with one plant in the ground, which is where a stage can move at all. */
  const PLANTED = sown(BED, 'space-1-radish', SOWN_ON);

  it('is owed the moment a look moves the plant', () => {
    const changed = grown(PLANTED, 'space-1-radish', 'germinated', LOOKED_ON);

    expect(editsOwed([changed], told([PLANTED]))).toStrictEqual([
      {
        kind: 'stage',
        spaceId: 'space-1',
        plantingId: 'space-1-radish',
        stageKey: 'germinated',
        on: LOOKED_ON,
      },
    ]);
  });

  it('says nothing about a plant nobody has put in the ground', () => {
    // Every planting is written `planned` and stands on the first stage of its
    // own spine before anything has happened to it, so there is nothing to say
    // and `advance_planting_stage` refuses a claim about one.
    expect(
      editsOwed([BED], NOTHING_PUBLISHED).filter((edit) => edit.kind === 'stage'),
    ).toStrictEqual([]);
  });

  it('is owed no longer once the send has landed', () => {
    const changed = grown(PLANTED, 'space-1-radish', 'germinated', LOOKED_ON);
    const owed = editsOwed([changed], told([PLANTED]));

    expect(editsOwed([changed], knownAfter([changed], told([PLANTED]), owed))).toStrictEqual([]);
  });

  it('is still owed where the send did not land', () => {
    // The trap this record is shaped around, and the reason it is never seeded
    // from the garden. A plant is written into the account standing where it
    // stood then, so taking that as read would put a fruiting tomato back on
    // `sown` after a reinstall and ask whether its shoots were up.
    const changed = grown(PLANTED, 'space-1-radish', 'germinated', LOOKED_ON);
    const known = knownAfter([changed], told([PLANTED]), []);

    expect(editsOwed([changed], known)).toStrictEqual([
      {
        kind: 'stage',
        spaceId: 'space-1',
        plantingId: 'space-1-radish',
        stageKey: 'germinated',
        on: LOOKED_ON,
      },
    ]);
  });

  it('carries where the plant is now, where two answers landed with no signal', () => {
    // A gardener who answered twice with no signal owes one send rather than
    // two: the account is told where the plant is, and the day it got there.
    const twice = grown(
      grown(PLANTED, 'space-1-radish', 'germinated', LOOKED_ON),
      'space-1-radish',
      'seedling',
      '2027-05-04',
    );

    expect(editsOwed([twice], told([PLANTED]))).toStrictEqual([
      {
        kind: 'stage',
        spaceId: 'space-1',
        plantingId: 'space-1-radish',
        stageKey: 'seedling',
        on: '2027-05-04',
      },
    ]);
  });

  it('follows the seed going in, so the account has a plant that can move', () => {
    // `advance_planting_stage` refuses a plant the account still holds as only
    // chosen, and a refusal stops the run. The order here is what stops that
    // happening: the seed lands first and the stage lands behind it.
    const changed = grown(
      sown(BED, 'space-1-radish', SOWN_ON),
      'space-1-radish',
      'germinated',
      LOOKED_ON,
    );

    expect(editsOwed([changed], told([BED])).map((edit) => edit.kind)).toStrictEqual([
      'sown',
      'stage',
    ]);
  });
});

describe('a job that only ever happens once', () => {
  /** The template a staking card is written from, which is what the record is keyed on. */
  const STAKE = 'support.stake';

  /** The template a thinning card is written from, which is the other of the two. */
  const THIN = 'thin.seedlings';

  /** The day the gardener says the stake went in, which is not the day they said so. */
  const THE_DAY_IT_WENT_IN = '2027-05-11';

  it('is owed the moment the gardener answers the card', () => {
    const changed = settled(BED, 'space-1-radish', STAKE, THE_DAY_IT_WENT_IN);

    expect(editsOwed([changed], told([BED]))).toStrictEqual([
      {
        kind: 'jobDone',
        spaceId: 'space-1',
        plantingId: 'space-1-radish',
        templateId: STAKE,
        on: THE_DAY_IT_WENT_IN,
      },
    ]);
  });

  it('carries the day the work happened, not the day the send ran', () => {
    // A job answered after its window has closed is asked which day it happened
    // on, so the day on the record is the gardener's own answer.
    const changed = settled(BED, 'space-1-radish', STAKE, '2027-04-28');

    expect(
      editsOwed([changed], told([BED]))
        .filter((edit) => edit.kind === 'jobDone')
        .map((edit) => edit.on),
    ).toStrictEqual(['2027-04-28']);
  });

  it('says nothing about a plant nothing has been done to', () => {
    expect(
      editsOwed([BED], NOTHING_PUBLISHED).filter((edit) => edit.kind === 'jobDone'),
    ).toStrictEqual([]);
  });

  it('is owed no longer once the send has landed', () => {
    const changed = settled(BED, 'space-1-radish', STAKE, THE_DAY_IT_WENT_IN);
    const owed = editsOwed([changed], told([BED]));

    expect(editsOwed([changed], knownAfter([changed], told([BED]), owed))).toStrictEqual([]);
  });

  it('is still owed where the send did not land', () => {
    // The whole of why this record is never seeded from the garden: a plant is
    // written into the account with nothing said about any job, so a phone with
    // no signal keeps the answer owed and the next launch carries it.
    const changed = settled(BED, 'space-1-radish', STAKE, THE_DAY_IT_WENT_IN);
    const known = knownAfter([changed], told([BED]), []);

    expect(editsOwed([changed], known).map((edit) => edit.kind)).toStrictEqual(['jobDone']);
  });

  it('tells two jobs on one plant apart', () => {
    // A key of the plant alone would let a stake going in be read as a thinning
    // already done, which is the shape of the store the supply marks replaced.
    const both = settled(
      settled(BED, 'space-1-radish', STAKE, THE_DAY_IT_WENT_IN),
      'space-1-radish',
      THIN,
      '2027-05-18',
    );
    const first = editsOwed([both], told([BED])).slice(0, 1);

    expect(editsOwed([both], knownAfter([both], told([BED]), first))).toStrictEqual([
      {
        kind: 'jobDone',
        spaceId: 'space-1',
        plantingId: 'space-1-radish',
        templateId: THIN,
        on: '2027-05-18',
      },
    ]);
  });

  it('settles the one plant the work was done to and never the one beside it', () => {
    // A stake driven in next to one tomato says nothing whatever about the
    // tomato beside it, which is why there is no grouping on this road.
    const changed = settled(BED, 'space-1-radish', STAKE, THE_DAY_IT_WENT_IN);

    expect(
      editsOwed([changed], told([BED]))
        .filter((edit) => edit.kind === 'jobDone')
        .map((edit) => edit.plantingId),
    ).toStrictEqual(['space-1-radish']);
  });
});

describe('the day a plant was last watered', () => {
  it('is owed the moment the gardener answers a watering card', () => {
    const changed = watered(IN_THE_GROUND, 'space-1-radish', '2027-05-12');

    expect(editsOwed([changed], toldIn())).toStrictEqual([
      { kind: 'watered', spaceId: 'space-1', plantingId: 'space-1-radish', on: '2027-05-12' },
    ]);
  });

  it('says nothing about a plant that has never been watered', () => {
    expect(
      editsOwed([IN_THE_GROUND], NOTHING_PUBLISHED).filter((edit) => edit.kind === 'watered'),
    ).toStrictEqual([]);
  });

  it('is owed no longer once the send has landed', () => {
    const changed = watered(IN_THE_GROUND, 'space-1-radish', '2027-05-12');
    const owed = editsOwed([changed], toldIn());

    expect(editsOwed([changed], knownAfter([changed], toldIn(), owed))).toStrictEqual([]);
  });

  it('is still owed where the send did not land', () => {
    // The whole of why this record is never seeded from the garden: a plant is
    // written into the account watered on no day, so a phone with no signal
    // keeps the answer owed and the next launch carries it.
    const changed = watered(IN_THE_GROUND, 'space-1-radish', '2027-05-12');

    expect(
      editsOwed([changed], knownAfter([changed], toldIn(), [])).map((edit) => edit.kind),
    ).toStrictEqual(['watered']);
  });

  it('is owed again the next time the plant is watered', () => {
    // The one thing that tells this apart from a finished job. Watering happens
    // again, so a later day is a new answer rather than a repeat of the first.
    const first = watered(IN_THE_GROUND, 'space-1-radish', '2027-05-12');
    const landed = knownAfter([first], toldIn(), editsOwed([first], toldIn()));
    const again = watered(first, 'space-1-radish', '2027-05-16');

    expect(editsOwed([again], landed)).toStrictEqual([
      { kind: 'watered', spaceId: 'space-1', plantingId: 'space-1-radish', on: '2027-05-16' },
    ]);
  });

  it('waters the one plant the answer was about and never the one beside it', () => {
    const changed = watered(IN_THE_GROUND, 'space-1-radish', '2027-05-12');

    expect(
      editsOwed([changed], toldIn())
        .filter((edit) => edit.kind === 'watered')
        .map((edit) => edit.plantingId),
    ).toStrictEqual(['space-1-radish']);
  });
});

describe('how far a hardening-off run has come', () => {
  it('is owed the count that stands and the day it reached', () => {
    const changed = hardened(
      hardened(IN_THE_GROUND, 'space-1-radish', '2027-05-11'),
      'space-1-radish',
      '2027-05-12',
    );

    expect(editsOwed([changed], toldIn())).toStrictEqual([
      {
        kind: 'hardened',
        spaceId: 'space-1',
        plantingId: 'space-1-radish',
        days: 2,
        on: '2027-05-12',
      },
    ]);
  });

  it('says nothing about a run that has not begun', () => {
    expect(
      editsOwed([IN_THE_GROUND], NOTHING_PUBLISHED).filter((edit) => edit.kind === 'hardened'),
    ).toStrictEqual([]);
  });

  it('is owed no longer once the send has landed', () => {
    const changed = hardened(IN_THE_GROUND, 'space-1-radish', '2027-05-12');
    const owed = editsOwed([changed], toldIn());

    expect(editsOwed([changed], knownAfter([changed], toldIn(), owed))).toStrictEqual([]);
  });

  it('is still owed where the send did not land', () => {
    const changed = hardened(IN_THE_GROUND, 'space-1-radish', '2027-05-12');

    expect(
      editsOwed([changed], knownAfter([changed], toldIn(), [])).map((edit) => edit.kind),
    ).toStrictEqual(['hardened']);
  });

  it('carries the whole count after a send that never left, rather than the day it missed', () => {
    // The reason the count travels rather than an increment. Two days answered
    // with no signal and one send that lands would leave the account a day
    // behind for the rest of the run if a press were what travelled.
    const first = hardened(IN_THE_GROUND, 'space-1-radish', '2027-05-11');
    const second = hardened(first, 'space-1-radish', '2027-05-12');
    const missed = knownAfter([first], toldIn(), []);

    expect(editsOwed([second], missed)).toStrictEqual([
      {
        kind: 'hardened',
        spaceId: 'space-1',
        plantingId: 'space-1-radish',
        days: 2,
        on: '2027-05-12',
      },
    ]);
  });
});

describe('knownAfter', () => {
  it('takes the answers of a garden it has never seen without sending them', () => {
    const known = knownAfter([BED], NOTHING_PUBLISHED, []);

    expect(known).toStrictEqual({
      ...answersIn([BED]),
      sown: {},
      stages: {},
      marks: {},
      jobsDone: {},
      watered: {},
      hardened: {},
      shaded: {},
      emptyHanded: {},
      stillPicking: {},
      endings: {},
      resting: {},
      containerResting: {},
      restOffered: {},
      stillTending: {},
    });
    expect(editsOwed([BED], known)).toStrictEqual([]);
  });

  it('never takes a seed in the ground that way', () => {
    const changed = sown(BED, 'space-1-radish', SOWN_ON);

    expect(knownAfter([changed], NOTHING_PUBLISHED, []).sown).toStrictEqual({});
  });

  it('never takes the stage a plant is standing on that way either', () => {
    const changed = sown(BED, 'space-1-radish', SOWN_ON);

    expect(knownAfter([changed], NOTHING_PUBLISHED, []).stages).toStrictEqual({});
  });

  it('never takes a finished one-time job that way either', () => {
    const changed = settled(BED, 'space-1-radish', 'support.stake', '2027-05-11');

    expect(knownAfter([changed], NOTHING_PUBLISHED, []).jobsDone).toStrictEqual({});
  });

  it('leaves an answer that could not be sent still owed', () => {
    const changed = moved(BED, { shade_level: 'heavy' });
    const known = knownAfter([changed], told([BED]), []);

    // Nothing landed, so the account is still known to hold the old answer and
    // the next change to any answer carries this one too.
    expect(editsOwed([changed], known)).toStrictEqual([
      { kind: 'sun', spaceId: 'space-1', hours: BED.sun_hours_estimate, shade: 'heavy' },
    ]);
  });

  it('marks an answer that landed and leaves the one beside it owed', () => {
    const changed = counted(moved(BED, { shade_level: 'heavy' }), 'space-1-radish', 3);
    const owed = editsOwed([changed], told([BED]));
    const [aboutTheBed] = owed;
    if (aboutTheBed === undefined) throw new Error('Nothing was owed.');

    const known = knownAfter([changed], told([BED]), [aboutTheBed]);

    expect(editsOwed([changed], known)).toStrictEqual([
      { kind: 'count', spaceId: 'space-1', plantingId: 'space-1-radish', count: 3 },
    ]);
  });

  it('takes a bed that has just been described without sending anything about it', () => {
    const second = bedOf('space-2');
    const known = knownAfter([BED, second], told([BED]), []);

    expect(editsOwed([BED, second], known)).toStrictEqual([]);
  });
});

describe('the day the shade over a bed comes off', () => {
  it('is owed the moment the gardener answers a cover card', () => {
    const changed = shaded(IN_THE_GROUND, 'space-1-radish', '2027-07-19');

    expect(editsOwed([changed], toldIn())).toStrictEqual([
      { kind: 'shaded', spaceId: 'space-1', plantingId: 'space-1-radish', until: '2027-07-19' },
    ]);
  });

  it('says nothing about a plant with no shade over it', () => {
    expect(
      editsOwed([IN_THE_GROUND], NOTHING_PUBLISHED).filter((edit) => edit.kind === 'shaded'),
    ).toStrictEqual([]);
  });

  it('is owed no longer once the send has landed', () => {
    const changed = shaded(IN_THE_GROUND, 'space-1-radish', '2027-07-19');
    const owed = editsOwed([changed], toldIn());

    expect(editsOwed([changed], knownAfter([changed], toldIn(), owed))).toStrictEqual([]);
  });

  it('is still owed where the send did not land', () => {
    const changed = shaded(IN_THE_GROUND, 'space-1-radish', '2027-07-19');

    expect(
      editsOwed([changed], knownAfter([changed], toldIn(), [])).map((edit) => edit.kind),
    ).toStrictEqual(['shaded']);
  });

  it('is owed again when the heat runs on and the cloth stays up longer', () => {
    // The same shape watering has and for the same reason: the field answers a
    // question that can be asked again, so a further day is a new answer rather
    // than a repeat of the first.
    const first = shaded(IN_THE_GROUND, 'space-1-radish', '2027-07-19');
    const landed = knownAfter([first], toldIn(), editsOwed([first], toldIn()));
    const again = shaded(first, 'space-1-radish', '2027-07-24');

    expect(editsOwed([again], landed)).toStrictEqual([
      { kind: 'shaded', spaceId: 'space-1', plantingId: 'space-1-radish', until: '2027-07-24' },
    ]);
  });

  it('covers the one plant the card named and never the one beside it', () => {
    // One row carries the whole bed, because `shadeStandingUntil` reads the day
    // back across every plant of one crop in one container. Sending the group
    // would be sending the same fact several times.
    const changed = shaded(IN_THE_GROUND, 'space-1-radish', '2027-07-19');

    expect(
      editsOwed([changed], toldIn())
        .filter((edit) => edit.kind === 'shaded')
        .map((edit) => edit.plantingId),
    ).toStrictEqual(['space-1-radish']);
  });
});

describe('what a bed itself owes once it is standing', () => {
  /** A house under glass, with nothing fitted in it yet. */
  function house(): GardenSpace {
    return gardenSpaceOf({
      id: 'glass',
      name: 'The greenhouse',
      exposure: 'greenhouse',
      containers: [{ id: 'glass-bed', label: 'one raised bed' }],
    });
  }

  it('names how much sun a bed now gets, as the figure and the word together', () => {
    const changed = moved(BED, { sun_hours_estimate: 3, shade_level: 'heavy' });

    expect(editsOwed([changed], told([BED]))).toStrictEqual([
      { kind: 'sun', spaceId: 'space-1', hours: 3, shade: 'heavy' },
    ]);
  });

  it('names a bed the gardener no longer claims to have watched, and carries no figure', () => {
    // "I have not watched it" is an answer, so a bed that held a counted figure
    // and now holds none owes the account a send exactly as a moved figure does.
    // What it carries is the absence: sending the old hours would leave the
    // account holding an observation the gardener has just taken back.
    const unwatched: GardenSpace = { ...BED };
    delete unwatched.sun_hours_estimate;

    expect(editsOwed([unwatched], told([BED]))).toStrictEqual([
      { kind: 'sun', spaceId: 'space-1', hours: undefined, shade: BED.shade_level },
    ]);
  });

  it('owes it where either half moved, because the two are one answer', () => {
    // A bed holding a figure and a word that disagree is a bed whose settings
    // screen argues with itself, so the send carries both and either one moving
    // is enough to owe one.
    const known = told([BED]);

    expect(editsOwed([moved(BED, { shade_level: 'heavy' })], known)).toStrictEqual([
      { kind: 'sun', spaceId: 'space-1', hours: BED.sun_hours_estimate, shade: 'heavy' },
    ]);
    expect(editsOwed([moved(BED, { sun_hours_estimate: 3 })], known)).toStrictEqual([
      { kind: 'sun', spaceId: 'space-1', hours: 3, shade: BED.shade_level },
    ]);
  });

  it('names each thing fitted in a house separately, because they are two fittings', () => {
    const glass = house();
    const built = glass.greenhouse;
    if (built === undefined) throw new Error('the fixture built a house with no profile');
    const fitted = moved(glass, {
      greenhouse: { ...built, thermometer: 'digital_hygrometer', ventilation: 'powered_fan' },
    });

    expect(editsOwed([fitted], told([glass]))).toStrictEqual([
      { kind: 'thermometer', spaceId: 'glass', thermometer: 'digital_hygrometer' },
      { kind: 'vents', spaceId: 'glass', ventilation: 'powered_fan' },
    ]);
  });

  it('owes nothing about fittings on a bed in the open sky', () => {
    const changed = moved(BED, { sun_hours_estimate: 3 });

    expect(editsOwed([changed], told([BED])).map((edit) => edit.kind)).toStrictEqual(['sun']);
  });

  it('names a container that has been measured again, and every figure of it', () => {
    const resized = moved(BED, {
      containers: BED.containers.map((container) => ({
        ...container,
        depth_cm: 45,
        volume_l: 500,
      })),
    });

    expect(editsOwed([resized], told([BED]))).toStrictEqual([
      {
        kind: 'containerSize',
        spaceId: 'space-1',
        containerId: 'space-1-bed',
        size: {
          depthCm: 45,
          depthBand: null,
          lengthCm: null,
          lengthBand: null,
          widthCm: null,
          widthBand: null,
          volumeL: 500,
        },
      },
    ]);
  });

  it('names how many of a container there now are', () => {
    const counted_again = moved(BED, {
      containers: BED.containers.map((container) => ({ ...container, quantity: 3 })),
    });

    expect(editsOwed([counted_again], told([BED]))).toStrictEqual([
      { kind: 'containerCount', spaceId: 'space-1', containerId: 'space-1-bed', quantity: 3 },
    ]);
  });

  it('owes a bed going to rest, and owes the same bed being started again', () => {
    const known = told([BED]);
    const rested = withResting(BED, '2027-06-01');

    expect(editsOwed([rested], known)).toStrictEqual([
      { kind: 'resting', spaceId: 'space-1', since: '2027-06-01' },
    ]);

    const heard = knownAfter([rested], known, editsOwed([rested], known));
    expect(editsOwed([withResting(rested, null)], heard)).toStrictEqual([
      { kind: 'resting', spaceId: 'space-1', since: null },
    ]);
  });

  it('takes a bed that has just been described as one the account holds tended', () => {
    // Every bed is written into the account tended whichever flow wrote it, so
    // there is nothing to say about one nobody has rested.
    expect(editsOwed([BED], NOTHING_PUBLISHED)).toStrictEqual([]);
  });

  it('owes both of the days the offer keeps, and neither of them twice', () => {
    const known = told([BED]);
    const asked = withStillTending(withRestOffered(BED, '2027-06-01'), '2027-06-01');

    const owed = editsOwed([asked], known);
    expect(owed).toStrictEqual([
      { kind: 'restOffered', spaceId: 'space-1', on: '2027-06-01' },
      { kind: 'stillTending', spaceId: 'space-1', on: '2027-06-01' },
    ]);
    expect(editsOwed([asked], knownAfter([asked], known, owed))).toStrictEqual([]);
  });

  it('owes nothing where the account already holds a later day than the one in hand', () => {
    const known = told([BED]);
    const later = withRestOffered(BED, '2027-07-01');
    const heard = knownAfter([later], known, editsOwed([later], known));

    expect(editsOwed([withRestOffered(BED, '2027-06-01')], heard)).toStrictEqual([]);
  });

  it('leaves a bed at rest still owing it where the send did not land', () => {
    const known = told([BED]);
    const rested = withResting(BED, '2027-06-01');

    expect(editsOwed([rested], knownAfter([rested], known, []))).toStrictEqual([
      { kind: 'resting', spaceId: 'space-1', since: '2027-06-01' },
    ]);
  });
});
