import { tokens } from '@trellis/design-tokens';
import { SITE_PAGES, type Operator } from '@trellis/domain';

import { bullets, escapeHtml, heading, link, pageShell, paragraph, steps } from '../html.js';
import { AGREE_PHRASE, CONTROLS, PANELS } from './browser/elements.js';

export const DELETION_SCRIPT_FILE = 'delete-account.js';

const STYLE = `
[hidden]{display:none}
section{border:${String(tokens.border.meaningful)}px solid var(--line);border-radius:${String(tokens.radius.md)}px;padding:${String(tokens.space.md)}px;margin:${String(tokens.space.md)}px 0}
button,input{box-sizing:border-box;width:100%;min-height:${String(tokens.touch.min)}px;font:inherit;color:inherit;background:none;border:${String(tokens.border.meaningful)}px solid;border-radius:${String(tokens.radius.md)}px;padding:${String(tokens.space.xs)}px ${String(tokens.space.md)}px;margin:${String(tokens.space.xs)}px 0}
button{cursor:pointer;font-weight:600}
button:disabled{cursor:default;opacity:.5}
`;

function mailTo(operator: Operator): string {
  return link(`mailto:${operator.supportEmail}`, operator.supportEmail);
}

function panel(id: string, body: readonly string[]): string {
  return `<section id="${id}" hidden>${body.join('')}</section>`;
}

function button(id: string, words: string): string {
  return `<button type="button" id="${id}">${escapeHtml(words)}</button>`;
}

function deleteItHere(operator: Operator): readonly string[] {
  return [
    steps([
      'Sign in with Google. Use the account you use in Trellis.',
      'Check the email, and read what is deleted.',
      `Type ${AGREE_PHRASE}, then press “Delete my account”.`,
    ]),
    panel(PANELS.signedOut, [button(CONTROLS.signIn, 'Sign in with Google')]),
    panel(PANELS.signedIn, [
      paragraph(`You are signed in as <strong id="${CONTROLS.email}"></strong>.`),
      paragraph(
        'This deletes your account, your garden, your diary and your answers. You can’t undo it.',
      ),
      `<label for="${CONTROLS.phrase}">Type ${AGREE_PHRASE}</label>`,
      `<input id="${CONTROLS.phrase}" autocomplete="off" autocapitalize="sentences">`,
      button(CONTROLS.confirm, 'Delete my account'),
      button(CONTROLS.switchAccount, 'Use a different account'),
    ]),
    panel(PANELS.deleted, [
      paragraph('<strong>Your account is deleted.</strong>'),
      paragraph('Now remove the Trellis app from your phone, to clear the copy it keeps.'),
    ]),
    `<p id="${CONTROLS.message}" role="status"></p>`,
    paragraph(
      `No button here, or can’t sign in? Email ${mailTo(operator)} from the address you use in Trellis, and I’ll delete your account for you.`,
    ),
  ];
}

function whatIsDeleted(): readonly string[] {
  return [
    heading('What is deleted'),
    bullets([
      'Your sign-in, with your email, name and picture.',
      'Your place, and your garden: spaces, containers and plants.',
      'Your diary, your answers to tasks, and any photos saved to your account.',
      'Notes about you in the admin dashboard.',
      'Usage records saved under your account.',
    ]),
    paragraph(
      'This happens as soon as you confirm. PostHog, which holds the usage records, removes them a little later. Its backups last about two weeks.',
    ),
  ];
}

function whatStays(operator: Operator): readonly string[] {
  return [
    heading('What stays, and why'),
    bullets([
      'The copy on your phone. This page can’t reach your phone. Remove the app to clear it. If you back up your phone, the backup may have a copy too.',
      'A record that someone at Trellis changed something on an account, and when. Your name, email and details are taken out. I keep it to check what staff did.',
      'What it cost to run Trellis. Nothing in it points to you.',
      'Crash reports, and counts of how often the app opens. They have a random ID for the phone, not your account. I use them to fix problems.',
      'Records of past daily planning. They have ID numbers, a time zone and settings, but no name or email. They show whether planning worked.',
      'Your email on the waitlist, if you joined it. I keep it to tell you about Trellis.',
    ]),
    paragraph(
      `I haven’t set a date for removing these. Email ${mailTo(operator)} to ask about them, or to leave the waitlist.`,
    ),
  ];
}

export function deleteAccountPage(operator: Operator): string {
  return pageShell(
    'Delete your Trellis account',
    [
      paragraph(
        `${escapeHtml(operator.name)} makes the Trellis app. You can delete your Trellis account here, even if you no longer have the app. ` +
          'You can also do it in the app, in Settings.',
      ),
      ...deleteItHere(operator),
      ...whatIsDeleted(),
      ...whatStays(operator),
      paragraph(
        `To see everything Trellis uses, read the ${link(SITE_PAGES.privacy, 'privacy policy')}.`,
      ),
    ],
    [`<style>${STYLE}</style>`, `<script type="module" src="/${DELETION_SCRIPT_FILE}"></script>`],
  );
}
