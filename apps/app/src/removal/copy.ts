import type { PlantEnding, RemovalKind } from '../model/what-goes';

export const ACCOUNT_NAME = 'Your account';

export const BLOCK_HEADING = 'This also deletes';

export const ROW_NAME = {
  spaces: 'Spaces',
  plants: 'Plants in them',
  pastPlants: 'Past plants and their history',
  entries: 'Diary entries',
  containers: 'Containers',
  jobs: 'Upcoming tasks',
  sown: 'Sown',
} as const;

export const ASK_BY_KIND: Readonly<Record<RemovalKind, (name: string) => string>> = {
  account: () => 'Delete your account?',
  space: (name) => `Delete ${name}?`,
  container: (name) => `Remove ${name}?`,
  planting: (name) => `Remove the ${name}?`,
};

export const PLACE_CLOSING = 'Your diary keeps everything that happened there.';

export const PLANT_CLOSING = 'Your diary keeps everything that happened to it.';

export const ACCOUNT_CLOSING = "All of this and your account will be deleted. You can't undo this.";

export const START_OVER_ASK = 'Start over?';

export const START_OVER_CLOSING =
  "Your garden is deleted and setup begins again. You can't undo this.";

export const START_OVER_WORDS = {
  act: 'Start over',
  working: 'Starting over…',
  wayBack: 'Keep my garden',
} as const;

export const DONE_BY_KIND: Readonly<
  Record<Exclude<RemovalKind, 'account'>, (name: string) => string>
> = {
  space: (name) => `${name} deleted`,
  container: (name) => `${name} removed`,
  planting: (name) => `${name} removed`,
};

export const DONE_BY_ENDING: Readonly<Record<PlantEnding, (name: string) => string>> = {
  died: (name) => `${name} marked as died`,
  'pulled-out': (name) => `${name} marked as pulled out`,
  finished: (name) => `${name} marked as finished`,
};

export const WORDS_BY_KIND: Readonly<
  Record<RemovalKind, { readonly act: string; readonly working: string; readonly wayBack: string }>
> = {
  account: { act: 'Delete my account', working: 'Deleting…', wayBack: 'Cancel' },
  space: { act: 'Delete this space', working: 'Deleting…', wayBack: 'Cancel' },
  container: { act: 'Remove', working: 'Removing…', wayBack: 'Cancel' },
  planting: { act: 'Remove', working: 'Removing…', wayBack: 'Cancel' },
};

export const ASK_BY_ENDING: Readonly<Record<PlantEnding, (name: string) => string>> = {
  died: (name) => `Did the ${name} die?`,
  'pulled-out': (name) => `Did you pull out the ${name}?`,
  finished: (name) => `Is the ${name} finished?`,
};

export const WORDS_BY_ENDING: Readonly<
  Record<PlantEnding, { readonly act: string; readonly working: string; readonly wayBack: string }>
> = {
  died: { act: 'Mark as died', working: 'Saving…', wayBack: 'No, keep it' },
  'pulled-out': {
    act: 'Mark as pulled out',
    working: 'Saving…',
    wayBack: 'No, keep it',
  },
  finished: { act: 'Mark as finished', working: 'Saving…', wayBack: 'No, keep it' },
};

export const ENDING_HEADING = 'What happens';

export const ENDING_CLOSING = 'I stop giving you tasks for it and add it to your diary.';

export function typeToBeSure(phrase: string): string {
  return `To confirm, type: ${phrase}`;
}

export const COULD_NOT = "Couldn't delete";

export function stillHereSentence(name: string): string {
  return `${name} wasn't deleted. Check your connection and try again.`;
}

export function signInStayed(provider: string): string {
  return `Your garden data is deleted. Your ${provider} sign-in couldn't be removed. Try again later.`;
}

export const DELETE_ACCOUNT_LABEL = 'Delete account';

export function deleteAccountUnder(provider: string): string {
  return `Deletes your garden and Trellis account. Your ${provider} account is not affected.`;
}

export const ALREADY_GONE = 'Already deleted';

export const NOTHING_TO_TAKE_OUT = "It's no longer in your garden.";

export const BACK_TO_YOUR_GARDEN = 'Go back to your garden';
