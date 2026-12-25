import { SITE_PAGES, type Operator } from '@trellis/domain';

import { bullets, escapeHtml, heading, link, pageShell, paragraph, steps } from './html.js';

export interface Licence {
  readonly name: string;
  readonly version: string;
  readonly licence: string;
}

export interface SitePageFile {
  readonly file: string;
  readonly html: string;
}

function mailTo(operator: Operator, subject?: string): string {
  const query = subject === undefined ? '' : `?subject=${encodeURIComponent(subject)}`;
  return link(`mailto:${operator.supportEmail}${query}`, operator.supportEmail);
}

function privacy(operator: Operator): string {
  return pageShell('Privacy policy', [
    paragraph(
      `Trellis tells you what to do in your garden today. ${escapeHtml(operator.name)} runs it. ` +
        `Questions about your data go to ${mailTo(operator)}.`,
    ),
    heading('What I keep'),
    bullets([
      'The email from Sign in with Apple or Sign in with Google, so you can sign back in.',
      'Your location: the place you type, or the spot your phone gives me when you tap “Use phone location”.',
      'Your garden: spaces, containers, plants, your answers to tasks, your diary, how much time you have, and your unit, theme, and notification choices.',
      'Your notification choice in Settings → Notifications.',
    ]),
    paragraph(
      'I use this to plan your tasks and send them to you. I don’t sell it and I don’t show ads.',
    ),
    heading('Usage data'),
    paragraph(
      'Trellis can count which screens and buttons get used, such as opening the app or finishing setup. ' +
        'Each phone gets a random ID. The counts carry no name, email, garden or location. ' +
        `PostHog collects them for me when a build has a project key. Email ${mailTo(operator)} and I’ll look for them.`,
    ),
    heading('Who else sees it'),
    bullets([
      'Sign in with Apple and Sign in with Google sign you in.',
      'Supabase stores your account and garden.',
      'Vercel runs the Trellis services that keep the garden and plan the tasks.',
      'Open-Meteo gets the places you search for and your garden’s coordinates, to find a time zone and the weather. It gets nothing else.',
      'PostHog collects the usage counts above.',
    ]),
    ...deletingYourData(operator),
  ]);
}

function deletingYourData(operator: Operator): readonly string[] {
  return [
    heading('Deleting your data'),
    paragraph('Delete your account in Settings in the Trellis app.'),
    ...accountDeletionConfirmation(),
    paragraph(
      `If you cannot open the app, email ${mailTo(operator, 'Delete my Trellis account')} from the address you signed in with. ` +
        'I’ll confirm by reply, then delete your account. ' +
        `See the ${link(SITE_PAGES.deleteAccount, 'account deletion page')}.`,
    ),
    paragraph(
      'Usage counts are tied to the phone, not to your account, so deleting your account doesn’t remove them. ' +
        `Email ${mailTo(operator)} and I’ll look for them.`,
    ),
  ];
}

function accountDeletionConfirmation(): readonly string[] {
  return [
    paragraph('Trellis asks you to confirm:'),
    steps(['Are you sure?', 'Type I agree.', 'Hold the confirm button for a couple of seconds.']),
  ];
}

function help(operator: Operator): string {
  return pageShell('Help and feedback', [
    paragraph(
      `Something wrong, unclear or missing? Email ${mailTo(operator)}. ` +
        'Tell me what you were doing and what you saw.',
    ),
    heading('Common questions'),
    bullets([
      'No tasks today? That’s normal. I only ask for what the season and your time allow.',
      `Want your data gone? See ${link(SITE_PAGES.deleteAccount, 'deleting your account')}.`,
      `What do I keep, and who sees it? See the ${link(SITE_PAGES.privacy, 'privacy policy')}.`,
    ]),
  ]);
}

function deleteAccount(operator: Operator): string {
  return pageShell('Delete your account', [
    paragraph('Delete your account in Settings in the Trellis app.'),
    ...accountDeletionConfirmation(),
    paragraph(
      'This deletes your spaces, containers, plants, tasks and diary, and your Trellis sign-in. ' +
        'Your Apple or Google account isn’t affected. You can’t undo it.',
    ),
    paragraph(
      `If you cannot open the app, email ${mailTo(operator, 'Delete my Trellis account')} from the address you signed in with. ` +
        'I’ll confirm by reply, then delete your account.',
    ),
    paragraph(
      `Usage counts aren’t tied to your account. See the ${link(SITE_PAGES.privacy, 'privacy policy')}.`,
    ),
  ]);
}

function licencesPage(licences: readonly Licence[]): string {
  const rows = licences.map(
    (entry) =>
      `<tr><td>${escapeHtml(entry.name)}</td><td>${escapeHtml(entry.version)}</td><td>${escapeHtml(entry.licence)}</td></tr>`,
  );
  return pageShell('Open-source licences', [
    paragraph('The Android and iOS apps ship these open-source packages.'),
    `<table><thead><tr><th>Package</th><th>Version</th><th>Licence</th></tr></thead><tbody>${rows.join('')}</tbody></table>`,
  ]);
}

export function sitePages(
  operator: Operator,
  licences: readonly Licence[],
): readonly SitePageFile[] {
  return [
    { file: 'privacy.html', html: privacy(operator) },
    { file: 'help.html', html: help(operator) },
    { file: 'delete-account.html', html: deleteAccount(operator) },
    { file: 'licences.html', html: licencesPage(licences) },
  ];
}
