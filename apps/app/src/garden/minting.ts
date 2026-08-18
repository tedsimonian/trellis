/**
 * One garden minted at a time on this handset, whoever is asking.
 *
 * `create_garden` mints a new garden on every call, because a garden carries no
 * identity of its own before the call and a second call could only guess whether
 * it was being asked to repeat itself or to add a second bed. Nothing retries
 * for that reason, and `garden/catch-up.ts` writes a garden only after reading
 * the account and finding no row that answers to it.
 *
 * **That read is worth nothing if another write is in the air while it runs.**
 * Setting up plants the season on the device and only then hands the garden
 * over, so the catch-up's own trigger fires while setting up's write is still
 * out: it would read an account the write has not reached yet, find nothing,
 * and mint a second garden for a gardener who is about to have one. Two
 * catch-ups overlapping do the same thing to each other.
 *
 * So every act that can mint takes its turn here, and each one runs with the
 * one before it finished. A turn covers the read as well as the write wherever
 * the read is what decides the write, which is why the catch-up takes one turn
 * for its whole run rather than one per call it makes.
 *
 * **A queue rather than one shared attempt.** Two callers minting two different
 * gardens both have work to do, and handing the second one the first one's
 * answer would report a garden as written that nothing wrote. So a caller waits
 * and then runs, rather than joining what is already running.
 *
 * In-process and nothing else, because a phone runs one copy of this app and
 * the app is what holds the season. Two handsets signed into one account are
 * two gardens by the gardener's own hand, which is not something a lock could
 * tell apart from this.
 */

/** Swallows whatever a turn ended with, so the queue never carries a refusal on. */
function settled(): void {
  // Nothing. What a turn produced belongs to whoever asked for it, and the queue
  // only needs to know that it is over.
}

/**
 * The turns already taken, which the next one waits behind.
 *
 * It never rejects, so a turn that ended badly delays the next one and does
 * nothing worse than that.
 */
let queue: Promise<void> = Promise.resolve();

/**
 * Runs one act that can mint a garden, once every earlier one has finished.
 *
 * @param act - The act, which is a write or a read the write depends on.
 * @returns Whatever the act produced.
 */
export function mintOneAtATime<T>(act: () => Promise<T>): Promise<T> {
  const turn = queue.then(act, act);
  queue = turn.then(settled, settled);
  return turn;
}
