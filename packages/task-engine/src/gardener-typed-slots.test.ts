import { GARDENER_TYPED_SLOTS, type GardenSpace, type Planting } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { APRIL_DATES, contextAt, planting } from './fixtures.test-helper.js';
import { generateCandidates } from './generate.js';

/**
 * Which slots carry text a person supplied, measured against what the generator
 * really fills rather than against a list somebody kept up to date.
 *
 * `GARDENER_TYPED_SLOTS` is what `packages/agent` reads to decide which slot
 * value to mark when it writes a candidate into a prompt. A slot name is an open
 * string, so no total record can make that list complete: a template declares
 * its own slots and nothing bounds the vocabulary. This is the gate instead.
 *
 * It runs the real generator over a garden whose container carries a sentinel
 * nobody would type by accident, then reads every slot value of every candidate
 * back. A slot carrying the sentinel is a slot fed from the gardener's own
 * `containers.label`, and it has to be on the list.
 *
 * So a template added tomorrow that states the container is covered on the day
 * it lands, whether or not anybody remembered this file.
 */

/** The container's label, which is `set_container_label`'s to write and nobody else's. */
const SENTINEL_LABEL = 'zzsentinelbedzz';

/**
 * The plants the walk carries, chosen to reach as many rules as one bed can.
 *
 * A crop still to be sown reaches the sowing and acquisition rules, a growing
 * one reaches watering, picking and the weather interrupts, and three crops
 * rather than one because a rule that groups on the crop in the container
 * writes a different job per crop.
 */
function plantings(): readonly Planting[] {
  return [
    planting({ id: 'planting-1', crop_slug: 'radish' }),
    planting({ id: 'planting-2', crop_slug: 'cherry-tomato', status: 'active' }),
    planting({
      id: 'planting-3',
      crop_slug: 'lettuce',
      status: 'active',
      current_stage_key: 'vegetative',
    }),
  ];
}

/** The same bed, under a label no product copy would ever contain. */
function labelled(space: GardenSpace): GardenSpace {
  return {
    ...space,
    containers: space.containers.map((container) => ({ ...container, label: SENTINEL_LABEL })),
  };
}

/** Every slot name whose value carried the sentinel, across the whole walk. */
async function slotsCarryingTheLabel(): Promise<ReadonlySet<string>> {
  const carrying = new Set<string>();
  for (const date of APRIL_DATES) {
    const base = await contextAt(date, plantings());
    const result = generateCandidates({ ...base, space: labelled(base.space) });
    for (const candidate of result.candidates) {
      for (const [name, value] of Object.entries(candidate.slot_values)) {
        if (String(value).includes(SENTINEL_LABEL)) carrying.add(name);
      }
    }
  }
  return carrying;
}

describe('the slots a person supplied the value for', () => {
  it('are all named by GARDENER_TYPED_SLOTS', async () => {
    const carrying = await slotsCarryingTheLabel();
    const unnamed = [...carrying].filter((name) => !GARDENER_TYPED_SLOTS.has(name)).sort();
    expect(unnamed).toEqual([]);
  });

  // Without this the check above passes on a walk that produced no candidate at
  // all, which is the shape every sweep of this kind fails in.
  it('are reached at all by the walk', async () => {
    const carrying = await slotsCarryingTheLabel();
    expect(carrying).toContain('container_label');
  });
});
