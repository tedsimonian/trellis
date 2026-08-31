import { noticeFor as realNoticeFor, type Notice, type NoticeInput } from './notice.ts';

/**
 * Which of five of the quiet strip's states the app is saying, named by the harness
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
 *
 * **It has to be a Saturday inside the week before the day these two surfaces
 * are drawn on, and that day is `SEEDED_DAY`.** `nearDayName` names a day by its
 * weekday only inside the week either side of today, and by its day and short
 * month past that, because seven days ago is the same weekday as today. So a
 * Saturday further off than a week is drawn as a date and the specimen sentence
 * is not what the picture carries.
 *
 * **It was two days from `HARNESS_TODAY` and is five days from `SEEDED_DAY`.**
 * The date was chosen on 17 August 2026, when the harness had one clock and
 * every surface stood on 15 April 2027, so a gap of two days drew `Saturday`.
 * `SEEDED_CLOCK` arrived on 22 August 2026 and moved every surface naming no
 * fixture garden onto 20 August 2026, which is where these two stand, and the
 * date was left eight months on the far side of it.
 *
 * **Nothing showed for two days, which is why it reached a frozen picture.** The
 * band named its day with `weekdayName` until 24 August 2026, and that names any
 * date's weekday however far off it is, so a pin on the wrong clock read exactly
 * as one on the right clock. `nearDayName` replaced it that day and the band read
 * `I have not been able to check your weather since 17 Apr` over a screen headed
 * `Thu 20 August`, which is a state the product cannot be in: `lastForecastDateBy`
 * answers the last forecast row at or before today, so a last-known day is never
 * ahead of the day it is said on.
 *
 * `notice-harness-pin.test.ts` is the gate on both halves, in the shape
 * `harness-clock-pin.test.ts` already holds `SEEDED_DAY` in.
 */
export const HARNESS_LAST_KNOWN = '2026-08-15';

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
 * The five states the harness photographs, under the names a surface asks for them by.
 *
 * The names are `tools/visual-harness/src/surfaces.ts`'s own, so a surface and
 * the state it draws are one word rather than two that have to be kept in step.
 */
const STATES: Readonly<Record<string, Notice>> = {
  'notice-failed': { kind: 'failed' },
  'notice-offline': { kind: 'offline', lastKnown: HARNESS_LAST_KNOWN },
  'notice-refused': { kind: 'refused', job: REFUSED_JOB },
  'notice-replanned': {
    kind: 'replanned',
    movedJobs: MOVED_JOBS,
    added: { noun: 'space', count: 1 },
  },
  'notice-stale': { kind: 'stale', lastKnown: HARNESS_LAST_KNOWN },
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
