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
    "One pending task on today's journal page. After it is answered, the next waiting task replaces it. With no signal, marks stay on the phone, and more tasks need a connection.",
  rules: {
    AnAnsweredTaskLeavesThePage:
      'A task you have answered leaves today. The page does not keep showing it.',
    OneTaskAtATime: "Today's page shows one pending task, or none.",
    NoDeadlock: 'A task is never stuck: until the day ends, something can always happen next.',
  },
  knownBreaks: {},
  leftOut: [
    'See more, How to, footnotes, and a photo taped to the task. FEATURE-MAP.md has them.',
    'The reason dialog after Not done, and a note or a photo with that answer.',
    'How a photo waits on the phone until the API has it. FEATURE-MAP.md says when it is sent.',
    'Removing a photo, which asks first. It changes no task or answer. FEATURE-MAP.md has it.',
    'Changing a past page, and the warning that later tasks may be redone.',
    'A live coach rewrite after an answer. The phones still hold marks locally.',
  ],
};

export const MODELS: readonly StateModel[] = [GARDENER_JOURNEY, JOURNAL_TASK];
