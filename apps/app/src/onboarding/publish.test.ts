import type { CropRecord } from '@trellis/crop-schema/pure';
import type { NewGarden } from '@trellis/db/garden';
import type { ClimateCell, GardenSpace } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { loadSeason } from '../day/season';
import {
  finishGarden,
  writeGarden,
  type CreateGardenCall,
  type GardenWriteOutcome,
} from './publish';

/**
 * The two rules the write path holds, neither of which anything else can state.
 *
 * That a database which is not there produces an answer rather than an
 * exception, because the gardener has just built a garden and nothing may be
 * lost to a failed request. And that the device is written first, because it is
 * the copy the app reads its season from.
 */

/** The seeded garden, which is a real space with a real derived cell behind it. */
const SPACE: GardenSpace = loadSeason().spaces[0];
const CELL: ClimateCell = loadSeason().climate;

/** The curated record behind every crop that garden plants. */
const CROPS: ReadonlyMap<string, CropRecord> = new Map(
  SPACE.plantings
    .map((planting) => CROP_CATALOGUE[planting.crop_slug])
    .filter((record): record is CropRecord => record !== undefined)
    .map((record) => [record.slug, record]),
);

/** The garden as this module is asked to write it. */
const GARDEN = { space: SPACE, cell: CELL, crops: CROPS };

describe('writeGarden', () => {
  it('sends the garden as the document the function takes', async () => {
    const sent: NewGarden[] = [];
    const call: CreateGardenCall = (garden) => {
      sent.push(garden);
      return Promise.resolve({ error: null });
    };

    const outcome = await writeGarden(call, GARDEN);

    expect(outcome).toStrictEqual({ kind: 'written' });
    expect(sent[0]?.space.name).toBe(SPACE.name);
    expect(sent[0]?.containers).toHaveLength(SPACE.containers.length);
    expect(sent[0]?.plantings).toHaveLength(SPACE.plantings.length);
  });

  it('carries what the database said back, where it said no', async () => {
    const call: CreateGardenCall = () => Promise.resolve({ error: { message: 'no such crop' } });

    expect(await writeGarden(call, GARDEN)).toStrictEqual({
      kind: 'not-written',
      reason: 'no such crop',
    });
  });

  it('answers rather than throwing when the request never gets there', async () => {
    const call: CreateGardenCall = () => Promise.reject(new Error('the network is not there'));

    expect(await writeGarden(call, GARDEN)).toStrictEqual({
      kind: 'not-written',
      reason: 'the network is not there',
    });
  });

  it('answers rather than throwing when the garden cannot be described at all', async () => {
    const call: CreateGardenCall = () => Promise.resolve({ error: null });

    // A crop with no curated record behind it, which the document cannot be
    // built from. It is a defect rather than something a gardener can cause,
    // and it still must not reach the flow as an exception.
    const outcome = await writeGarden(call, { ...GARDEN, crops: new Map() });

    expect(outcome.kind).toBe('not-written');
  });
});

/** A write that says it happened, for the ordering tests below. */
const WROTE: GardenWriteOutcome = { kind: 'written' };

describe('finishGarden', () => {
  it('writes the device first and the database second', async () => {
    const order: string[] = [];

    const outcome = await finishGarden({
      plant: () => {
        order.push('device');
        return Promise.resolve();
      },
      publish: () => {
        order.push('database');
        return Promise.resolve(WROTE);
      },
    });

    expect(order).toStrictEqual(['device', 'database']);
    expect(outcome).toStrictEqual({ kind: 'finished', write: WROTE });
  });

  it('finishes even when the database write did not happen', async () => {
    const outcome = await finishGarden({
      plant: () => Promise.resolve(),
      publish: () => Promise.resolve({ kind: 'not-written', reason: 'the network is not there' }),
    });

    expect(outcome.kind).toBe('finished');
  });

  it('fails, and reaches no database at all, when the device write did not happen', async () => {
    let asked = false;

    const outcome = await finishGarden({
      plant: () => Promise.reject(new Error('storage is full')),
      publish: () => {
        asked = true;
        return Promise.resolve(WROTE);
      },
    });

    expect(outcome).toStrictEqual({ kind: 'failed', reason: 'storage is full' });
    expect(asked).toBe(false);
  });
});
