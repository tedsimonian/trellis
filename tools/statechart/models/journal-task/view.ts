export interface JournalTask {
  readonly life: string;
  readonly moreWaiting: boolean;
  readonly online: boolean;
  readonly answeredToday: boolean;
}

const LIFE_LABELS: Readonly<Record<string, string>> = {
  pending: "One pending task on today's page",
  didIt: 'Did it',
  notDone: 'Not done',
  noTasks: 'Nothing is written for today yet',
  writtenDone: 'The written tasks for today are done',
  offlineWait: "Today's tasks could not be loaded",
};

const LIFE_GROUPS: Readonly<Record<string, string>> = {
  pending: 'waiting',
  didIt: 'answered',
  notDone: 'answered',
  noTasks: 'over',
  writtenDone: 'over',
  offlineWait: 'over',
};

const STEP_LABELS: Readonly<Record<string, string>> = {
  YouMarkDidIt: 'you mark Did it',
  YouMarkNotDone: 'you mark Not done',
  TheNextTaskReplacesIt: 'the next task replaces it',
  ThePageIsWrittenDone: 'no task remains',
  OfflineAsksForAConnection: "no signal, and today's tasks could not be loaded",
  AConnectionReturns: 'the connection returns',
  ANewDayComes: 'a new day comes',
};

export const title = "How a task on today's page moves";


export const colors = { waiting: 'blue', answered: 'teal', over: 'tan' };

export const state = (task: JournalTask): string => LIFE_LABELS[task.life] ?? task.life;

export const group = (task: JournalTask): string | undefined => LIFE_GROUPS[task.life];

export const step = (action: string): string => STEP_LABELS[action] ?? action;
