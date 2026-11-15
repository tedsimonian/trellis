import assert from 'node:assert/strict';
import { test } from 'node:test';

import { indexCropsBySlug } from '@trellis/crop-schema';
import { calendarDay, fromDayOfYear, parseIsoDate } from '@trellis/domain';
import { loadGuardedCell, loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import { sowingOutlookFor } from '@trellis/task-engine';

const FIRST_DAY = calendarDay('2027-03-01');
const APRIL_19 = parseIsoDate('2027-04-19');
const SOIL_WARMS_IN_JULY = 190;
const OUTDOORS = { exposure: 'outdoor' } as const;

const [bed] = await loadSpaceFiles(['fixtures/minneapolis-raised-bed.yaml']);
assert.ok(bed);
const { cell } = await loadGuardedCell(bed, FIRST_DAY);
const crops = indexCropsBySlug(await loadValidatedCrops());
const lateCell = { ...cell, soil_temp_10c_day_of_year: SOIL_WARMS_IN_JULY };

await test('sweet corn is not offered when the soil warms after its sowing window closes', () => {
  const corn = crops.get('sweetcorn');
  assert.ok(corn);
  assert.notEqual(sowingOutlookFor(corn, cell, APRIL_19, OUTDOORS).kind, 'soil_warms_too_late');
  assert.deepEqual(sowingOutlookFor(corn, lateCell, APRIL_19, OUTDOORS), {
    kind: 'soil_warms_too_late',
    warms_on: fromDayOfYear(2027, SOIL_WARMS_IN_JULY),
  });
});

await test('a crop that germinates in cool soil keeps its window when the soil warms late', () => {
  const lettuce = crops.get('lettuce');
  assert.ok(lettuce);
  assert.equal(sowingOutlookFor(lettuce, lateCell, APRIL_19, OUTDOORS).kind, 'available');
});
