import { climateCellKey, loadClimateCells } from '@trellis/climate';
import { CROP_DIR } from '@trellis/config';
import { indexCropsBySlug, loadCropRecords } from '@trellis/crop-schema';
import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  lastUsableDate,
  readForecast,
  type ClimateCell,
  type ForecastReading,
  type FrostAnsweredDay,
  type Task,
  type TaskCandidate,
  type UnitPreferences,
} from '@trellis/domain';
import { generateCandidates } from '@trellis/task-engine';
import { describe, expect, it } from 'vitest';

import { space, task } from '../pipeline/fixtures.test-helper.js';
import { calendarDayIn } from '../timezone.js';
import { composeFrostInterrupt } from './interrupt.js';

/**
 * One night for the card and the push, at every offset a garden can sit at.
 *
 * A frost warning reaches the gardener twice, as a card the pass writes and as
 * the one push allowed to break through, and the two must name the same night.
 * Nothing tied them together until 29 August 2026: the generator dated the card
 * from the window it wrote, and the interrupt walked the forecast for its first
 * protective row, which is not a statement about any card at all. Both sides
 * read `lastUsableDate` of the card now, which is the reading
 * `weather-supersession.ts` had already settled on.
 *
 * The pass is an evening one, because `trellis/forecast.changed` fires at
 * whatever instant the forecast moves and that is where a reading taken off the
 * pass instant used to come apart from a reading taken off the garden's own
 * day. Nothing here reads the machine's own zone: each offset is a real
 * timezone that holds it all year, and the pass instant is placed against it by
 * hand.
 */

/** Milliseconds in one hour, for placing a pass instant at a stated UTC offset. */
const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

/**
 * The offsets a garden's own day is read at, each as a zone that never moves.
 *
 * Minus eight and plus fourteen are the two ends of the range any garden can
 * sit in, UTC+0 is where the pass instant and the garden's day coincide, and
 * every one of these zones holds its offset through April, so the arithmetic
 * below states the whole of the relationship.
 */
const ZONES: readonly { readonly zone: string; readonly offsetHours: number }[] = [
  { zone: 'Pacific/Pitcairn', offsetHours: -8 },
  { zone: 'America/Phoenix', offsetHours: -7 },
  { zone: 'UTC', offsetHours: 0 },
  { zone: 'Asia/Karachi', offsetHours: 5 },
  { zone: 'Asia/Seoul', offsetHours: 9 },
  { zone: 'Pacific/Kiritimati', offsetHours: 14 },
];

/** The garden's own day every pass here runs on. */
const PASS_DAY = '2027-04-15';

/** The night a card raised by an earlier pass is about, two nights further out. */
const LATER_NIGHT = '2027-04-17';

/** Tonight's low, and the later night's, which are far enough apart to tell apart. */
const TONIGHT_LOW_C = -1;
const LATER_LOW_C = -6;

/** The gardener reading the scale the figures are stored in. */
const CELSIUS: UnitPreferences = { length: 'metric', temperature: 'celsius' };

/** Eight in the garden's own evening, which is when a forecast change reaches it. */
function eveningPassAt(offsetHours: number): Date {
  return new Date(Date.parse(`${PASS_DAY}T20:00:00Z`) - offsetHours * MILLISECONDS_PER_HOUR);
}

/** One forecast day, frostless unless a test says otherwise. */
function day(date: string, overrides: Partial<FrostAnsweredDay> = {}): FrostAnsweredDay {
  return {
    date,
    temperature_min_c: 7,
    temperature_max_c: 15,
    precipitation_mm: 0,
    precipitation_probability: 0,
    soil_temperature_c: 11,
    sunshine_fraction: 0,
    wind_speed_max_kmh: null,
    reference_evapotranspiration_mm: null,
    frost_probability: 0,
    frost_band: 'none',
    temperature_min_source: 'multi_model_median',
    temperature_max_source: 'multi_model_median',
    frost_probability_resolution: 'multi_model',
    frost_member_count: 4,
    ...overrides,
  };
}

/** A hard frost, which is the band that earns the one breakthrough. */
function hardFrost(minimumC: number): Partial<FrostAnsweredDay> {
  return { frost_probability: 0.75, frost_band: 'high', temperature_min_c: minimumC };
}

/**
 * The one forecast every offset is put to: a frost tonight and another on Saturday.
 *
 * Two protective nights with a mild night between them, so the first row in the
 * forecast and the night a stale card is about are different rows carrying
 * different lows. A push that names one and claims the other says so in the
 * figure it states.
 */
function forecast(zone: string): ForecastReading {
  return readForecast({
    cell_key: '44.98_-93.26',
    latitude: 44.98,
    longitude: -93.26,
    timezone: zone,
    issued_at: `${PASS_DAY}T00:00:00.000Z`,
    provenance: 'Test fixture.',
    days: [
      day(PASS_DAY, hardFrost(TONIGHT_LOW_C)),
      day('2027-04-16'),
      day(LATER_NIGHT, hardFrost(LATER_LOW_C)),
      day('2027-04-18'),
      day('2027-04-19'),
      day('2027-04-20'),
      day('2027-04-21'),
    ],
  });
}

/** The catalogue and the measured cell, read once for the file. */
let world: Promise<{ crops: ReadonlyMap<string, CropRecord>; climate: ClimateCell }> | null = null;

/** The curated records and the garden's own climate cell, both as committed. */
async function realWorld(): Promise<{
  crops: ReadonlyMap<string, CropRecord>;
  climate: ClimateCell;
}> {
  world ??= (async () => {
    const { records } = await loadCropRecords(CROP_DIR);
    const cells = await loadClimateCells();
    const climate = cells.get(climateCellKey(44.98, -93.26));
    if (climate === undefined) throw new Error('No climate cell for the fixture garden.');
    return { crops: indexCropsBySlug(records), climate };
  })();
  return world;
}

/** What the generator proposes for this garden at one offset, on the evening pass. */
async function frostCandidateAt(zone: string, offsetHours: number): Promise<TaskCandidate> {
  const { crops, climate } = await realWorld();
  const at = eveningPassAt(offsetHours);
  const { candidates } = generateCandidates({
    at,
    today: calendarDayIn(zone, at),
    units: CELSIUS,
    space: space(),
    crops,
    climate,
    forecast: forecast(zone),
    forecastReach: 'reaches_today',
    minutesAWeek: null,
    openTasks: [],
    unanswered: [],
    releasedToday: 0,
    releasedThisWeek: 0,
  });
  const frost = candidates.find((candidate) => candidate.family === 'frost.protect');
  if (frost === undefined) throw new Error(`The generator proposed no frost card at ${zone}.`);
  return frost;
}

/** One promoted card, carrying the window and the urgency the candidate was given. */
function promoted(candidate: TaskCandidate, id: string): Task {
  return task({
    id,
    template_id: candidate.template_id,
    headline: 'Cover the tomatoes',
    urgency: candidate.urgency,
    window_start: candidate.window_start,
    window_end: candidate.window_end,
  });
}

/** The card an earlier pass raised about Saturday, still standing this evening. */
function cardAboutTheLaterNight(): Task {
  return task({
    id: 'task-saturday',
    template_id: 'frost.protect.cover',
    headline: 'Cover the tomatoes',
    urgency: 5,
    window_start: new Date('2027-04-14T00:00:00Z'),
    window_end: new Date('2027-04-18T00:00:00Z'),
  });
}

describe('a frost warning reaching the gardener twice', () => {
  for (const { zone, offsetHours } of ZONES) {
    const label = `UTC${offsetHours >= 0 ? '+' : ''}${String(offsetHours)}`;

    it(`is one night on the card and on the push at ${label}`, async () => {
      // The ordinary case, and the control for the two below: the pass raised a
      // card about tonight and the push names tonight, stating tonight's own low.
      const at = eveningPassAt(offsetHours);
      expect(calendarDayIn(zone, at)).toBe(PASS_DAY);

      const candidate = await frostCandidateAt(zone, offsetHours);
      const card = promoted(candidate, 'task-tonight');
      const message = composeFrostInterrupt({
        tasks: [card],
        forecast: forecast(zone),
        at,
        units: CELSIUS,
      });

      expect(lastUsableDate(card)).toBe(PASS_DAY);
      expect(message?.title).toBe(`Frost tonight, low of ${String(TONIGHT_LOW_C)}°C`);
      expect(message?.taskIds).toEqual(['task-tonight']);
    });

    it(`holds its breakthrough for a card about a later night at ${label}`, () => {
      // The pass proposed a replacement for tonight and it never landed, which
      // is what `supersessionsHonoured` leaves behind rather than filing
      // nothing at all. Read off the forecast, the push woke the gardener about
      // tonight, stated tonight's low over a headline about Saturday, and spent
      // this card's one claim doing it, so Saturday itself went by in silence.
      const message = composeFrostInterrupt({
        tasks: [cardAboutTheLaterNight()],
        forecast: forecast(zone),
        at: eveningPassAt(offsetHours),
        units: CELSIUS,
      });

      expect(lastUsableDate(cardAboutTheLaterNight())).toBe(LATER_NIGHT);
      expect(message).toBeNull();
    });

    it(`claims only the cards about the night it names at ${label}`, async () => {
      // One claim per task, granted once. A card about Saturday swept up by
      // tonight's warning is a card that can never break through on Saturday.
      const candidate = await frostCandidateAt(zone, offsetHours);
      const message = composeFrostInterrupt({
        tasks: [promoted(candidate, 'task-tonight'), cardAboutTheLaterNight()],
        forecast: forecast(zone),
        at: eveningPassAt(offsetHours),
        units: CELSIUS,
      });

      expect(message?.title).toBe(`Frost tonight, low of ${String(TONIGHT_LOW_C)}°C`);
      expect(message?.taskIds).toEqual(['task-tonight']);
    });
  }
});
