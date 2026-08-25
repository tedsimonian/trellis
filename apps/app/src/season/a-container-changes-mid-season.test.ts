import {
  WATERS_THE_PLANT_BY_FAMILY,
  WEEKLY_RELEASE_CAP_BY_TIME_BUDGET,
  WEEKLY_RELEASE_WINDOW_DAYS,
  type Container,
  type GardenSpace,
  type Planting,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { plantingFor } from '../garden/add-planting';
import { seasonFromWire, withContainerAdded } from '../day/season';
import { jobsOn } from '../day/day';
import { localMorningOf, METRIC } from '../day/season.test-helper';
import { SEEDED_SEASON, type WireSeededSeason } from '../generated/seeded-season';
import { withoutRemoved } from '../removal/gone';
import { recontainedSeason, removedSeason } from './replan';
import { dayAt, REPLAN_BUDGET, seededCrops } from './season.test-helper';

/**
 * A container added or taken out in the middle of a season, and the plan
 * settling around it.
 *
 * The captain's decision of 25 August 2026, section 12: adding or taking out a
 * container is available at any point in the season, and whatever follows from
 * it is the product's job rather than the gardener's. Four things follow, and
 * this file is one block per claim.
 *
 * **The plan.** Work promised for the container that went stops being handed
 * over, and the plants that stay keep theirs.
 *
 * **The plant counts.** A plant put into a container that arrived mid-season
 * takes its count from that container's own ground, and every plant standing
 * somewhere else is untouched, because a container is not shared with the bed
 * next to it.
 *
 * **The watering.** A watering card states a depth of water over one container,
 * so a card that outlived its container would be a request to water a bed that
 * is not there.
 *
 * **The work already promised.** The week is the gardener's rather than the
 * bed's, so the share the bed that went was spending goes back to the beds still
 * being tended, and the filling job is raised per container.
 *
 * Every claim is made through the real fold and the real rebuild rather than
 * against a hand-built plan, so a claim here fails when the settling is taken
 * out rather than when a fixture drifts.
 */

/** The seeded garden's one space, which every case here changes. */
const SPACE = spaceOf(SEEDED_SEASON);

/** The grow bags the cherry tomato stands in, which is the container that goes. */
const GROW_BAGS = 'grow-bags';

/** The raised bed the basil and both radish sowings stand in, which stays. */
const RAISED_BED = 'back-raised-bed';

/**
 * What the gardener calls the grow bags, read off the garden rather than typed.
 *
 * It is what a card names them, so a fixture that renamed the container would
 * make the claim vacuous rather than false.
 */
const GROW_BAGS_LABEL = labelOf(GROW_BAGS);

/** The first day of the season, which every plan here is built from. */
const FIRST_DAY = dayAt(0);

/**
 * The day the gardener changes what is in the bed.
 *
 * Three days in, because the cherry tomato in the grow bags is handed a harvest
 * confirmation, a watering card and a staking card on the second morning and a
 * pinching card on the third, so by the fourth day there is real work already
 * promised for the container about to go. A change made on the first day would
 * prove nothing: there is nothing behind it to settle.
 */
const CHANGED_ON = dayAt(3);

/**
 * The bed the gardener adds, which is a bed rather than a pot on purpose.
 *
 * `bedGrowingAreaCm2` reads an area out of a bed's volume and its depth and
 * answers null for every other kind, so a pot would take the fallback and the
 * count claim would be about `container.quantity` rather than about the ground
 * the gardener just described. It carries no `growing_medium` and says nothing
 * about being filled, which is what every container a gardener adds carries: the
 * flow describes it empty.
 */
const NEW_BED: Container = {
  id: 'the-new-bed',
  kind: 'raised_bed',
  label: 'the new bed',
  depth_cm: 30,
  length_cm: 240,
  width_cm: 120,
  // The length by the width by the depth, in litres, which is the relation
  // `bedVolumeLitres` writes and `bedGrowingAreaCm2` reads back the other way.
  volume_l: 864,
  quantity: 1,
};

/** A litre is a thousand cubic centimetres, which is how a bed's volume reads as ground. */
const CM3_PER_LITRE = 1000;

/**
 * What the gardener calls one container of the seeded bed.
 *
 * @param containerId - The container.
 * @returns Its label.
 * @throws {Error} When the seeded bed no longer holds it.
 */
function labelOf(containerId: string): string {
  const held = SPACE.containers.find((container) => container.id === containerId);
  if (held === undefined) throw new Error('The seeded bed holds no container by that name.');
  return held.label;
}

/** The one space of a season, which the wire shape states as an array. */
function spaceOf(wire: WireSeededSeason): GardenSpace {
  const space = wire.spaces[0];
  if (space === undefined) throw new Error('The seeded season holds no garden space.');
  return space;
}

/**
 * The plan the gardener is holding when they change what is in the bed.
 *
 * Built rather than taken from the committed artefact, for the reason
 * `replan.test.ts` builds its own: that artefact was planned with nobody asked
 * how long their week is, and a plan that never met the cap has already
 * overspent it.
 *
 * @returns The plan.
 */
function baseline(): WireSeededSeason {
  const wire: WireSeededSeason = { ...SEEDED_SEASON, timeBudget: REPLAN_BUDGET };
  return recontainedSeason({
    wire,
    spaces: wire.spaces,
    crops: seededCrops(),
    forecast: wire.forecast,
    today: FIRST_DAY,
    answered: new Set(),
  });
}

/** The same plan with one container taken out of the bed, and rebuilt without it. */
function withoutTheGrowBags(
  wire: WireSeededSeason,
  answered: ReadonlySet<string> = new Set(),
): WireSeededSeason {
  const left = withoutRemoved(wire, {
    kind: 'container',
    spaceId: SPACE.id,
    containerId: GROW_BAGS,
  });
  return removedSeason({
    wire: left,
    spaces: left.spaces,
    crops: seededCrops(),
    forecast: left.forecast,
    today: CHANGED_ON,
    answered,
  });
}

/** The same plan with one more thing to plant in, and rebuilt around it. */
function withTheNewBed(wire: WireSeededSeason, planted: readonly Planting[]): WireSeededSeason {
  const added = withContainerAdded(wire, SPACE.id, NEW_BED);
  const spaces = added.spaces.map((space) =>
    space.id === SPACE.id ? { ...space, plantings: [...space.plantings, ...planted] } : space,
  );
  const grown: WireSeededSeason = { ...added, spaces };
  return recontainedSeason({
    wire: grown,
    spaces,
    crops: seededCrops(),
    forecast: grown.forecast,
    today: CHANGED_ON,
    answered: new Set(),
  });
}

/**
 * Every job the day would really hand the gardener, as the day reads it.
 *
 * Through `jobsOn` rather than by reading the plan's own day, because a job is
 * handed to every day its window covers: `releasedBy` walks every day up to the
 * one being drawn, which is exactly how a card released before a container went
 * came to be on the screen after it. Reading today's released list alone would
 * ask a question this file is not about.
 *
 * @param wire - The plan.
 * @param date - The day being drawn.
 * @returns One task per job still asking, in the order the day hands them over.
 */
function handedOverOn(wire: WireSeededSeason, date: string) {
  return jobsOn({
    season: seasonFromWire(wire),
    date,
    today: date,
    at: localMorningOf(date),
    units: METRIC,
    log: [],
  });
}

/**
 * Which beds a day's work names, as the gardener reads them.
 *
 * Off the card's own `container_label` slot, which is filled on the day the card
 * is written and never again, so it is the one thing on a stored card that can
 * come to name something that is no longer there.
 *
 * @param wire - The plan.
 * @param date - The day being drawn.
 * @returns Every label the day's cards name.
 */
function bedsNamedOn(wire: WireSeededSeason, date: string): readonly string[] {
  return handedOverOn(wire, date).flatMap((task) => {
    const named = task.slot_values['container_label'];
    return typeof named === 'string' ? [named] : [];
  });
}

/** Which plants a day's work speaks for, as their identifiers. */
function plantsSpokenForOn(wire: WireSeededSeason, date: string): readonly string[] {
  return handedOverOn(wire, date).flatMap((task) =>
    task.planting_id === null ? [] : [task.planting_id],
  );
}

/** Every plant standing in one container of a plan's one space. */
function plantsIn(wire: WireSeededSeason, containerId: string): readonly Planting[] {
  return spaceOf(wire).plantings.filter((planting) => planting.container_id === containerId);
}

/** The plants the seeded bed holds in the grow bags, which go with them. */
const IN_THE_GROW_BAGS = new Set(plantsIn(SEEDED_SEASON, GROW_BAGS).map((planting) => planting.id));

/** How many jobs a plan released across every space, over a run of days from one. */
function releasedFrom(wire: WireSeededSeason, from: string, days: number): number {
  return wire.days
    .filter((day) => day.date >= from)
    .slice(0, days)
    .reduce((total, day) => total + day.released.length, 0);
}

describe('the plan, when a container goes', () => {
  it('stops handing over the work it had promised for the container that went', () => {
    const before = baseline();
    // The claim is only worth making because the plan really did promise
    // something for those plants before the bed went, on a day behind the day
    // it went. Without this the case would pass over an empty set.
    expect(
      plantsSpokenForOn(before, CHANGED_ON).filter((id) => IN_THE_GROW_BAGS.has(id)),
    ).not.toHaveLength(0);

    const after = withoutTheGrowBags(before);
    expect(
      plantsSpokenForOn(after, CHANGED_ON).filter((id) => IN_THE_GROW_BAGS.has(id)),
    ).toStrictEqual([]);
  });

  it('names the bed that has gone on nothing the day hands over', () => {
    // The plant is half of it and the container is the other half: a card names
    // the bed it wants the work done in, in its own `container_label` slot, and
    // that slot was filled on the day the card was written. So a card that
    // outlived its container tells the gardener to go and work in a bed they
    // took out.
    const before = baseline();
    expect(bedsNamedOn(before, CHANGED_ON)).toContain(GROW_BAGS_LABEL);
    expect(bedsNamedOn(withoutTheGrowBags(before), CHANGED_ON)).not.toContain(GROW_BAGS_LABEL);
  });

  it('leaves every job standing that speaks for a bed the gardener still has', () => {
    const after = withoutTheGrowBags(baseline());
    const staying = plantsIn(after, RAISED_BED).map((planting) => planting.id);
    expect(staying).not.toHaveLength(0);
    expect(spaceOf(after).plantings.map((planting) => planting.id)).toStrictEqual(staying);
  });

  it('keeps a card the gardener answered before the bed went, on the day it was answered on', () => {
    // The diary is written from the cards on the days behind today, so a card
    // dropped here takes an entry for work the gardener really did off the book
    // for good. A gardener who watered the bed on Tuesday watered it, whatever
    // they did with the bed on Wednesday.
    const before = baseline();
    const answeredCard = before.days
      .filter((day) => day.date < CHANGED_ON)
      .flatMap((day) => day.released)
      .find(
        (candidate) =>
          candidate.planting_id !== null && IN_THE_GROW_BAGS.has(candidate.planting_id),
      );
    if (answeredCard === undefined) throw new Error('The plan promised those plants nothing.');

    const after = withoutTheGrowBags(before, new Set([answeredCard.id]));
    const kept = after.days.flatMap((day) => day.released).map((candidate) => candidate.id);
    expect(kept).toContain(answeredCard.id);
  });
});

describe('the plan, when a container arrives', () => {
  it('offers nothing at all for a container nothing is growing in yet', () => {
    // The flow that adds a container describes it empty, and every rule in the
    // engine is written about a plant. So a bed arriving on its own changes
    // nothing, and that is the honest answer rather than a gap: what a container
    // is for is the plants that go in it.
    const before = baseline();
    const after = withTheNewBed(before, []);
    expect(handedOverOn(after, CHANGED_ON).map((task) => task.id)).toStrictEqual(
      handedOverOn(before, CHANGED_ON).map((task) => task.id),
    );
  });

  it('plans the plant the gardener puts in it, and raises the job that fills it', () => {
    const before = baseline();
    const crop = seededCrops().get('radish');
    if (crop === undefined) throw new Error('The seeded catalogue holds no radish.');
    const withBed = withContainerAdded(before, SPACE.id, NEW_BED);
    const planting = plantingFor({
      space: spaceOf(withBed),
      crop,
      struggle: null,
      today: CHANGED_ON,
    });
    if (planting === null) throw new Error('No container in that bed could hold a radish.');
    // The new bed is the roomiest thing in the space and nothing stands in it, so
    // this is where the flow puts the plant. That is `containerForCrop`'s own
    // ranking rather than a choice made here.
    expect(planting.container_id).toBe(NEW_BED.id);

    const after = withTheNewBed(before, [planting]);
    const forTheNewPlant = after.days
      .filter((day) => day.date >= CHANGED_ON)
      .flatMap((day) => day.released)
      .filter((candidate) => candidate.planting_id === planting.id);
    // Sown where it will grow, which is the one route the radish record
    // publishes for an open bed.
    expect(forTheNewPlant.map((candidate) => candidate.family)).toContain('sow.direct');
    // The bed the gardener just described carries no growing medium and has not
    // been said to hold its fill, so `fillVolume` states a real quantity for it
    // and the acquisition rule asks them to buy it. See `acquire.ts`.
    expect(forTheNewPlant.map((candidate) => candidate.rule_id)).toContain(
      'acquire.growing_medium',
    );
  });
});

describe('the plant counts', () => {
  it('takes the count of a new plant from the container it was put in', () => {
    const crop = seededCrops().get('radish');
    if (crop === undefined) throw new Error('The seeded catalogue holds no radish.');
    const withBed = withContainerAdded(baseline(), SPACE.id, NEW_BED);
    const planting = plantingFor({
      space: spaceOf(withBed),
      crop,
      struggle: null,
      today: CHANGED_ON,
    });
    if (planting === null) throw new Error('No container in that bed could hold a radish.');

    const spacingCm = crop.sowing.spacing_in_row_cm?.max;
    if (spacingCm === undefined)
      throw new Error('The radish record publishes no standing spacing.');
    // The ground the gardener described, over the square one plant standing that
    // far from its neighbour occupies. Derived here from the same two published
    // figures `plantCountFor` reads rather than written down, so a curated
    // spacing that moves moves this with it.
    const volumeL = NEW_BED.volume_l;
    if (volumeL === undefined) throw new Error('The bed being added states no volume.');
    const areaCm2 = (volumeL * CM3_PER_LITRE) / NEW_BED.depth_cm;
    expect(planting.quantity).toBe(Math.floor(areaCm2 / (spacingCm * spacingCm)));
  });

  it('leaves the count of every plant standing somewhere else exactly as it was', () => {
    // A container is not shared with the bed next to it: `plantCountFor` divides
    // one container's ground between the plants standing in that container, so
    // arriving beside them changes nothing about what they were offered.
    const before = baseline();
    const counted = (wire: WireSeededSeason): readonly [string, number][] =>
      spaceOf(wire)
        .plantings.filter((planting) => planting.container_id === RAISED_BED)
        .map((planting) => [planting.id, planting.quantity] as const);

    expect(counted(withTheNewBed(before, []))).toStrictEqual(counted(before));
    expect(counted(withoutTheGrowBags(before))).toStrictEqual(counted(before));
  });
});

describe('the watering', () => {
  /** Every plant a plan asks for water for, from one day onward. */
  function wateredFrom(wire: WireSeededSeason, from: string): readonly string[] {
    return wire.days
      .filter((day) => day.date >= from)
      .flatMap((day) => day.released)
      .filter((candidate) => WATERS_THE_PLANT_BY_FAMILY[candidate.family])
      .flatMap((candidate) => (candidate.planting_id === null ? [] : [candidate.planting_id]));
  }

  it('never asks for water over a container that is not there', () => {
    // A watering card states a depth of water over one container, which is why
    // `JOB_SUBJECT_BY_FAMILY` groups the family on the crop in the container: the
    // card reads "about 3/4 in of water over the grow bags by the fence". So a
    // watering job that outlived its bed is a request to pour water over nothing.
    const before = baseline();
    expect(
      wateredFrom(before, CHANGED_ON).filter((id) => IN_THE_GROW_BAGS.has(id)),
    ).not.toHaveLength(0);

    const after = withoutTheGrowBags(before);
    expect(wateredFrom(after, CHANGED_ON).filter((id) => IN_THE_GROW_BAGS.has(id))).toStrictEqual(
      [],
    );
  });

  it('goes on asking for water for the plants that stayed', () => {
    // The other half, and it is what tells a plan that settled from one that
    // stopped: taking a bed out is not a reason to stop watering the bed beside
    // it. A watering window is a day long, so this is the rebuild's own doing
    // rather than the settling above.
    const after = withoutTheGrowBags(baseline());
    const staying = new Set(plantsIn(after, RAISED_BED).map((planting) => planting.id));
    expect(wateredFrom(after, CHANGED_ON).filter((id) => staying.has(id))).not.toHaveLength(0);
  });
});

describe('the work already promised', () => {
  it('gives the week the bed that went was spending back to the beds still tended', () => {
    // The hour is the gardener's rather than the bed's, so a card left standing
    // for a container that has gone goes on taking its share of it: the days
    // behind today are handed to the replay as the work the garden is already
    // carrying and `releasedInTheWeekBefore` counts every one of them. Measured
    // on the seeded bed on 25 August 2026: the week from the change held eight
    // jobs before the bed went and seven after it, so taking a bed out cost the
    // gardener work in the bed they still had. It holds ten now.
    const before = baseline();
    const after = withoutTheGrowBags(before);
    expect(releasedFrom(after, CHANGED_ON, WEEKLY_RELEASE_WINDOW_DAYS)).toBeGreaterThanOrEqual(
      releasedFrom(before, CHANGED_ON, WEEKLY_RELEASE_WINDOW_DAYS),
    );
  });

  it('asks for nothing at all in the week for a bed the gardener no longer has', () => {
    const after = withoutTheGrowBags(baseline());
    const promised = after.days
      .filter((day) => day.date >= CHANGED_ON)
      .slice(0, WEEKLY_RELEASE_WINDOW_DAYS)
      .flatMap((day) => day.released);
    expect(
      promised.filter(
        (candidate) =>
          candidate.planting_id !== null && IN_THE_GROW_BAGS.has(candidate.planting_id),
      ),
    ).toStrictEqual([]);
  });

  it('spends no more of the week than the gardener asked for, either side of the change', () => {
    const after = withoutTheGrowBags(baseline());
    expect(releasedFrom(after, CHANGED_ON, WEEKLY_RELEASE_WINDOW_DAYS)).toBeLessThanOrEqual(
      WEEKLY_RELEASE_CAP_BY_TIME_BUDGET[REPLAN_BUDGET],
    );
  });
});
