import { climateCellKey } from '@trellis/climate/pure';
import type { TrellisEnv } from '@trellis/config';
import { addDays, calendarDay, formatIsoDate, parseIsoDate } from '@trellis/domain';
import {
  type DayPage,
  type GardenPlace,
  placeOf,
  planDayPage,
  type StoredGarden,
  type WithheldPlanting,
} from '@trellis/journal-tasks';

import type { EngineClient } from '../supabase.js';
import type { DuePage } from './journal-due.js';
import { placeClimateFor } from './journal-climate.js';
import { readJournalCrops, readJournalGarden, writeJournalPage } from './journal-store.js';
import { forecastFor, todaysWeatherFor } from './journal-weather.js';

const DAYS_OF_UNANSWERED_JOBS_READ = 14;

export interface JournalRun {
  readonly client: EngineClient;
  readonly settings: TrellisEnv;
  readonly at: Date;
}

export interface WrittenPage extends DuePage {
  readonly dayId: string;
  readonly asked: readonly string[];
  readonly takenOff: readonly string[];
  readonly withheld: readonly WithheldPlanting[];
  readonly problems: readonly string[];
}

/** Gives null for a read that failed and records why, so the page is still written without it. */
async function orNothing<Read>(
  what: string,
  reading: Promise<Read>,
  problems: string[],
): Promise<Read | null> {
  try {
    return await reading;
  } catch (error) {
    problems.push(`${what}: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}

async function readGarden({ client }: JournalRun, page: DuePage): Promise<StoredGarden | null> {
  const oldest = addDays(parseIsoDate(page.today), -DAYS_OF_UNANSWERED_JOBS_READ);
  return readJournalGarden(client, page.personId, calendarDay(formatIsoDate(oldest)));
}

interface PlannedPage {
  readonly run: JournalRun;
  readonly page: DuePage;
  readonly garden: StoredGarden;
  readonly place: GardenPlace;
}

async function planAndWrite({ run, page, garden, place }: PlannedPage): Promise<WrittenPage> {
  const { client, settings, at } = run;
  const problems: string[] = [];
  const slugs = [...new Set(garden.plantings.map((planting) => planting.plant_id))];
  const [crops, climate, forecast, weather] = await Promise.all([
    readJournalCrops(client, slugs),
    orNothing('climate', placeClimateFor({ client, settings, place, at }), problems),
    orNothing('forecast', forecastFor(place, settings, at), problems),
    orNothing('weather', todaysWeatherFor(place, settings, page.today), problems),
  ]);
  const cellKey = climateCellKey(place.latitude, place.longitude);
  const planned = planDayPage({
    garden,
    today: page.today,
    crops: crops.records,
    cellKey,
    climate,
    forecast,
  });
  const dayId = await writeJournalPage(client, page, {
    weather_word: weather?.word ?? null,
    temperature_c: weather?.temperatureC ?? null,
    checked_at: problems.length === 0 ? at.toISOString() : null,
    checked_place: cellKey,
    tasks: planned.tasks,
  });
  const unreadable = crops.unreadable.map((slug) => `crop record: ${slug} did not parse`);
  return { ...page, dayId, ...outlineOf(planned), problems: [...problems, ...unreadable] };
}

function outlineOf({
  tasks,
  withheld,
}: DayPage): Pick<WrittenPage, 'asked' | 'takenOff' | 'withheld'> {
  return {
    asked: tasks.filter((task) => task.withdrawn_reason === null).map((task) => task.wording),
    takenOff: tasks
      .filter((task) => task.withdrawn_reason !== null)
      .map((task) => `${task.wording}: ${String(task.withdrawn_reason)}`),
    withheld,
  };
}

/**
 * Writes one gardener's page for the day, or brings it up to date. A second run on the same day
 * updates the same rows and leaves every answered one as the gardener left it.
 *
 * @returns null when the person is gone or has not said where the garden is
 */
export async function writePageFor(run: JournalRun, page: DuePage): Promise<WrittenPage | null> {
  const garden = await readGarden(run, page);
  if (garden === null) return null;
  const place = placeOf(garden);
  return place === null ? null : planAndWrite({ run, page, garden, place });
}
