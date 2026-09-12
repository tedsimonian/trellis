import { describe, expect, it } from 'vitest';

import { SEEDED_SEASON } from '../generated/seeded-season';

import { storedSeasonFrom } from './season';

/**
 * What a season already written to a phone states about a container's size.
 *
 * **This is why a container keeps the band the gardener pressed.** The figure
 * beside it is a derivation, and a derivation changes: it changed on
 * 12 September 2026, when a band open at the bottom stopped being planned at its
 * top and started being planned at its middle. A season holding only the figure
 * would carry the old rule's answer for as long as the phone held it, and there
 * would be no honest way to correct it, because working out which band produced
 * a number is guessing provenance from a value.
 *
 * So the lift re-derives. A season written before a rule change is lifted rather
 * than thrown away, which is the choice the week the plan was built against
 * already takes, and a container somebody stated a figure for is left exactly as
 * it was, because there is no rule between that gardener and that figure.
 */
describe('a season on a phone states todays figures', () => {
  /** The one space of the seeded season, with its containers as this test says. */
  function seasonHolding(containers: readonly Record<string, unknown>[]): unknown {
    const [space] = SEEDED_SEASON.spaces;
    if (space === undefined) throw new Error('The seeded season names no space.');
    return { ...SEEDED_SEASON, spaces: [{ ...space, containers }] };
  }

  /** The containers of the lifted season, whatever it holds them as. */
  function containersOf(lifted: ReturnType<typeof storedSeasonFrom>) {
    const [space] = lifted.spaces;
    if (space === undefined) throw new Error('The lifted season names no space.');
    return space.containers;
  }

  it('works a banded container out again, so a rule that moved moves the phone', () => {
    // Ten centimetres is what `Under 10 cm` meant the morning before the rule
    // changed, and five is what it means now. Nothing here recognises the ten:
    // the band beside it is read, and the figure follows from it.
    const lifted = storedSeasonFrom(
      seasonHolding([
        {
          id: 'seed-tray',
          kind: 'seed_tray',
          label: 'a seed tray',
          depth_cm: 10,
          depth_band: 'under-10cm',
          quantity: 1,
        },
      ]),
    );

    expect(containersOf(lifted)[0]).toEqual({
      id: 'seed-tray',
      kind: 'seed_tray',
      label: 'a seed tray',
      depth_cm: 5,
      depth_band: 'under-10cm',
      quantity: 1,
    });
  });

  it('leaves a container somebody stated a figure for exactly as it was stored', () => {
    // Which is every container of the seeded season, and every garden in
    // `data/fixtures`. A figure nobody derived is the answer itself.
    const lifted = storedSeasonFrom(SEEDED_SEASON);
    const [space] = SEEDED_SEASON.spaces;
    if (space === undefined) throw new Error('The seeded season names no space.');

    expect(containersOf(lifted)).toEqual(space.containers);
  });

  it('works a bed of banded sides out again, volume and all', () => {
    // The volume is a derivation of three derivations, so a bed whose sides came
    // from bands has to move with them rather than keeping a figure multiplied
    // out under the rule that has gone.
    const lifted = storedSeasonFrom(
      seasonHolding([
        {
          id: 'back-raised-bed',
          kind: 'raised_bed',
          label: 'back raised bed',
          depth_cm: 45,
          depth_band: '30cm-60cm',
          length_cm: 100,
          length_band: 'under-1m',
          width_cm: 100,
          width_band: 'under-1m',
          volume_l: 450,
          growing_medium: 'raised_bed_mix',
          quantity: 1,
        },
      ]),
    );

    expect(containersOf(lifted)[0]).toMatchObject({
      depth_cm: 45,
      length_cm: 50,
      width_cm: 50,
      volume_l: 112.5,
    });
  });
});
