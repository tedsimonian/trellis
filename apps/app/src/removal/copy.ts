import type { RemovalKind } from './what-goes';

export const ACCOUNT_NAME = 'Your account';

export const BLOCK_HEADING = 'What goes with it';

export const ROW_NAME = {
  spaces: 'Garden spaces',
  plants: 'Plants',
  entries: 'Diary entries',
  containers: 'Containers',
  standing: 'Plants standing in them',
  jobs: 'Jobs still planned',
  sown: 'Sown',
} as const;

export const ASK_BY_KIND: Readonly<Record<RemovalKind, (name: string) => string>> = {
  account: () => 'Delete your account?',
  space: (name) => `Delete ${name}?`,
  container: (name) => `Take out ${name}?`,
  planting: (name) => `Take out the ${name}?`,
};

export const PLACE_CLOSING = 'Your diary keeps everything that happened there.';

export const PLANT_CLOSING = 'Your diary keeps everything that happened to it.';

export const ACCOUNT_CLOSING =
  'Every one of them, and the account itself. There is no way to undo this and no way for me to get any of it back.';

export const WORDS_BY_KIND: Readonly<
  Record<RemovalKind, { readonly act: string; readonly working: string; readonly wayBack: string }>
> = {
  account: { act: 'Delete my account', working: 'Deleting it...', wayBack: 'Keep my account' },
  space: { act: 'Delete this space', working: 'Deleting it...', wayBack: 'Keep it' },
  container: { act: 'Take it out', working: 'Taking it out...', wayBack: 'Keep them' },
  planting: { act: 'Take it out', working: 'Taking it out...', wayBack: 'Keep it' },
};

export function typeToBeSure(phrase: string): string {
  return `Type these words to be sure: ${phrase}`;
}

export const COULD_NOT = 'I could not delete that';

export function stillHereSentence(name: string): string {
  return `${name} is still here, exactly as it was. Try again when you have signal.`;
}

export const SIGN_IN_STAYED =
  'Everything in your account has gone and none of it comes back. Your sign-in is still here, and I could not take it away.';

export const DELETE_ACCOUNT_ROW = {
  label: 'Delete my account',
  under: 'Everything goes, and none of it comes back',
} as const;

export const DELETE_SPACE_ROW = {
  label: 'Delete this space',
  under: 'The plants and the jobs go with it',
} as const;

export const ALREADY_GONE = 'It has already gone';

export const NOTHING_TO_TAKE_OUT =
  'I could not find it in your garden, so there is nothing here to take out.';

export const BACK_TO_YOUR_GARDEN = 'Go back to your garden';

export const LAST_SPACE_ROW = {
  label: 'Delete this space',
  under: 'This is your only garden space. Add another and this one can go.',
} as const;

export const ASK_BEFORE_THIS_SPACE_GOES = 'Asks first, then takes this space out';
