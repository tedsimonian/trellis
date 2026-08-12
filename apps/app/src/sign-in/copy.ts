/**
 * Every sentence the sign-in screen says, in one file.
 *
 * The same shape as `day/copy.ts`, `diary/copy.ts` and `garden/copy.ts`, and
 * for the same reason: `eslint.config.mjs` names each of them in the
 * folk-measure and hardcoded-unit gates, so prose the product speaks cannot be
 * written anywhere the gates are not watching.
 *
 * Every string here is the design system's own wording, taken from
 * `screens-sign-in.html` rather than written. That card is the one statement of
 * what this screen says, and it says three things: what the product will do,
 * what it will not ask for, and what it says when the sign-in did not happen.
 */

/** The product's own name, which is what the first-run screen is titled with. */
export const FIRST_RUN_TITLE = 'Trellis';

/**
 * What the product does, in the second person, in one line under the title.
 *
 * Two sentences, both inside the voice card's 18-word instruction cap. It is
 * the promise the prime directive makes, and it is the only claim on the
 * screen.
 */
export const FIRST_RUN_PROMISE =
  'Tell me where you live and what you have to grow in. I will tell you what to do, one thing at a time, all season.';

/**
 * What the screen says under the button on a first run.
 *
 * The whole of the rest of onboarding is questions, and this is the sentence
 * that says none of them is being asked yet.
 */
export const FIRST_RUN_NOTE = 'You will not be asked for anything else until it is needed.';

/**
 * The title for somebody who has signed in on this phone before.
 *
 * The card pairs it with a line about how long the gardener has been away and
 * that nothing has gone wrong. That line is not drawn here: it is a claim about
 * a garden, and no signed-out app has read one. The voice card's hardest rule
 * is that the agent sounds confident without inventing facts, so the sentence
 * arrives when the surface that can source it does.
 */
export const RETURNING_TITLE = 'Welcome back';

/**
 * What the returning gardener is reminded of, above the button.
 *
 * The provider is stated rather than guessed at, which is only honest because
 * `hasSignedInBefore` reads it from Play Services rather than assuming it.
 */
export const RETURNING_PROVIDER_LINE = 'You signed in with Google last time.';

/** The one control on the screen, at both runs. */
export const CONTINUE_WITH_GOOGLE = 'Continue with Google';

/** The same control while the sign-in is running, which is the verb it takes. */
export const SIGNING_YOU_IN = 'Signing you in';

/**
 * The heading over a sign-in that did not happen.
 *
 * The agent's own, always, and never the platform's. `screens-sign-in.html` is
 * explicit that the reason under it is a separate sentence: a heading that
 * carried the reason would be the platform speaking in the product's voice.
 */
export const COULD_NOT_SIGN_YOU_IN = 'I could not sign you in.';
