import { type ClimateCell } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import { zoneLine } from './copy';
import { cityOf, type AccountCity } from './city';
import { placeDetail } from './place';

/**
 * What the city screen states, held to the city behind it.
 *
 * The screen states two things since the captain's playtest of 3 September
 * 2026, so those two are the whole of what there is to prove here: the city is
 * the account's own answer rather than the garden's, and the zone is said in
 * the words the You tab already says it in. Nothing here checks a colour or a
 * step; `place-screen.test.tsx` does that.
 */

/**
 * The city a new bed is planned against, with a cell of this shape.
 *
 * The seeded season's own place, because nothing here reads the label.
 *
 * @param cell - Whatever the cell should say.
 * @returns The city.
 */
function cityWith(cell: Partial<ClimateCell>): AccountCity {
  const seeded = cityOf(loadSeason(), null);
  return { ...seeded, climate: { ...seeded.climate, ...cell } };
}

describe('the place a garden is in', () => {
  it('names the city off the account rather than off the climate cell', () => {
    const season = loadSeason();

    expect(placeDetail(cityOf(season, null)).where).toBe(season.spaces[0].location.label);
  });

  it('states the zone in the words the You tab already states it in', () => {
    const detail = placeDetail(cityWith({ hardiness_zone: '8b' }));

    expect(detail.zone).toBe(zoneLine('8b'));
  });
});
