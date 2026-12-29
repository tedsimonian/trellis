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

function mailTo(operator: Operator): string {
  return link(`mailto:${operator.supportEmail}`, operator.supportEmail);
}

function privacy(operator: Operator): string {
  return pageShell('Privacy policy', [
    paragraph(
      `Trellis tells you what to do in your garden today. ${escapeHtml(operator.name)} runs it. ` +
        `This page is about the Trellis phone apps. Questions about your data go to ${mailTo(operator)}.`,
    ),
    ...whatTrellisUses(),
    ...crashReportsAndUsage(),
    ...whoElseSeesIt(),
    ...deletingYourData(),
  ]);
}

function whatTrellisUses(): readonly string[] {
  return [
    heading('What Trellis uses'),
    bullets([
      'Your email, so you can sign back in. If you use Sign in with Google, Google also shares your name and picture.',
      'Your location: the place you type, or the spot your phone gives me when you tap “Use phone location”.',
      'Your garden: spaces, containers, plants, how much time you have, your diary, and your answers to tasks with any reason or note you add. This is kept on your phone. The Android app can also save your garden and your answers to your account.',
      'Your photos: the ones you choose for your diary. They stay on your phone. Trellis doesn’t upload them.',
      'Your spoken descriptions: if you describe your garden by speaking, your phone’s speech service turns the sound into words. Trellis keeps the words on your phone, not the sound.',
      'Your unit, theme and notification choices. These stay on your phone.',
    ]),
    paragraph('If you back up your phone, the backup may include what Trellis keeps on it.'),
    paragraph(
      'I use this to plan your tasks and remind you about them. I don’t sell it and I don’t show ads.',
    ),
  ];
}

function crashReportsAndUsage(): readonly string[] {
  return [
    heading('Crash reports'),
    paragraph(
      'When the app crashes, freezes or hits an error, it can send a report to Sentry so I can fix it. ' +
        'A report says what went wrong, the app version, your phone’s model, system, language and time zone, and what the app was doing just before. ' +
        'It has a random ID for the phone. Trellis doesn’t add your name or email.',
    ),
    paragraph(
      'On iPhone, a report can also list web addresses the app just used. Those can include your garden’s coordinates or a place you searched for.',
    ),
    paragraph('Sentry is also told when the app opens, to work out how often it crashes.'),
    heading('Usage counts'),
    paragraph(
      'Trellis can count each time the app opens. PostHog gets the time, the app version, whether the phone is Android or iPhone, a random ID for the phone, and its internet address (IP address). ' +
        'The count doesn’t include your name, email or garden.',
    ),
    paragraph('The app has no switch to turn off crash reports or usage counts.'),
  ];
}

function whoElseSeesIt(): readonly string[] {
  return [
    heading('Who else sees it'),
    bullets([
      'Supabase signs you in and stores your account, with anything the Android app saves to it. It also records the internet address and the app or browser of each sign-in.',
      'Google signs you in, if you use Sign in with Google.',
      'Your phone’s map service gets your coordinates when you tap “Use phone location”, to find the name of your town.',
      'Your phone’s speech service hears you when you describe your garden by speaking. It may send the sound to the company that runs it, such as Apple or Google.',
      'Open-Meteo gets the places you search for and your garden’s coordinates, to find a time zone and the weather.',
      'Vercel runs the Trellis services on the internet.',
      'Inngest starts the daily planning for gardens saved to an account. It gets ID numbers for the account and garden, the account’s time zone, and its unit and notification settings.',
      'Sentry gets the crash reports above.',
      'PostHog gets the usage counts above.',
    ]),
    paragraph('Any service your phone connects to can see its internet address.'),
    paragraph(
      'People who run Trellis can use an admin dashboard. It shows your name, email, country, last sign-in, and how many spaces, containers and plants your account has. They can add notes about your account.',
    ),
  ];
}

function deletingYourData(): readonly string[] {
  return [
    heading('Deleting your data'),
    paragraph('Delete your account in Settings in the Trellis app.'),
    ...accountDeletionConfirmation(),
    paragraph(
      'This deletes your sign-in, and clears your garden, diary and photos from the app. Pictures in your phone’s photo library stay there.',
    ),
    paragraph(
      'Your phone must be online. If it can’t reach Trellis, the app is cleared but your account stays. Sign in and delete it again.',
    ),
    paragraph('Deleting your account doesn’t remove:'),
    bullets([
      'a garden and task answers the Android app saved to your account',
      'notes and records about your account in the admin dashboard',
      'crash reports and usage counts, which are tied to a random ID for the phone and not to your account',
    ]),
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
      'Want your data gone? Delete your account in Settings in the Trellis app.',
      `What do I keep, and who sees it? See the ${link(SITE_PAGES.privacy, 'privacy policy')}.`,
    ]),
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
    { file: 'licences.html', html: licencesPage(licences) },
  ];
}
