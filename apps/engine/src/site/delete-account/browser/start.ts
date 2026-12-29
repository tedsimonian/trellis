import { AuthClient } from '@supabase/supabase-js';

import { agrees, CONTROLS, PANELS, type Panel } from './elements.js';
import { requestDeletion } from './request-deletion.js';
import type { DeletionPageSettings } from './settings.js';

type Auth = InstanceType<typeof AuthClient>;

const MESSAGES = {
  signInFailed: 'Signing in did not finish. Try again.',
  signInAgain: 'You are not signed in any more. Sign in again to delete your account.',
  deleting: 'Deleting your account…',
  deletionFailed: 'Deleting did not finish. You are still signed in. Try again.',
} as const;

function element<Kind extends HTMLElement>(id: string, kind: new () => Kind): Kind {
  const found = document.getElementById(id);
  if (!(found instanceof kind)) throw new Error(`The page has no ${id}.`);
  return found;
}

function show(shown: Panel): void {
  for (const panel of Object.values(PANELS)) {
    element(panel, HTMLElement).hidden = panel !== shown;
  }
}

function say(message: string): void {
  element(CONTROLS.message, HTMLElement).textContent = message;
}

function setDeleting(deleting: boolean): void {
  const phrase = element(CONTROLS.phrase, HTMLInputElement);
  phrase.disabled = deleting;
  element(CONTROLS.switchAccount, HTMLButtonElement).disabled = deleting;
  element(CONTROLS.confirm, HTMLButtonElement).disabled = deleting || !agrees(phrase.value);
}

/** Keeps the session in this tab only, so closing the tab signs the person out of this page. */
function authFor({ supabaseUrl, publishableKey }: DeletionPageSettings): Auth {
  return new AuthClient({
    url: `${supabaseUrl}/auth/v1`,
    headers: { apikey: publishableKey },
    flowType: 'pkce',
    storage: window.sessionStorage,
  });
}

async function signInWithGoogle(auth: Auth): Promise<void> {
  const { error } = await auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}${window.location.pathname}`,
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error !== null) say(MESSAGES.signInFailed);
}

async function switchAccount(auth: Auth): Promise<void> {
  await auth.signOut({ scope: 'local' });
  await signInWithGoogle(auth);
}

async function deleteAccount(auth: Auth, apiUrl: string): Promise<void> {
  setDeleting(true);
  say(MESSAGES.deleting);
  const { data } = await auth.getSession();
  if (data.session === null) {
    show(PANELS.signedOut);
    say(MESSAGES.signInAgain);
    return;
  }
  if (!(await requestDeletion(apiUrl, data.session.access_token))) {
    setDeleting(false);
    say(MESSAGES.deletionFailed);
    return;
  }
  await auth.signOut({ scope: 'local' });
  show(PANELS.deleted);
  say('');
}

function listen(auth: Auth, apiUrl: string): void {
  element(CONTROLS.signIn, HTMLButtonElement).addEventListener('click', () => {
    void signInWithGoogle(auth);
  });
  element(CONTROLS.switchAccount, HTMLButtonElement).addEventListener('click', () => {
    void switchAccount(auth);
  });
  element(CONTROLS.phrase, HTMLInputElement).addEventListener('input', () => {
    setDeleting(false);
  });
  element(CONTROLS.confirm, HTMLButtonElement).addEventListener('click', () => {
    void deleteAccount(auth, apiUrl);
  });
}

/** Starts the page: finishes a Google sign-in that has just come back, then shows the next step. */
export async function startDeletionPage(settings: DeletionPageSettings): Promise<void> {
  const auth = authFor(settings);
  listen(auth, settings.apiUrl);
  const { error } = await auth.initialize();
  const { data } = await auth.getSession();
  if (data.session === null) {
    show(PANELS.signedOut);
    if (error !== null) say(MESSAGES.signInFailed);
    return;
  }
  element(CONTROLS.email, HTMLElement).textContent = data.session.user.email ?? '';
  setDeleting(false);
  show(PANELS.signedIn);
}
