import type { CalendarDay, HeldNote, Task, UnitPreferences } from '@trellis/domain';

import { deviceDateOf, instantOn } from '../model/calendar';
import { jobsOn } from '../day/day';
import { dayOf, type Season } from '../model/season';
import type { AnswerLog } from '../model/answer-log';
import { useRecord } from '../store/answers';
import { useClock } from '../device/use-clock';
import { useSeason } from '../store/season';
import { jobKey } from '../model/job-key';
import { gardenOf, spaceNamed, type Garden } from './garden';
import { plantDetail, type PlantDetail } from './plant';
import { doneJobsFor, readyAbout } from '../model/planting-jobs';
import { comingUpFor, tooLateNoticeFor } from './upcoming';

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
  const asking = tasksIn(jobs, space.id);
  const askingKeys = new Set(asking.map(jobKey));
  return plantDetail(space, garden, plantingId, asking, {
    shown: context.shown,
    held: heldOn(context.season, context.shown),
    units: context.units,
    comingUp: comingUpFor(context.season, context.shown, plantingId, askingKeys, context.units),
    tooLateNotice: tooLateNoticeFor(
      context.season,
      context.shown,
      plantingId,
      askingKeys,
      context.units,
    ),
    done: doneJobsFor(context.season, context.log, plantingId),
    readyAbout: readyAbout(context.season, plantingId, context.shown),
  });
}

export function usePlant(spaceId: string, plantingId: string, units: UnitPreferences): PlantHandle {
  const season = useSeason();
  const garden = gardenOf(season);
  const clock = useClock();
  const shown = deviceDateOf(clock);
  const log = useRecord().shown;
  const at = instantOn(shown, clock);

  const plant =
    log === null ? null : detailOf(garden, plantingId, { spaceId, season, shown, at, units, log });

  return { reading: log === null, plant, at };
}
