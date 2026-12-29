import { climateCellKey } from '@trellis/climate/pure';
import type { TrellisEnv } from '@trellis/config';
import { addDays, calendarDay, formatIsoDate, parseIsoDate } from '@trellis/domain';
import {
  type ColdNight,
  coldNightsOver,
  type DayPage,
  type GardenPlace,
  type PlaceClimate,
  placeOf,
  planDayPage,
  type StoredGarden,
  type WithheldPlanting,
} from '@trellis/journal-tasks';

import type { EngineClient } from '../supabase.js';
import type { DuePage } from './journal-due.js';
import { placeClimateFor } from './journal-climate.js';
import {
  keepColdNights,
  type ReadCrops,
  readJournalCrops,
  readJournalGarden,
  writeJournalPage,
} from './journal-store.js';
import {
  forecastFor,
  type PlaceForecast,
  type TodaysWeather,
  todaysWeatherFor,
} from './journal-weather.js';

const DAYS_OF_UNANSWERED_JOBS_READ = 14;

const UNKNOWN_WEATHER: TodaysWeather = { word: null, temperatureC: null };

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

interface PageFacts {
  readonly crops: ReadCrops;
  readonly climate: PlaceClimate | null;
  readonly forecast: PlaceForecast | null;
  readonly weather: TodaysWeather;
  readonly problems: readonly string[];
}

async function readFacts({ run, page, garden, place }: PlannedPage): Promise<PageFacts> {
  const { client, settings, at } = run;
  const problems: string[] = [];
  const slugs = [...new Set(garden.plantings.map((planting) => planting.plant_id))];
  const [crops, climate, forecast, weather] = await Promise.all([
    readJournalCrops(client, slugs),
    orNothing('climate', placeClimateFor({ client, settings, place, at }), problems),
    orNothing('forecast', forecastFor(place, settings, at), problems),
    orNothing('weather', todaysWeatherFor(place, settings, page.today), problems),
  ]);
  return { crops, climate, forecast, weather: weather ?? UNKNOWN_WEATHER, problems };
}

/**
 * Stores the frosty nights the forecast has just closed, and reads back every one this place has
 * had since the garden's first plant.
 */
async function coldNightsSincePlanting(
  { run, page, garden, place }: PlannedPage,
  forecast: PlaceForecast | null,
): Promise<readonly ColdNight[]> {
  const [first] = garden.plantings.map((planting) => planting.added_on).sort();
  return keepColdNights(run.client, {
    cellKey: climateCellKey(place.latitude, place.longitude),
    nights: coldNightsOver(forecast?.pastDays ?? [], page.today),
    since: first ?? page.today,
  });
}

async function planAndWrite(planned: PlannedPage): Promise<WrittenPage> {
  const { run, page, garden, place } = planned;
  const { crops, climate, forecast, weather, problems } = await readFacts(planned);
  const cellKey = climateCellKey(place.latitude, place.longitude);
  const { today } = page;
  const day = planDayPage({
    garden,
    today,
    crops: crops.records,
    cellKey,
    climate,
    forecast: forecast?.ahead ?? null,
    coldNights: await coldNightsSincePlanting(planned, forecast),
  });
  const dayId = await writeJournalPage(run.client, page, {
    weather_word: weather.word,
    temperature_c: weather.temperatureC,
    checked_at: problems.length === 0 ? run.at.toISOString() : null,
    checked_place: cellKey,
    tasks: day.tasks,
  });
  const unreadable = crops.unreadable.map((slug) => `crop record: ${slug} did not parse`);
  return { ...page, dayId, ...outlineOf(day), problems: [...problems, ...unreadable] };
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
