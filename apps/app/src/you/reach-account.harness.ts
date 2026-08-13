import { ACCOUNT_DEFAULT_REACH, type Reach } from './reach';

/**
 * What the account says about being reached, answered locally so the harness can
 * photograph both of its states.
 *
 * `metro.config.js` resolves this file in place of `reach-account.ts` when the
 * visual harness asks it to, and never otherwise.
 *
 * **This one does not delegate, and that is the difference from
 * `google-auth.harness.ts`.** Those two calls fail in a browser exactly as they
 * would on a phone with no Play Services, so delegating costs nothing. The
 * session the harness seeds is a stub the real project would refuse, so a real
 * read here answers nothing at all: the row would be missing from every picture
 * of the You tab, which is not a state the app has.
 *
 * The write is swallowed for the same reason. Nothing is being changed on an
 * account that does not exist, and a rejected write would put the screen's
 * failure card in a picture of its resting state.
 *
 * What it does not stand in for is any drawing. The row, the screen, both
 * controls and every sentence are the real ones.
 */

/**
 * Where the harness names which state it wants. Device storage, as the others
 * are.
 *
 * `message-entry.harness.ts` reads the same key, because the two answers are one
 * request: a surface about this screen says which state to draw it in, and a
 * surface that is not says nothing and gets the row the app draws.
 */
export const HARNESS_REACH_KEY = 'trellis.harness.reach.v1';

/** The state that switches the daily message off. Anything else is the account default. */
const SWITCHED_OFF = 'off';

/**
 * The stored answer this run stands in for.
 *
 * Read at module load, because the row is drawn on the first frame the You tab
 * paints and an asynchronous read would draw the group without it first.
 */
const ASKED: Reach = (() => {
  let flag: string | null = null;
  try {
    flag = globalThis.localStorage.getItem(HARNESS_REACH_KEY);
  } catch {
    return ACCOUNT_DEFAULT_REACH;
  }
  return flag === SWITCHED_OFF
    ? { ...ACCOUNT_DEFAULT_REACH, enabled: false }
    : ACCOUNT_DEFAULT_REACH;
})();

/**
 * What the account says about reaching this gardener.
 *
 * @returns Whichever of the two states the harness asked for.
 */
export async function readReach(): Promise<Reach> {
  return await Promise.resolve(ASKED);
}

/**
 * Stores a change to it, which here is nothing.
 *
 * It takes no argument at all rather than an unused one, because there is
 * nothing to do with the answer and a parameter named to be ignored reads as an
 * oversight. The caller passes one and TypeScript allows it: a function of fewer
 * parameters is assignable to a type that supplies more.
 */
export async function writeReach(): Promise<void> {
  await Promise.resolve();
}
