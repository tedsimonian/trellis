import type { PlantingStatus } from '@trellis/domain';

import { calendarDayAndShortMonth } from '../model/calendar';
import { ANSWERED_LABELS, capitalised } from '../day/copy';
import type { Answer } from '../model/job-answer';
import { growingLeft } from '../season/copy';

export const DIARY_TITLE = 'Diary';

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

export const NOTHING_FILED = 'Nothing here yet. What you do this season shows up here.';

export const CHANGED_LABEL = 'What changed';

export const FIRST_OF_THE_YEAR = 'First of the year';

export const SECOND_SOWING = 'Second sowing';

export function nothingCameOf(cropName: string): string {
  return `The ${cropName} didn't produce anything`;
}

const SEASON_ENDED_FIRST = 'The season ended before it was ready.';

export function nothingCameOfNote(sownOn: string | null): string {
  if (sownOn === null) return SEASON_ENDED_FIRST;
  return `Planted on ${calendarDayAndShortMonth(sownOn)}. The season ended before it was ready.`;
}

export const STOPPED_ASKING_FOR_TASKS = 'I stopped giving you tasks for it.';

export function saidEndingHeadline(status: PlantingStatus, cropName: string): string | null {
  if (status === 'failed') return `The ${cropName} didn't make it`;
  if (status === 'removed') return `Pulled out the ${cropName}`;
  if (status === 'harvested') return `Finished with the ${cropName}`;
  return null;
}

export function saidEndingNote(status: PlantingStatus, placeName: string): string {
  if (status === 'failed') return 'You told me it died.';
  if (status === 'removed') return `You pulled it out of ${placeName}.`;
  return 'You told me it was finished.';
}

export function saidEndingChange(status: PlantingStatus): string | null {
  return status === 'harvested' ? null : STOPPED_ASKING_FOR_TASKS;
}

export function endedUnseenNote(lastClearNight: string): string {
  return `It ended some time after ${calendarDayAndShortMonth(lastClearNight)}. That's the last clear night I knew of.`;
}

export function sowingTimeRanOut(cropName: string): string {
  return `Too late to sow the ${cropName}`;
}

export function sowingTimeRanOutNote(on: string): string {
  return `The last sowing day was ${calendarDayAndShortMonth(on)}, and it wasn't sown.`;
}

export const STOPPED_PLANNING_A_SOWING = 'I stopped planning a sowing for it.';

export function addedBoughtPlant(cropName: string): string {
  return `Added the ${cropName}`;
}

export const WILL_BUY_A_YOUNG_PLANT = "You'll buy a young plant.";

export function choseItAnyway(cropName: string): string {
  return `Chose the ${cropName} anyway`;
}

const IN_THE_PLAN_ALL_THE_SAME = "It's in your plan, but it may not do well.";

export function choseItAnywayNote(reason: string): string {
  return `${reason} ${IN_THE_PLAN_ALL_THE_SAME}`;
}

export const PLANNED_IT_ANYWAY = 'I planned it anyway.';

export const CHANGE_ANSWER = 'Change answer';

export const CHANGE_YOUR_ANSWER = 'Change your answer';

export const KEEP_THIS_ANSWER = 'Keep this answer';

export const ANSWER_CHANGED = 'Answer changed';

export const CHANGED_TO: Readonly<Record<'not-today' | 'declined', string>> = {
  'not-today': ANSWERED_LABELS['not-today'],
  declined: ANSWERED_LABELS.declined,
};

export const CHANGED_TO_HINT: Readonly<Record<'not-today' | 'declined', string>> = {
  'not-today': 'Ask me again tomorrow',
  declined: 'Skip this one',
};

const ASKED_AGAIN = " I'll ask again later.";

export function answerChangedNote(headline: string, answer: Answer): string {
  const after = answer === 'not-today' ? ASKED_AGAIN : '';
  return `You changed "${headline}" from Done to ${ANSWERED_LABELS[answer]}.${after}`;
}
