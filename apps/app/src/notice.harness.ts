import { noticeFor as realNoticeFor, type Notice, type NoticeInput } from './notice.ts';

/**
 * Which of the quiet strip's five states the app is saying, named by the harness
 * rather than arrived at.
 *
 * `metro.config.js` resolves this file in place of `notice.ts` when the visual
 * harness asks it to, and never otherwise.
 *
 * **Four of the five cannot be reached in a browser at all, and the fifth cannot
 * be reached reliably.** A refusal needs the record to have settled a job before
 * the gardener's answer arrived, a failed save needs a write that the harness has
 * no server to refuse, and a rebuilt plan needs a space to have been added today.
 * The two freshness states are read off a season and a network the harness stands
 * on stubs, so which of them a run drew would depend on what day it was run.
 * `scenario-add-space.html` draws all five as one set, so all five need a picture.
 *
 * **It delegates unless it is asked not to.** Off the flag, this is the real
 * decision, so a build without this file draws exactly what a harness run does.
 * Nothing here stands in for a drawing: the band, both cards, the marks and every
 * sentence in the picture are the app's own.
 *
 * **The import above names its own file, and every stand-in does.** See
 * `namesItsOwnFile` in `metro.config.js` for why the rule is written against the
 * request rather than against the file that wrote it.
 */

/** Where the harness names which state it wants. Device storage, as the others are. */
export const HARNESS_NOTICE_KEY = 'trellis.harness.notice.v1';

/**
 * The day the two states that timestamp themselves were last sure of anything.
 *
 * A Saturday, because that is the day `component-states.html` and
 * `scenario-add-space.html` both draw in their specimens, and a fixed date rather
 * than one counted back from today so that two runs write the same sentence.
 */
const LAST_KNOWN = '2027-04-17';

/**
 * How many jobs the rebuilt plan moved.
 *
 * Three, which is the card's own specimen. The number is counted in the shipped
 * app and only the specimen is fixed here.
 */
const MOVED_JOBS = 3;

/**
 * The job whose answer the record would not take.
 *
 * The card's own specimen headline. It is named in the sentence because a
 * gardener told that something somewhere did not stand has been told nothing.
 */
const REFUSED_JOB = 'Water the porch pots';

/**
 * The five states, under the names a surface asks for them by.
 *
 * The names are `tools/visual-harness/src/surfaces.ts`'s own, so a surface and
 * the state it draws are one word rather than two that have to be kept in step.
 */
const STATES: Readonly<Record<string, Notice>> = {
  'notice-failed': { kind: 'failed' },
  'notice-offline': { kind: 'offline', lastKnown: LAST_KNOWN },
  'notice-refused': { kind: 'refused', job: REFUSED_JOB },
  'notice-replanned': {
    kind: 'replanned',
    movedJobs: MOVED_JOBS,
    added: { noun: 'space', count: 1 },
  },
  'notice-stale': { kind: 'stale', lastKnown: LAST_KNOWN },
};

/**
 * The state this run stands in for, read once at module load.
 *
 * The flag is written before the bundle loads and nothing clears it while the app
 * runs, so reading it again on every day the screen recomputes would answer the
 * same thing at the cost of a storage read per render.
 */
const ASKED: Notice | null = (() => {
  let flag: string | null = null;
  try {
    flag = globalThis.localStorage.getItem(HARNESS_NOTICE_KEY);
  } catch {
    return null;
  }
  return flag === null ? null : (STATES[flag] ?? null);
})();

/**
 * Which notice applies.
 *
 * @param input - Everything the real decision reads, which is ignored under the flag.
 * @returns The state the harness named, or the app's own answer.
 */
export function noticeFor(input: NoticeInput): Notice | null {
  return ASKED ?? realNoticeFor(input);
}

export type { Notice, NoticeInput, Reachability } from './notice.ts';
