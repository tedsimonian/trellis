export interface Journey {
  readonly screen: string;
  readonly signedIn: boolean;
  readonly signedOutHere: boolean;
  readonly phoneGarden: boolean;
}

const SCREEN_LABELS: Readonly<Record<string, string>> = {
  opening: 'Opening the app',
  questions: 'Answering the setup questions',
  save: 'Save your garden',
  signIn: 'Welcome back, sign in',
  reading: 'Reading your garden from your account',
  outOfReach: "Can't load your garden",
  accountSetup: 'No garden on this account, set one up',
  app: 'In the app, on the Tasks, Garden, Diary and You tabs',
};

const SCREEN_GROUPS: Readonly<Record<string, string>> = {
  questions: 'signed out',
  save: 'signed out',
  signIn: 'signed out',
  reading: 'signed in, no garden yet',
  outOfReach: 'signed in, no garden yet',
  accountSetup: 'signed in, no garden yet',
  app: 'signed in with a garden',
};

export const title = 'How a gardener moves through the app';

export const colors = {
  'signed out': 'blue',
  'signed in, no garden yet': 'yellow',
  'signed in with a garden': 'teal',
};

export const state = (journey: Journey): string => SCREEN_LABELS[journey.screen] ?? journey.screen;

export const group = (journey: Journey): string | undefined => SCREEN_GROUPS[journey.screen];

function opened(journey: Journey): string {
  if (!journey.signedIn)
    return journey.signedOutHere
      ? 'you open the app [you signed out on this phone]'
      : 'you open the app [first time on this phone]';
  return journey.phoneGarden
    ? 'you open the app [signed in, the phone holds your garden]'
    : 'you open the app [signed in, the phone holds no garden]';
}

const STEP_LABELS: Readonly<Record<string, string>> = {
  YouAnswerEveryQuestion: 'you answer every question',
  YouTapBack: 'you tap Back',
  YouAskToSignIn: 'you tap Already have an account? Sign in',
  YouStartANewGarden: 'you tap Back or Start a new garden',
  YouSignInWithEmail: 'you sign in with email and password on your account',
  YouSignInWithGoogle: 'you sign in with Google on your account',
  YourGardenComesBack: 'your garden comes back from your account',
  YourAccountHasNoGarden: 'your account has no garden',
  TheReadFails: 'the garden cannot be read',
  YouTryAgain: 'you tap Try again',
  YouFinishSettingUp: 'you finish setting up',
  YouSignOut: 'you sign out',
  YouUseAnotherAccount: 'you tap Use another account',
  YouRemoveYourLastSpace: 'you remove your last space',
  YouDeleteYourAccount: 'you delete your account',
};

export const step = (action: string, from: Journey): string =>
  action === 'TheAppOpens' ? opened(from) : (STEP_LABELS[action] ?? action);
