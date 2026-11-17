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
      'Your Google or Apple account email, so you can sign back in.',
      'Your location: the town you pick, or the spot your phone gives me when you tap “Use my location”.',
      'Your garden: spaces, containers, plants, your answers to tasks, your diary, how much time you have, and your measurement and notification choices.',
      'A push address for your phone, if you turn on notifications.',
      'If you connect an Ecowitt station: your Ecowitt keys, encrypted, and the daily rain your gauge measured.',
    ]),
    paragraph(
      'I use this to plan your tasks and send them to you. I don’t sell it and I don’t show ads.',
    ),
    heading('Usage data'),
    paragraph(
      'Trellis counts which screens and buttons get used, such as opening the app or finishing setup. ' +
        'Each phone gets a random ID. The counts carry no name, email, garden or location. ' +
        'PostHog collects them for me. Turn this off in You → About → Share usage data.',
    ),
    heading('Who else sees it'),
    bullets([
      'Google or Apple signs you in.',
      'Supabase stores your account and garden.',
      'Vercel and Inngest run the scheduler that plans your tasks.',
      'Expo delivers notifications.',
      'Open-Meteo gets the places you search for and your garden’s coordinates, to find a time zone and the weather. It gets nothing else.',
      'Ecowitt gets your keys when I ask for your gauge’s rain, if you connect a station.',
      'PostHog collects the usage counts above.',
    ]),
    ...deletingYourData(operator),
  ]);
}

function deletingYourData(operator: Operator): readonly string[] {
  return [
    heading('Deleting your data'),
    paragraph(
      `Delete your account in You → Account → Delete account, or ask on the ${link(SITE_PAGES.deleteAccount, 'account deletion page')}. ` +
        'Your garden and sign-in are deleted for good.',
    ),
    paragraph(
      'Usage counts are tied to the phone, not to your account, so deleting your account doesn’t remove them. ' +
        `Email ${mailTo(operator)} and I’ll look for them.`,
    ),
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
    heading('In the app'),
    steps([
      'Open Trellis and tap You.',
      'Tap Account, then Delete account.',
      'Type the phrase it asks for and tap Delete my account.',
    ]),
    paragraph(
      'This deletes your spaces, containers, plants, tasks and diary, and your Trellis sign-in. ' +
        'Your Google or Apple account isn’t affected. You can’t undo it.',
    ),
    heading('Without the app'),
    paragraph(
      `Email ${mailTo(operator, 'Delete my Trellis account')} from the address you signed in with. ` +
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
    paragraph('Trellis is built on these open-source packages.'),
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
