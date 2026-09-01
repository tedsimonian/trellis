/**
 * Every word the app says when it could not start.
 *
 * **The design system draws no screen for this**, so every string here is an
 * extension and each is staged for hand-back in
 * `docs/design-requests/2026-09-01-the-app-could-not-start.md`. They are written
 * to the voice rules the rest of the product is held to: first person, no code
 * in the prose, and none of the three words `voice-rules.html` bans.
 *
 * **The heading and the sentence are the gardener's, and what is under them is
 * not.** A gardener who meets this screen is told what it means for their
 * garden and what to try; the message and the stack below are a maintainer's and
 * are the raw words of whatever threw, because a reason rewritten into product
 * voice is a reason nobody can act on. That is the one place in the product
 * where those two audiences share a screen, and it is why the labels over the
 * lower half say plainly who they are for.
 */

/** The heading, in the shape `day/copy.ts` already states a failure in. */
export const COULD_NOT_START_HEADING = 'I could not start';

/**
 * What it means for the garden, and the one thing worth trying.
 *
 * The garden really is safe, and that is a property rather than a reassurance:
 * a garden lives on the account and on the device store, and nothing here has
 * written to either.
 */
export const COULD_NOT_START_SENTENCE =
  'Nothing in your garden has been lost. Closing this and opening it again is worth trying. What is below is for whoever looks after the app.';

/** The legend over the raw message. */
export const WHAT_STOPPED_IT = 'What stopped it';

/** The legend over the stack. */
export const WHERE_IT_STOPPED = 'Where it stopped';

/**
 * What stands under that legend where the thrown thing carried no stack.
 *
 * Only an `Error` carries one, so this is an ordinary answer rather than a
 * second failure, and saying so is better than an empty block a reader would
 * take for a screen that did not finish drawing.
 */
export const NO_STACK_RECORDED = 'Nothing was recorded about where it stopped.';
