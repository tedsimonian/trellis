import type { BundledNoticeId } from '../generated/notices';

/**
 * Every sentence the notices screen writes, in one file.
 *
 * The same arrangement `you/copy.ts` and the other copy modules are in, and for
 * the same reason: `eslint.config.mjs` names each of them in the folk-measure
 * and hardcoded-unit gates, so a dimension written here would have to be a
 * number and a unit.
 *
 * **Almost nothing on this screen is written here.** The names, the versions,
 * the terms and every licence text come off the generated notice list, which is
 * read out of the dependency tree and out of the files this repository commits.
 * What is written here is the frame around them: what the screen is, what its
 * two groups are, and one sentence about each of the four things the app
 * carries that no dependency tree names.
 */

/**
 * The title in the bar, and the row on the You tab that opens the screen.
 *
 * One string used twice, which is the rule `SEE_THE_GARDEN` already keeps in
 * `you/copy.ts`: two surfaces naming one destination must not drift apart.
 */
export const NOTICES_TITLE = 'Notices';

/** The sentence under that row, which says what is on the screen behind it. */
export const NOTICES_CAPTION = 'The fonts, code and data behind the app';

/**
 * What the screen says above the list.
 *
 * It states why the list is here rather than what is on it. The list itself is
 * five hundred names nobody reads end to end, and a lead that summarised it
 * would be the product describing its own scroll bar.
 */
export const NOTICES_LEAD =
  "Trellis is built on other people's work, and carries some of it inside the app. These are the terms they publish it under.";

/**
 * The two groups the list sorts into.
 *
 * The first is what the binary carries that is not code, plus the one service
 * every weather number comes from. The second is the code itself.
 */
export const FONTS_MARKS_AND_DATA = 'Fonts, marks and data';
export const OPEN_SOURCE_CODE = 'Open-source code';

/**
 * What a notice says where the package it is about publishes no licence text.
 *
 * Forty-odd packages state their terms in their own manifest and ship no copy
 * of them, which is an ordinary state rather than something missing. It is said
 * plainly, in the slot a licence text would have stood in, because a notice
 * that simply stops reads as a screen that failed to load.
 */
export const NO_LICENCE_FILE =
  'No licence file ships with this package. The terms above are what it declares.';

/**
 * The control that opens one notice's terms, in both the states it can be in.
 *
 * A disclosure rather than a screen of its own, which is what the design system
 * puts behind the technique on a task and the reason a job is being asked for
 * now: detail that opens in place. Closed by default, always, which the control
 * itself enforces. Read end to end this list is five hundred licences and two
 * thousand lines; closed it is a list a person can find one thing in.
 */
export const READ_THE_TERMS = 'Read the terms';
export const HIDE_THE_TERMS = 'Hide the terms';

/**
 * What the app says about each of the four things it carries that no dependency
 * tree names.
 *
 * A `Record` of the generated union rather than a lookup with a fallback, so a
 * fifth bundled thing fails to typecheck until somebody has said what it is.
 * That is the same gate `COMPLETION_VERB_BY_FAMILY` keeps over the task
 * families, and it is here for the same reason: a silent fallback would let the
 * app ship something with no notice against it.
 */
export const NOTE_BY_BUNDLED_ID: Record<BundledNoticeId, string> = {
  'google-mark':
    "Google's own mark, on that same button. It is drawn exactly as Google publishes it and is never changed.",
  'google-sans': 'The face Google asks for on its own sign-in button, and nowhere else.',
  'open-meteo':
    'Every weather number in Trellis comes from Open-Meteo. The measurements behind it are published by the national weather services.',
  'source-serif-4': 'The face everything on a narrative surface is set in.',
};
