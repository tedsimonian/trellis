import { title as journalTaskTitle } from '../models/journal-task/view.js';
import { title as journeyTitle } from '../models/gardener-journey/view.js';

export interface StateModel {
  readonly folder: string;
  readonly spec: string;
  readonly title: string;
  readonly about: string;
  readonly rules: Readonly<Record<string, string>>;
  readonly knownBreaks: Readonly<Record<string, string>>;
  readonly leftOut: readonly string[];
}

const GARDENER_JOURNEY: StateModel = {
  folder: 'gardener-journey',
  spec: 'GardenerJourney',
  title: journeyTitle,
  about:
    'Where a gardener lands, from the moment they open the journal until they reach today, the diary, a past page, or Settings. FEATURE-MAP.md shows every journal route. Sign-in is the cover, in flight.',
  rules: {
    OnlyTheCoverWhenSignedOut:
      'A signed-out gardener sees the cover, and no journal page behind it.',
    ASavedGardenOpensToday:
      'Today, the diary, a past page, and Settings open only when the phone holds a saved garden.',
    NoGardenStaysInSetup: 'Setup and loading run only while the phone holds no saved garden.',
    NoDeadlock: 'A gardener is never stuck: every screen has a way on.',
  },
  knownBreaks: {},
  leftOut: [
    'Every setup step, and every Settings page. FEATURE-MAP.md has them.',
    'Cover sign-in, which is in flight while Clerk is replaced.',
    'A garden coming back on a new phone, which waits on a session the product API will accept.',
    'The crash screen, and the blank moment while the phone reads what it stored.',
  ],
};

const JOURNAL_TASK: StateModel = {
  folder: 'journal-task',
  spec: 'JournalTask',
  title: journalTaskTitle,
  about:
    "The account writes each day's page, and the phone shows one task from it at a time. After a task is answered, the next waiting task replaces it. With no signal, the tasks already on the phone can still be answered, and the answers are sent when the signal returns.",
  rules: {
    AnAnsweredTaskLeavesThePage:
      'A task you have answered leaves today. The page does not keep showing it.',
    OneTaskAtATime: "Today's page shows one pending task, or none.",
    ATaskShowsOnlyOnItsOwnDay:
      "A task shows only on the day it was written for, so an old frost task is never shown as tonight's.",
    DoneMeansAWrittenPage:
      "Today's written tasks are called done only when a page was written for today and every task on it was answered.",
    NoDeadlock: 'A task is never stuck: until the day ends, something can always happen next.',
  },
  knownBreaks: {},
  leftOut: [
    'See more, How to, footnotes, and a photo taped to the task. FEATURE-MAP.md has them.',
    'The reason dialog after Not done, and a note or a photo with that answer.',
    'Changing a past page, and the warning that later tasks may be redone.',
    'The account rewriting later tasks after an answer.',
    'Two accounts on one phone. Each keeps its own page and its own unsent answers.',
  ],
};

export const MODELS: readonly StateModel[] = [GARDENER_JOURNEY, JOURNAL_TASK];
