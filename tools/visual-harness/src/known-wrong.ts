/**
 * What was already wrong on the day the baseline was frozen.
 *
 * A re-baseline makes every current rendering correct by definition. Several
 * surfaces were known to be wrong at the moment the pictures below were taken,
 * and freezing them silently would mean that correcting one later arrives as a
 * red run that looks like a regression, which is exactly the run somebody would
 * be tempted to re-baseline away.
 *
 * So the baseline ships with this register beside it. It is the single source of
 * truth: the comparison report renders it on its front page, and
 * `../README.md` names the same surfaces and points here for the detail, held in
 * step by `known-wrong.test.ts`.
 *
 * **A change to any surface named here will show as a difference, and that
 * difference is expected rather than a regression.** Read the entry, satisfy
 * yourself the change is the one it describes, and re-baseline that surface
 * deliberately.
 *
 * An entry leaves this file when the thing it names is fixed and the baseline
 * has been re-taken for it, not before.
 */

import { APP_SURFACES } from './surfaces.js';

/**
 * The surfaces a control is pressed on to reach, which is where the harness
 * leaves a focus ring in the picture.
 *
 * Derived rather than listed, because the catalogue already answers it: a
 * surface with steps is a surface a press reached.
 */
const REACHED_BY_A_PRESS: readonly string[] = APP_SURFACES.filter(
  (surface) => surface.steps.length > 0,
).map((surface) => surface.name);

/** One thing that was wrong when the pictures were frozen. */
export interface KnownWrong {
  /** The surfaces it is on, by the names the catalogue gives them. */
  readonly surfaces: readonly string[];
  /** What is wrong, in one or two sentences. */
  readonly what: string;
  /** Where the measurement or the decision behind it is written down. */
  readonly evidence: string;
  /** Whether anybody has to decide anything before it can be put right. */
  readonly waitingOn: string | null;
}

/**
 * The day the baseline was taken, which is the day everything below was true.
 *
 * Stated rather than derived, because a file's timestamp says when it was last
 * touched and this is a claim about when the pictures were taken.
 */
export const FROZEN_ON = '2026-08-22';

/**
 * Everything known to be wrong in the frozen pictures.
 *
 * The first four came out of the drift count of 21 August 2026, which measured
 * the app against the design prototype and found the same seven pairs drifting
 * that walkthrough seven had found. Retiring the prototype comparison does not
 * make any of them right; it only stops the instrument reporting them.
 */
export const KNOWN_WRONG: readonly KnownWrong[] = [
  {
    surfaces: ['garden-allotment', 'garden-space'],
    what: "The app puts a sky band and a sun over the drawn scene, and rings each container that is asking for work in that container's own status colour. The garden cards draw the beds on plain ground with nothing above them and ring nothing at all.",
    evidence:
      'docs/visual-comparison-garden-2026-08-18.md measures both blocks. The captain has answered the scene: the app wins on it. Still drifting against the archived prototype pictures on the day of the freeze: shape 0.660 light and 0.620 dark.',
    waitingOn: null,
  },
  {
    surfaces: ['garden-space'],
    what: "The app leaves 34 rows between the space's meta line and the top of the drawn scene where the card leaves 14, so the scene and everything under it stand 23 rows lower. The scene is the same height on both sides, so this is a gap rather than a drawing.",
    evidence:
      'docs/visual-comparison-garden-2026-08-18.md, block by block. Still drifting on the day of the freeze: shape 0.729 light and 0.687 dark.',
    waitingOn: "the captain, on what the space screen's head holds",
  },
  {
    surfaces: ['garden-index'],
    what: 'The thumbnails draw the container kinds, so several spaces come out as pale empty boxes even where the row beneath names the crops in them. The card draws what is in each space.',
    evidence:
      'docs/visual-comparison-garden-2026-08-18.md. Still drifting on the day of the freeze: shape 0.711 light and 0.686 dark.',
    waitingOn: null,
  },
  {
    surfaces: ['onboarding-read-back', 'task-detail', 'task-detail-expanded', 'place'],
    what: "How a measurement is marked out in a figures table is unsettled. Two design cards draw both cells in primary ink and mark the figure with weight; the app puts the row name in secondary ink and marks the figure by ink at one weight throughout, because the type scale publishes no 15 over 22 at weight 600. The same component reads the class's 12dp cell padding as an inter-column gap rather than as padding inside each cell.",
    evidence:
      'docs/visual-comparison-read-back-drift-2026-08-22.md, measured figure by figure. Still drifting on the day of the freeze: shape 0.829 light and 0.854 dark.',
    waitingOn: 'the captain, on hold key onboarding-readback-figures-table',
  },
  {
    surfaces: ['onboarding-read-back'],
    what: 'The read-back\'s verdict promises "everything on your list" and reads the whole curated catalogue instead, because at that step no list exists yet. The two sentences make different promises.',
    evidence:
      'docs/visual-comparison-read-back-drift-2026-08-22.md, the last of what it could not settle.',
    waitingOn: 'the captain, on what the verdict should read',
  },
  {
    surfaces: [
      'tasks',
      'day-late',
      'day-frost',
      'day-heat',
      'day-closing',
      'day-routine',
      'day-unconfirmed',
      'garden',
      'garden-space',
      'garden-allotment',
      'task-detail',
      'task-detail-expanded',
      'diary-filed',
    ],
    what: 'The task card headline is drawn at titleLarge everywhere. Token version 3.0.0 gave titleMedium a usage string that names "a task card in a list" outright, so every card in a list is one step too large.',
    evidence:
      'AGENTS.md, under "The design system"; the two steps\' own usage strings in packages/design-tokens/src/generated/tokens.json.',
    waitingOn: null,
  },
  {
    surfaces: ['tasks', 'day-late', 'day-closing', 'day-routine'],
    what: 'The kicker over a task card is not held to any cap. renderRule.kickerMaxChars is 28 and "Any time in the next {n} weeks" measures 29 to 32, and the design system\'s own drawn specimen is that same sentence, so the token and the specimen disagree.',
    evidence: 'AGENTS.md, under "Things that are load bearing".',
    waitingOn: 'the captain, on the wording',
  },
  {
    surfaces: ['day-heat'],
    what: 'A heat task takes the blue the task card defines as "weather you cannot argue with", because the status palette predates the heat family and states no hue for it.',
    evidence: 'AGENTS.md, under "The design system".',
    waitingOn: 'the design system, for a heat status hue',
  },
  {
    surfaces: ['signin', 'signin-returning', 'signin-working', 'signin-failed', 'signin-landed'],
    what: 'The mark over the sign-in card is a placeholder and says so in its own file. The design system has no logo, and the real icon and splash are their own queued work.',
    evidence: 'apps/app/src/ui/logo-placeholder.tsx.',
    waitingOn: 'a logo',
  },
  {
    surfaces: REACHED_BY_A_PRESS,
    what: "Every picture reached by pressing a control carries that control's focus ring, because the app draws the ring off React state cleared by onBlur and React listens for focusout rather than blur. It is an artefact of the harness and no picture is wrong about the app because of it, but it is frozen into the baseline and taking it off will move every one of those pictures.",
    evidence:
      'AGENTS.md, under "The visual harness"; measured across four surfaces in both palettes on 2026-08-12.',
    waitingOn: null,
  },
];
