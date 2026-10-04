import type { PlantingStatus } from '@trellis/domain';

import { dayAndShortMonth } from '../model/calendar';
import { capitalised } from '../day/copy';
import { growingLeft } from '../season/copy';

export const DIARY_TITLE = 'The diary';

export function seasonProgressLine(daysLeft: number): string {
  return `${capitalised(growingLeft(daysLeft))}.`;
}

export type ChapterPlacing = 'behind' | 'current' | 'ahead';

const NOTHING_YET = 'Nothing yet';

export function chapterCount(count: number, placing: ChapterPlacing): string {
  if (placing === 'behind') return count === 1 ? '1 entry' : `${count} entries`;
  if (placing === 'ahead' && count === 0) return NOTHING_YET;
  return `${count} so far`;
}

export function openMonthLabel(month: string): string {
  return `Open ${month}`;
}

export const TODAY_LABEL = 'Today';

export const NOTHING_WRITTEN = 'Nothing written yet.';

export const NOTHING_FILED = 'Nothing is filed yet. The season files itself here as it happens.';

export const CHANGED_LABEL = 'What we changed';

export const FIRST_OF_THE_YEAR = 'First of the year';

export function nothingCameOf(cropName: string): string {
  return `Nothing came of the ${cropName}`;
}

const SEASON_ENDED_FIRST = 'The season ended before there was anything to pick.';

export function nothingCameOfNote(sownOn: string | null): string {
  if (sownOn === null) return SEASON_ENDED_FIRST;
  return `It went in on ${dayAndShortMonth(sownOn)} and the season ended before there was anything to pick.`;
}

export const STOPPED_ASKING_FOR_TASKS = 'I stopped asking for tasks for it.';

export function saidEndingHeadline(status: PlantingStatus, cropName: string): string | null {
  if (status === 'failed') return `The ${cropName} did not make it`;
  if (status === 'removed') return `Pulled out the ${cropName}`;
  if (status === 'harvested') return `Finished with the ${cropName}`;
  return null;
}

export function saidEndingNote(status: PlantingStatus, placeName: string): string {
  if (status === 'failed') return 'You told me it died.';
  if (status === 'removed') return `You pulled it out of ${placeName}.`;
  return 'You told me it was finished.';
}

export function endedUnseenNote(lastClearNight: string): string {
  return `It ended while you were away, some time after ${dayAndShortMonth(lastClearNight)}. That's the last clear night I knew of.`;
}

export const STOPPED_PLANNING_WORK = 'We stopped planning work for it.';

export function sowingTimeRanOut(cropName: string): string {
  return `Sowing time ran out for the ${cropName}`;
}

export function sowingTimeRanOutNote(on: string): string {
  return `The last day it could have gone in was ${dayAndShortMonth(on)}, and it was still to plant.`;
}

export const STOPPED_PLANNING_A_SOWING = 'We stopped planning a sowing for it.';

export function choseItAnyway(cropName: string): string {
  return `Chose the ${cropName} anyway`;
}

const IN_THE_PLAN_ALL_THE_SAME = 'It is in the plan all the same, and it may come to nothing.';

export function choseItAnywayNote(reason: string): string {
  return `${reason} ${IN_THE_PLAN_ALL_THE_SAME}`;
}

export const PLANNED_IT_ANYWAY = 'We planned it anyway.';
