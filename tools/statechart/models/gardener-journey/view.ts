export interface Journey {
  readonly screen: string;
  readonly signedIn: boolean;
  readonly gardenSaved: boolean;
}

const SCREEN_LABELS: Readonly<Record<string, string>> = {
  opening: 'Opening the app',
  cover: 'Cover, sign in',
  setup: 'Answering the setup questions',
  loading: 'Loading, while the first jobs are prepared',
  today: 'Today, on the journal page',
  diary: 'Diary, every past day',
  past: 'A past journal page',
  settings: 'Settings',
};

const SCREEN_GROUPS: Readonly<Record<string, string>> = {
  cover: 'signed out',
  setup: 'signed in, no garden yet',
  loading: 'signed in, no garden yet',
  today: 'signed in with a garden',
  diary: 'signed in with a garden',
  past: 'signed in with a garden',
  settings: 'signed in with a garden',
};

export const title = 'How a gardener moves through the journal';

export const colors = {
  'signed out': 'blue',
  'signed in, no garden yet': 'yellow',
  'signed in with a garden': 'teal',
};

export const state = (journey: Journey): string => SCREEN_LABELS[journey.screen] ?? journey.screen;

export const group = (journey: Journey): string | undefined => SCREEN_GROUPS[journey.screen];

function opened(journey: Journey): string {
  if (!journey.signedIn) return 'you open the app [signed out]';
  return journey.gardenSaved
    ? 'you open the app [signed in, the phone holds your garden]'
    : 'you open the app [signed in, no saved garden]';
}

function leftCover(journey: Journey): string {
  return journey.gardenSaved
    ? 'you sign in on the cover [your garden is on the phone or the account]'
    : 'you sign in on the cover [no saved garden]';
}

const STEP_LABELS: Readonly<Record<string, string>> = {
  YouFinishSetup: 'you answer every setup question and tap Yes',
  LoadingOpensToday: 'the garden is saved',
  YouOpenDiary: 'you open the diary',
  YouOpenPast: 'you tap a past day',
  YouOpenSettings: 'you open Settings from today',
  YouReturnToToday: 'you go back to today',
  YouReturnToDiary: 'you go back to the diary',
  YouSignOut: 'you sign out',
  YouDeleteTheGarden: 'you delete the garden',
  YouDeleteTheAccount: 'you delete the account',
};

export const step = (action: string, from: Journey): string => {
  if (action === 'TheAppOpens') return opened(from);
  if (action === 'YouLeaveTheCover') return leftCover(from);
  return STEP_LABELS[action] ?? action;
};
