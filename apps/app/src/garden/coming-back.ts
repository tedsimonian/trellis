import { wasRestedWhileAway, type GardenSpace } from '@trellis/domain';

import {
  I_STOPPED_WHILE_YOU_WERE_AWAY,
  NO_LEAVE_IT_RESTING,
  ONLY_YOU_KNOW_WHAT_IS_OUT_THERE,
  pickItUpLine,
  WHATEVER_YOU_SAY_NOTHING_MOVES,
  YES_PICK_IT_UP,
} from './copy';
import type { RestAnswer, RestingScreen } from './resting';

/**
 * What the product asks when a gardener comes back to a garden it put down.
 *
 * The captain asked for it on 25 August 2026: "you will need follow up questions
 * after an unpause, to make sure we leave off where the current state of the
 * garden is."
 *
 * **An unpause is its own moment.** A bed the product rested is not picked back
 * up by the gardener opening the app, and it is not picked back up where the
 * plan was when they left: the plan behind it is a whole season old, every window
 * it was built around has closed, and the forecast under it is a year stale. So
 * the bed stays resting until somebody answers, and the answer is what rebuilds
 * it, against this week's weather.
 *
 * **It asks about the bed and asks nothing about any plant.** That is the
 * captain's own limit restated: nothing may guess a plant forward or end one on
 * the strength of time having passed. Every honest question about one plant is
 * one this product already publishes as `voice-is-it-finished.html`, so asking it
 * again from here would be two askings of one question in two different voices.
 * What that leaves open is written down: a hardy crop the account still holds as
 * `active` through a whole absence is still held that way afterwards, and
 * `packages/task-engine/src/finished.ts` is the surface that settles it. Its two
 * triggers are an empty-handed run and a published picking period, and neither
 * counts a season nobody was there for, so reaching such a plant is a third
 * trigger on that question rather than a second question here.
 *
 * Pure, and it reads one field on each bed. Nothing here writes anything or
 * reads a clock.
 */

/** The bed the question is about, and what the product has to say about it. */
export interface ComingBack {
  /** The bed, by the identifier the device knows it by. */
  readonly spaceId: string;
  /** What the gardener calls it, which the band names so they know which bed. */
  readonly spaceName: string;
  /** The day the product rested it, as `YYYY-MM-DD`. */
  readonly since: string;
}

/**
 * The one bed the day is asking about, or null where it is asking about none.
 *
 * One at a time and never a list, for the reason `gardenRestOffer` answers with
 * one: the band is one sentence naming one bed. A gardener whose whole garden was
 * rested answers one bed a morning, which is the same cost that card already
 * accepts and states.
 *
 * The garden's own order, which is the order the beds were added, because every
 * bed the product rested was rested on the same morning by the same absence and
 * any ranking between them would be a claim this product cannot make.
 *
 * **The mark is what makes this end.** `rested_while_away_on` says two things at
 * once and both are the same fact: the rest was the product's, and this question
 * is still owed. Every answer clears it, whichever way it was answered, so a bed
 * is asked about once and a gardener who never answers is asked again rather than
 * having the product decide for them a second time.
 *
 * @param spaces - Every space the garden holds.
 * @returns The question, or null.
 */
export function comingBackQuestion(spaces: readonly GardenSpace[]): ComingBack | null {
  for (const space of spaces) {
    const since = space.resting_since;
    if (since === undefined || !wasRestedWhileAway(space)) continue;
    return { spaceId: space.id, spaceName: space.name, since };
  }
  return null;
}

/**
 * The screen the band opens.
 *
 * The resting screen with the question's own two sentences in front of it, which
 * is exactly the shape `restOfferScreen` already takes: one drawing of the two
 * answers rather than two, and the block above them is what differs. So there is
 * one implementation of resting a bed and three doors into it.
 *
 * **Neither answer is marked.** The product raised this screen, so marking the
 * answer the bed happens to stand on would be marking the product's own decision
 * as though the gardener had made it, which is the whole thing this question
 * exists to undo.
 *
 * The answers say what they mean rather than restating the question, for the
 * reason the offer's do: `Yes` here means pick the bed up and `Yes` on the
 * settings screen means keep planning for it, so a bare yes and no would mean
 * opposite things on two screens a gardener reaches from one bed.
 *
 * @param question - The bed and the day the product rested it.
 * @returns The screen.
 */
export function comingBackScreen(question: ComingBack): RestingScreen {
  return {
    question: pickItUpLine(question.spaceName),
    body: I_STOPPED_WHILE_YOU_WERE_AWAY,
    reason: ONLY_YOU_KNOW_WHAT_IS_OUT_THERE,
    choices: [
      { answer: 'tend', label: YES_PICK_IT_UP },
      { answer: 'rest', label: NO_LEAVE_IT_RESTING },
    ],
    promise: WHATEVER_YOU_SAY_NOTHING_MOVES,
    standing: null,
  };
}

/**
 * What the bed is resting since once the gardener has answered, which is null
 * where they picked it back up.
 *
 * The whole of what answering writes, and it is deliberately the same value the
 * bed's own settings row writes: this goes through `withResting` like every other
 * answer about a bed resting, so there is one write path and the mark is cleared
 * by the same function that clears it for the settings row. **Neither answer
 * touches a plant**, which is why an unanswered question changes nothing at all:
 * the bed stays resting, the mark stays on it, and the question comes back.
 *
 * Picking it up hands the bed to the plan, and the caller rebuilds that plan from
 * today rather than resuming the one it left.
 *
 * Leaving it resting keeps the day the product wrote rather than today's, because
 * that day is when the bed really stopped being planned for and the band on it
 * says so. What changes is whose rest it is: the gardener has now said it, so the
 * product stops asking and the band reads as any other rest does.
 *
 * @param question - The bed and the day the product rested it.
 * @param answer - What the gardener said.
 * @returns The day the bed is resting since, or null.
 */
export function restingAfterComingBack(question: ComingBack, answer: RestAnswer): string | null {
  return answer === 'rest' ? question.since : null;
}
