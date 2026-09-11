import type { Container, GardenSpace, Planting } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import type { GenerationContext } from './context.js';
import { THE_TIGHTEST_WEEK, contextAt, planting } from './fixtures.test-helper.js';
import { generateCandidates } from './generate.js';
import { validateCandidates } from './validate.js';

/**
 * One container at rest, and the two halves of what that means.
 *
 * The same two halves `resting.test.ts` measures for a whole bed, one level
 * down: what is standing in a resting container is not planned for, and none of
 * the gardener's week is spent on it. The captain settled it on 25 August 2026,
 * because a gardener with one bed of eight containers who has finished with two
 * of them had no way to say so at all.
 *
 * Two containers throughout, and the second one is the point: resting a
 * container has to stop the work in it without touching the work beside it, and
 * a test on a bed of one container would pass with the whole gate replaced by
 * resting the bed.
 *
 * 15 April is the day the fixtures already grow radish on, which is a day the
 * generator has plenty to say about. That matters: on a quiet day this would
 * pass with the gate taken out.
 */
describe('a container at rest', () => {
  /** The two containers a bed in this file holds. */
  const CONTAINERS: readonly Container[] = [
    { id: 'bed', kind: 'raised_bed', label: 'test bed', depth_cm: 30, volume_l: 340, quantity: 1 },
    {
      id: 'second-bed',
      kind: 'raised_bed',
      label: 'second bed',
      depth_cm: 30,
      volume_l: 340,
      quantity: 1,
    },
  ];

  /**
   * One radish in each of the two containers.
   *
   * The same crop in both, so what differs between the two halves of every case
   * below is which container the plant stands in and nothing else. Two crops
   * would have their own curated calendars behind them, and a silence would then
   * be as likely to be April as to be the gate under test.
   */
  const PLANTINGS: readonly Planting[] = [
    planting({ id: 'p-here', crop_slug: 'radish', container_id: 'bed' }),
    planting({ id: 'p-there', crop_slug: 'radish', container_id: 'second-bed' }),
  ];

  /** The same bed with one of its two containers rested, or with neither. */
  function bedWith(space: GardenSpace, restingId: string | null): GardenSpace {
    return {
      ...space,
      containers: CONTAINERS.map((container) =>
        container.id === restingId ? { ...container, resting_since: '2027-04-02' } : container,
      ),
      plantings: [...PLANTINGS],
    };
  }

  /** A context over that bed, with one container resting or with neither. */
  async function contextWith(
    restingId: string | null,
    overrides: Partial<GenerationContext> = {},
  ): Promise<GenerationContext> {
    const context = await contextAt('2027-04-15', PLANTINGS, overrides);
    return { ...context, space: bedWith(context.space, restingId) };
  }

  /**
   * Which containers the candidates of one pass speak for.
   *
   * Read through the planting each candidate names rather than off a candidate's
   * own `container_id`, which most families leave unset: where a plant stands is
   * the planting's own column, and it is the one answer every family agrees on.
   */
  function containersSpokenFor(context: GenerationContext): ReadonlySet<string> {
    const standsIn = new Map(context.space.plantings.map((row) => [row.id, row.container_id]));
    const named = new Set<string>();
    for (const candidate of generateCandidates(context).candidates) {
      const from = candidate.planting_id === null ? undefined : standsIn.get(candidate.planting_id);
      if (from !== undefined) named.add(from);
    }
    return named;
  }

  it('has work in both containers while both are being tended', async () => {
    const named = containersSpokenFor(await contextWith(null));
    expect([...named].sort()).toEqual(['bed', 'second-bed']);
  });

  it('proposes nothing at all for the container that is resting', async () => {
    const named = containersSpokenFor(await contextWith('bed'));
    expect(named.has('bed')).toBe(false);
  });

  it('leaves the container beside it exactly as it was', async () => {
    const named = containersSpokenFor(await contextWith('bed'));
    expect(named.has('second-bed')).toBe(true);
  });

  /**
   * A held reason is the day accounting for a job it considered and declined,
   * and a resting container was never considered. So the plants in it are silent
   * rather than explained, which is the same answer a resting bed gives.
   */
  it('files no held reason about the plants in it either', async () => {
    const tended = generateCandidates(await contextWith(null));
    const resting = generateCandidates(await contextWith('bed'));
    const heldAbout = (result: typeof tended): readonly string[] =>
      result.held.flatMap((note) => (note.planting_id === 'p-here' ? [note.family] : []));
    expect(heldAbout(tended).length).toBeGreaterThan(0);
    expect(heldAbout(resting)).toEqual([]);
  });

  /**
   * The budget half, measured rather than reasoned about.
   *
   * `rejectForVolume` is the one gate that reads the weekly budget and it counts
   * what was released. A resting container releases nothing, so at the narrowest
   * band the container beside it gets the room the resting one would have taken.
   */
  it('spends none of the week, so the container beside it gets the room', async () => {
    const both = await contextWith(null, { minutesAWeek: THE_TIGHTEST_WEEK });
    const one = await contextWith('bed', { minutesAWeek: THE_TIGHTEST_WEEK });
    const releasedFor = (context: GenerationContext, containerId: string): number => {
      const standsIn = new Map(context.space.plantings.map((row) => [row.id, row.container_id]));
      const generated = generateCandidates(context);
      return validateCandidates(context, generated.candidates).validated.filter((candidate) => {
        const from =
          candidate.planting_id === null ? undefined : standsIn.get(candidate.planting_id);
        return from === containerId;
      }).length;
    };
    expect(releasedFor(one, 'bed')).toBe(0);
    expect(releasedFor(one, 'second-bed')).toBeGreaterThanOrEqual(releasedFor(both, 'second-bed'));
  });

  /**
   * Resting every container in a bed is not resting the bed, and the two fields
   * stay apart.
   *
   * The bed goes quiet, because there is nothing left in it to plan for, and it
   * is still a bed being tended: `resting_since` on the space is untouched, so
   * the band on it says nothing, one press starts nothing again, and starting a
   * container again is what brings the work back. See the migration for why
   * nothing derives one from the other.
   */
  it('leaves the bed being tended when every container in it is resting', async () => {
    const context = await contextAt('2027-04-15', PLANTINGS);
    const all: GenerationContext = {
      ...context,
      space: {
        ...context.space,
        containers: CONTAINERS.map((container) => ({
          ...container,
          resting_since: '2027-04-02',
        })),
        plantings: [...PLANTINGS],
      },
    };
    expect(all.space.resting_since).toBeUndefined();
    expect(generateCandidates(all).candidates).toEqual([]);
  });
});
