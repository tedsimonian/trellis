import { driftedArtefacts, formatArtefact } from '@trellis/artefacts';
import { formatIsoDate, fromDayOfYear, parseIsoDate } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { buildSeededSeason, generateAll } from './generate.js';
import { SEED } from './season.js';

/**
 * The whole replay, run once.
 *
 * It reads every crop record and applies the linter, so it is the slowest thing
 * in this file by a wide margin and every test below shares one run of it.
 */
const seeded = await buildSeededSeason();

describe('the replayed season', () => {
  it('opens on the recording, which is the part of the plan that is not an estimate', () => {
    const dates = seeded.season.days.map((day) => day.date);

    expect(dates.slice(0, seeded.forecast.days.length)).toStrictEqual(
      seeded.forecast.days.map((day) => day.date),
    );
  });

  it('carries on past the recording to the end of the growing season', () => {
    // The captain settled it on 13 August 2026: a plan reaches as far as the
    // words on it. The recording is a week and the sheet drawn from it is headed
    // "Your first season", so the pass runs to the median first autumn frost the
    // derived cell publishes.
    const dates = seeded.season.days.map((day) => day.date);
    const seasonEnd = formatIsoDate(
      fromDayOfYear(
        parseIsoDate(SEED.firstDay).getUTCFullYear(),
        seeded.climate.first_autumn_frost.p50_day_of_year,
      ),
    );

    expect(dates.length).toBeGreaterThan(seeded.forecast.days.length);
    expect(dates[dates.length - 1]).toBe(seasonEnd);
    expect(dates).toStrictEqual([...new Set(dates)]);
  });

  it('starts on the day the seed names, which is what the three files agree on', () => {
    expect(seeded.season.days[0]?.date).toBe(SEED.firstDay);
  });

  it('reads in the units this garden defaults to, from its own country', () => {
    expect(seeded.space.location.country).toBe('US');
    expect(seeded.season.units).toStrictEqual({ length: 'imperial', temperature: 'fahrenheit' });
  });

  it('releases work for the garden it was seeded with', () => {
    for (const day of seeded.season.days) {
      for (const candidate of day.released) {
        expect(candidate.garden_space_id).toBe(seeded.space.id);
      }
    }
  });

  it('never releases the same candidate twice', () => {
    const ids = seeded.season.days.flatMap((day) => day.released.map((task) => task.id));

    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('the forecast a day is planned against', () => {
  it('never opens a window in the past, which is what a stale forecast would do', () => {
    // The engine reads `forecast.days` as the days ahead of it. Replaying a
    // recording a day at a time has to shorten it each morning, or a later day
    // plans against weather that has already happened and warns about a run
    // that is over.
    for (const day of seeded.season.days) {
      const start = parseIsoDate(day.date);
      for (const candidate of day.released) {
        expect(candidate.window_start.getTime()).toBeGreaterThanOrEqual(start.getTime());
      }
    }
  });

  it('never releases a job whose window has already closed', () => {
    for (const day of seeded.season.days) {
      const start = parseIsoDate(day.date);
      for (const candidate of day.released) {
        expect(candidate.window_end.getTime()).toBeGreaterThan(start.getTime());
      }
    }
  });
});

describe('the generated artefact', () => {
  it('is the two files the app imports', async () => {
    expect((await generateAll()).map((artefact) => artefact.path)).toStrictEqual([
      'apps/app/src/generated/seeded-season.ts',
      'apps/app/src/generated/crop-catalogue.ts',
    ]);
  });

  it('carries the do-not-edit banner and names the command that rewrites it', async () => {
    for (const artefact of await generateAll()) {
      expect(artefact.contents).toContain('GENERATED FILE. DO NOT EDIT.');
      expect(artefact.contents).toContain('pnpm seed:generate');
    }
  });

  it('matches the copy committed to the repository', async () => {
    const artefacts = await Promise.all((await generateAll()).map(formatArtefact));

    expect(await driftedArtefacts(artefacts)).toStrictEqual([]);
  });
});
