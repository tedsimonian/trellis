import assert from 'node:assert/strict';
import { test } from 'node:test';

import { loadClimateCells } from '@trellis/climate';
import { offerFor, startingRoutesFor } from '@trellis/task-engine';

import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import { routesAfterPicks, startPlanFor, type RouteJudgement } from './starting-route';

const SEOUL = '37.57,126.98';
const MIDWINTER = new Date(Date.UTC(2027, 0, 10));
const CATALOGUE = Object.values(CROP_CATALOGUE);
const MINNEAPOLIS = '44.98,-93.26';
const LATE_MAY = new Date(Date.UTC(2027, 4, 20));
const MINNEAPOLIS_WARM_NIGHTS_DAY_OF_YEAR = 155;
const MINNEAPOLIS_WARM_NIGHTS = new Date(Date.UTC(2027, 0, MINNEAPOLIS_WARM_NIGHTS_DAY_OF_YEAR));

async function judgementOn(at: Date): Promise<RouteJudgement> {
  const climate = (await loadClimateCells()).get(SEOUL);
  assert.ok(climate !== undefined);
  return { climate, place: { exposure: 'outdoor' }, at, soilTemperatureC: null };
}

function storedRoute(slug: string, judgement: RouteJudgement): string | null {
  const [answer] = routesAfterPicks({
    current: [],
    picks: [slug],
    catalogue: CATALOGUE,
    judgement,
  });
  return answer?.route ?? null;
}

void test('a crop sown both ways shows the indoor start onboarding stores, from the day it opens', async () => {
  const judgement = await judgementOn(MIDWINTER);
  const broccoli = CROP_CATALOGUE['broccoli'];
  assert.ok(broccoli !== undefined);
  const indoors = offerFor(startingRoutesFor({ crop: broccoli, ...judgement }), 'under_cover');

  assert.deepEqual(startPlanFor(broccoli, judgement), {
    route: 'under_cover',
    opens: indoors.opens,
  });
  assert.equal(storedRoute('broccoli', judgement), 'under_cover');
});

void test('every row says the route onboarding then stores for that crop', async () => {
  for (const month of [0, 2, 4, 6, 8]) {
    const judgement = await judgementOn(new Date(Date.UTC(2027, month, 10)));
    for (const crop of CATALOGUE) {
      const plan = startPlanFor(crop, judgement);
      if (plan === null) continue;
      assert.equal(plan.route, storedRoute(crop.slug, judgement), crop.slug);
    }
  }
});

void test('bought plants for unheated glass go in on the day its nights are usually warm', async () => {
  const climate = (await loadClimateCells()).get(MINNEAPOLIS);
  const tomato = CROP_CATALOGUE['cherry-tomato'];
  assert.ok(climate !== undefined && tomato !== undefined);
  const plan = startPlanFor(tomato, {
    climate,
    place: { exposure: 'greenhouse', greenhouse: { heating: 'none' } },
    at: LATE_MAY,
    soilTemperatureC: null,
  });
  assert.deepEqual(plan, { route: 'bought_plants', opens: MINNEAPOLIS_WARM_NIGHTS });
});
