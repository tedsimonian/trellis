import type { CalendarDay, HeldNote, Task, UnitPreferences } from '@trellis/domain';

import { deviceDateOf, instantOn } from '../model/calendar';
import { jobsOn } from '../day/day';
import { dayOf, type Season } from '../model/season';
import type { AnswerLog } from '../model/answer-log';
import { useRecord } from '../record/provider';
import { useClock } from '../device/use-clock';
import { useSeason } from '../store/season';
import { gardenOf, spaceNamed, type Garden } from './garden';
import { plantDetail, type PlantDetail } from './plant';

export interface PlantHandle {
  readonly reading: boolean;
  readonly plant: PlantDetail | null;
  readonly at: Date;
}

function heldOn(season: Season, shown: CalendarDay): readonly HeldNote[] {
  return dayOf(season, shown)?.held ?? [];
}

function tasksIn(jobs: readonly Task[], spaceId: string): readonly Task[] {
  return jobs.filter((task) => task.garden_space_id === spaceId);
}

function detailOf(
  garden: Garden,
  plantingId: string,
  context: {
    readonly spaceId: string;
    readonly season: Season;
    readonly shown: CalendarDay;
    readonly at: Date;
    readonly units: UnitPreferences;
    readonly log: AnswerLog;
  },
): PlantDetail | null {
  const space = spaceNamed(garden, context.spaceId);
  if (space === null) return null;
  const jobs = jobsOn({
    season: context.season,
    date: context.shown,
    today: context.shown,
    at: context.at,
    units: context.units,
    log: context.log,
  });
  return plantDetail(space, garden, plantingId, tasksIn(jobs, space.id), {
    shown: context.shown,
    held: heldOn(context.season, context.shown),
    units: context.units,
  });
}

export function usePlant(spaceId: string, plantingId: string, units: UnitPreferences): PlantHandle {
  const season = useSeason();
  const garden = gardenOf(season);
  const clock = useClock();
  const shown = deviceDateOf(clock);
  const log = useRecord().log;
  const at = instantOn(shown, clock);

  const plant =
    log === null ? null : detailOf(garden, plantingId, { spaceId, season, shown, at, units, log });

  return { reading: log === null, plant, at };
}
