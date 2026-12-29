export const PANELS = {
  signedOut: 'signed-out',
  signedIn: 'signed-in',
  deleted: 'deleted',
} as const;

export type Panel = (typeof PANELS)[keyof typeof PANELS];

export const CONTROLS = {
  signIn: 'sign-in',
  email: 'signed-in-email',
  phrase: 'agree-phrase',
  confirm: 'confirm-deletion',
  switchAccount: 'switch-account',
  message: 'message',
} as const;

export const AGREE_PHRASE = 'I agree';

/** Tells whether the typed words are the phrase, forgiving capitals and spaces at either end. */
export function agrees(typed: string): boolean {
  return typed.trim().toLowerCase() === AGREE_PHRASE.toLowerCase();
}
