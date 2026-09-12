import { climateCellKey, guardFrostDates, loadClimateCells } from '@trellis/climate';
import { CLIMATE_DIR, CROP_DIR } from '@trellis/config';
import { indexCropsBySlug, loadCropRecords } from '@trellis/crop-schema';
import {
  differenceInDays,
  formatIsoDate,
  parseIsoDate,
  type ClimateCell,
  type ForecastReading,
  type GardenSpace,
} from '@trellis/domain';
import { hardeningOffOpens, plantOutDate, type GenerationContext } from '@trellis/task-engine';
import { describe, expect, it } from 'vitest';

/**
 * The seam where the terrain guard and the scheduler meet.
 *
 * Neither package can prove this on its own and that is the point of testing it
 * here. `packages/climate` knows the frost dates in mountain terrain cannot be
 * trusted and pulls the planting window in; `packages/task-engine` counts
 * hardening off backwards from whatever planting-out date the cell it was handed
 * implies, and is deliberately blind to terrain. The guarantee a mountain
 * gardener actually depends on lives in the composition: that the cell reaching
 * the engine is the guarded one.
 *
 * `tools/simulate` is the only place in the repository that depends on both, and
 * it is the edge where a cell is read, so this is where the composition is
 * provable. `tools/simulate/src/cli.ts` performs it for real; this asserts what
 * it must produce.
 *
 * The failure being guarded against is concrete. Flagstaff's derived last spring
 * frost sits 34 days early. Hardening off is a fortnight, counted back from
 * planting out, so a gardener handed the measured date starts the run five weeks
 * before they should, finishes it in the middle of May with soft plants standing
 * ready, and puts them into open ground while frosts are still coming.
 */

/** Flagstaff, the one location in the validation set where the guard fires. */
const FLAGSTAFF = { latitude: 35.14, longitude: -111.67 } as const;

/** Minneapolis, where the derived dates agree with the published normals. */
const MINNEAPOLIS = { latitude: 44.98, longitude: -93.26 } as const;

/** The season these dates are computed for. Any year does; this one is the fixtures'. */
const SEASON = '2027-04-15';

/** A cell as `data/climate` records it, which is a measurement and never a plan. */
async function measuredCell(at: { latitude: number; longitude: number }): Promise<ClimateCell> {
  const cells = await loadClimateCells(CLIMATE_DIR);
  const cell = cells.get(climateCellKey(at.latitude, at.longitude));
  if (cell === undefined) throw new Error(`No committed climate cell for ${JSON.stringify(at)}.`);
  return cell;
}

/**
 * A context carrying nothing but a clock and a climate.
 *
 * Both date functions under test read only those two, so a space and a forecast
 * would be scenery. They are supplied as the empty shapes the type asks for.
 */
function contextFor(climate: ClimateCell): GenerationContext {
  return {
    at: parseIsoDate(SEASON),
    today: SEASON,
    units: { length: 'metric', temperature: 'celsius' },
    space: {} as unknown as GardenSpace,
    crops: new Map(),
    climate,
    forecast: {} as unknown as ForecastReading,
    forecastReach: 'reaches_today',
    minutesAWeek: null,
    openTasks: [],
    unanswered: [],
    releasedToday: 0,
    releasedThisWeek: 0,
  };
}

/** The two dates a transplanted crop's whole spring turns on. */
async function scheduleFor(
  climate: ClimateCell,
): Promise<{ readonly opens: string; readonly plantOut: string }> {
  const { records } = await loadCropRecords(CROP_DIR);
  const crop = indexCropsBySlug(records).get('cherry-tomato');
  if (crop === undefined) throw new Error('The cherry tomato record is missing.');
  const context = contextFor(climate);
  const opens = hardeningOffOpens(context, crop);
  const plantOut = plantOutDate(context, crop);
  if (opens === null || plantOut === null) throw new Error('The record publishes neither date.');
  return { opens: formatIsoDate(opens), plantOut: formatIsoDate(plantOut) };
}

describe('the cell the scheduler plans a mountain garden against', () => {
  it('is the guarded one, and the guarded one moves the whole run later', async () => {
    const measured = await measuredCell(FLAGSTAFF);
    const guarded = guardFrostDates(measured);

    expect(guarded.warning).not.toBeNull();

    const onMeasured = await scheduleFor(measured);
    const onGuarded = await scheduleFor(guarded.cell);

    expect(differenceInDays(parseIsoDate(onMeasured.opens), parseIsoDate(onGuarded.opens))).toBe(
      differenceInDays(parseIsoDate(onMeasured.plantOut), parseIsoDate(onGuarded.plantOut)),
    );
    expect(parseIsoDate(onGuarded.opens).getTime()).toBeGreaterThan(
      parseIsoDate(onMeasured.opens).getTime(),
    );
  });

  it('keeps the fortnight between the two dates whichever cell it plans against', async () => {
    // The margin widens the window; it does not stretch the crop record. The run
    // is fourteen days in both places because that is what the record says, and
    // what moved is where those fourteen days sit in the year.
    const measured = await measuredCell(FLAGSTAFF);
    const onMeasured = await scheduleFor(measured);
    const onGuarded = await scheduleFor(guardFrostDates(measured).cell);

    for (const dates of [onMeasured, onGuarded]) {
      expect(differenceInDays(parseIsoDate(dates.opens), parseIsoDate(dates.plantOut))).toBe(14);
    }
  });

  it('changes nothing where the frost dates can be trusted', async () => {
    // The guard is not a safety margin applied everywhere. At a lowland location
    // the derived dates agree with the published normals, so the cell passes
    // through untouched and the run opens on the date the archive measured.
    const measured = await measuredCell(MINNEAPOLIS);
    const guarded = guardFrostDates(measured);

    expect(guarded.warning).toBeNull();
    expect(await scheduleFor(guarded.cell)).toEqual(await scheduleFor(measured));
  });
});
