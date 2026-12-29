export interface JournalTask {
  readonly life: string;
  readonly moreWaiting: boolean;
  readonly online: boolean;
}

const LIFE_LABELS: Readonly<Record<string, string>> = {
  pending: "One pending task on today's page",
  didIt: 'Did it',
  notDone: 'Not done',
  writtenDone: 'The written tasks for today are done',
  asking: 'Asking the account for today, with nothing written on the page',
  notWritten: 'Nothing is written for today yet',
  couldNotLoad: "Today's tasks could not be loaded",
};

const LIFE_GROUPS: Readonly<Record<string, string>> = {
  pending: 'waiting',
  didIt: 'answered',
  notDone: 'answered',
  writtenDone: 'over',
  asking: 'empty',
  notWritten: 'empty',
  couldNotLoad: 'empty',
};

const STEP_LABELS: Readonly<Record<string, string>> = {
  YouMarkDidIt: 'you mark Did it',
  YouMarkNotDone: 'you mark Not done',
  TheNextTaskReplacesIt: 'the next task replaces it',
  ThePageIsWrittenDone: 'no task remains',
  TodaysPageArrives: "today's page arrives",
  NoPageIsWrittenYet: 'the account has no page for today yet',
  TheAccountDoesNotAnswer: 'no signal, or no answer',
  TheSignalGoes: 'the signal goes',
  ThePhoneAsksAgain: 'the signal returns, or the phone asks again',
  ANewDayComes: 'a new day comes',
};

export const title = "How a task on today's page moves";

export const colors = { waiting: 'blue', answered: 'teal', over: 'tan', empty: 'yellow' };

export const state = (task: JournalTask): string => LIFE_LABELS[task.life] ?? task.life;

export const group = (task: JournalTask): string | undefined => LIFE_GROUPS[task.life];

export const step = (action: string): string => STEP_LABELS[action] ?? action;
