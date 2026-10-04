import type { PlantEnding, RemovalKind } from '../model/what-goes';

export const ACCOUNT_NAME = 'Your account';

export const BLOCK_HEADING = 'What goes with it';

export const ROW_NAME = {
  spaces: 'Garden spaces',
  plants: 'Plants',
  pastPlants: 'Past plants and their history',
  entries: 'Diary entries',
  containers: 'Containers',
  jobs: 'Tasks still planned',
  sown: 'Sown',
} as const;

export const ASK_BY_KIND: Readonly<Record<RemovalKind, (name: string) => string>> = {
  account: () => 'Delete your account?',
  space: (name) => `Delete ${name}?`,
  container: (name) => `Take out ${name}?`,
  planting: (name) => `Remove the ${name}?`,
};

export const PLACE_CLOSING = 'Your diary keeps everything that happened there.';

export const PLANT_CLOSING = 'Your diary keeps everything that happened to it.';

export const ACCOUNT_CLOSING =
  'Every one of them, and the account itself. There is no way to undo this and no way for me to get any of it back.';

export const START_OVER_ASK = 'Start over?';

export const START_OVER_CLOSING =
  'Your garden goes and setup begins again. There is no way to undo this.';

export const START_OVER_WORDS = {
  act: 'Start over',
  working: 'Starting over...',
  wayBack: 'Keep my garden',
} as const;

export const REMOVED = 'Removed';

export const WORDS_BY_KIND: Readonly<
  Record<RemovalKind, { readonly act: string; readonly working: string; readonly wayBack: string }>
> = {
  account: { act: 'Delete my account', working: 'Deleting it...', wayBack: 'Keep my account' },
  space: { act: 'Delete this space', working: 'Deleting it...', wayBack: 'Keep it' },
  container: { act: 'Take it out', working: 'Taking it out...', wayBack: 'Keep them' },
  planting: { act: 'Remove it', working: 'Removing it...', wayBack: 'Keep it' },
};

export const ASK_BY_ENDING: Readonly<Record<PlantEnding, (name: string) => string>> = {
  died: (name) => `Did the ${name} die?`,
  'pulled-out': (name) => `Did you pull out the ${name}?`,
  finished: (name) => `Is the ${name} finished?`,
};

export const WORDS_BY_ENDING: Readonly<
  Record<PlantEnding, { readonly act: string; readonly working: string; readonly wayBack: string }>
> = {
  died: { act: 'Yes, it died', working: 'Saving it...', wayBack: 'No, keep it' },
  'pulled-out': {
    act: 'Yes, I pulled it out',
    working: 'Saving it...',
    wayBack: 'No, keep it',
  },
  finished: { act: 'Yes, it is finished', working: 'Saving it...', wayBack: 'No, keep it' },
};

export const ENDING_HEADING = 'What happens';

export const ENDING_CLOSING =
  'I stop asking for tasks for it and write it in your diary. This cannot be undone.';

export function typeToBeSure(phrase: string): string {
  return `Type these words to be sure: ${phrase}`;
}

export const COULD_NOT = "Couldn't delete";

export function stillHereSentence(name: string): string {
  return `${name} wasn't deleted. Check your connection and try again.`;
}

export const SIGN_IN_STAYED =
  "Your garden data is deleted. Your Google sign-in couldn't be removed. Try again later.";

export const DELETE_ACCOUNT_ROW = {
  label: 'Delete my account',
  under: 'Everything goes, and none of it comes back',
} as const;

export const ALREADY_GONE = 'Already deleted';

export const NOTHING_TO_TAKE_OUT = "It's no longer in your garden.";

export const BACK_TO_YOUR_GARDEN = 'Go back to your garden';
