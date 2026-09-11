import type { GardenCap } from '@trellis/domain';

import { countWordCapitalised } from '../day/copy';

/**
 * What the agent says when a gardener reaches what their plan holds.
 *
 * **Every string here is an extension to the design system, and every one is
 * marked as one.** The system writes no tier voice at all: there is no card for
 * a plan, a ceiling or an upgrade, and a search of all thirty-odd cards for the
 * words a paywall would use turns up nothing but an iOS entitlement in the
 * notifications card. That gap is staged for hand-back in
 * `docs/design-requests/2026-08-13-reaching-a-cap.md` rather than closed here.
 *
 * So each sentence is assembled out of vocabulary the system does publish
 * rather than written fresh, and the rules it is held to are `voice-rules.html`:
 * the agent's own *I* for what it decided and *you* for what the gardener has,
 * the action first with the reason behind it, a number rather than an adjective,
 * eighteen words then a full stop, and none of the banned words. **No price, no
 * currency mark, no total and no shop**, which is voice rule 7 and the one rule
 * a sentence about money is most likely to break: the product says what
 * something needs and stops there. Naming the paid plan is not naming a price.
 *
 * It is in its own `copy.ts` for the reason the other six are:
 * `eslint.config.mjs` names each of them in the folk-measure and hardcoded-unit
 * gates, so prose the product speaks cannot be written anywhere the gates are
 * not watching.
 *
 * **No gardener has read any of it since 18 August 2026.** No plan is in force
 * while the MVP is being tested, so no ceiling is reached and every surface
 * that would say one of these draws nothing instead; `MVP_ALLOWANCES` in
 * `@trellis/domain` carries the direction. The sentences are kept and kept
 * gated, because they come back with the plan and re-deriving them from the
 * voice rules a second time would not produce the same words.
 */

/** What each ceiling counts, singular and plural, in the words a gardener uses. */
const CAP_NOUN: Readonly<Record<GardenCap, { readonly one: string; readonly many: string }>> = {
  // The system's own word on every surface that speaks about one: the garden
  // overview adds "a space", the purpose row is headed "This space".
  spaces: { one: 'space', many: 'spaces' },
  // `component-container-spec.html` names the thing a plant grows in.
  containers: { one: 'container', many: 'containers' },
  // The unit the gardener acts on: one sowing, one bed, one row. The captain
  // settled the word itself on 10 August 2026.
  plantings: { one: 'planting', many: 'plantings' },
};

/**
 * The number and the noun, which every sentence below opens on.
 *
 * @param cap - Which ceiling.
 * @param count - How many.
 * @returns The phrase, such as "Three containers".
 */
function counted(cap: GardenCap, count: number): string {
  const noun = CAP_NOUN[cap];
  return `${countWordCapitalised(count)} ${count === 1 ? noun.one : noun.many}`;
}

/**
 * What the gardener has reached, with the number in it.
 *
 * **An extension to the design system, marked as one.** It is built to voice
 * rule 3, which asks for a number rather than an adjective, and to the shape
 * `component-states.html` gives every heading that reports something: the
 * agent's own words, stating the position rather than apologising for it.
 *
 * @param cap - Which ceiling.
 * @param ceiling - What the plan holds in total.
 * @returns The heading.
 */
export function capHeading(cap: GardenCap, ceiling: number): string {
  return `${counted(cap, ceiling)} is what your plan holds`;
}

/**
 * The same, said about what a flow may still describe rather than about a total.
 *
 * **An extension to the design system, marked as one.** Two headings and not
 * one, because the two say different things and only one of them is true on
 * each surface. A gardener stopped at the door is told what their plan holds,
 * which is a fact about the plan. A gardener part way through describing a space
 * is told what is left for that space, which is a fact about the garden they
 * already have; stating the total there would be arithmetic the screen makes
 * them do.
 *
 * @param cap - Which ceiling.
 * @param left - How many more the plan has room for.
 * @returns The heading.
 */
export function roomHeading(cap: GardenCap, left: number): string {
  return `${counted(cap, left)} is what your plan has room for`;
}

/**
 * What the agent says when a gardener asks for a space their plan does not hold.
 *
 * **An extension to the design system, marked as one.** Two sentences, in the
 * order voice rule 1 asks for: what happens next, then what is still true.
 * `component-states.html` requires the second of those of every message the
 * agent has to give, which is why the failure card states what is safe as well
 * as what did not happen.
 */
export const ADDING_A_SPACE_IS_PAID =
  'Adding a space comes with the paid plan. Everything you already have carries on as it is.';

/**
 * The same, when what the gardener asked for is one more container in a bed they
 * already have.
 *
 * **An extension to the design system, marked as one.** `garden-containers.html`
 * draws the flow this stands in front of and writes no sentence for a plan that
 * holds no more, so this is built the way the two beside it were: only the
 * subject moves, because a screen reached by pressing *Add a container* cannot
 * open by saying what adding a space costs, and the second sentence is the
 * published one unchanged, because what is still true is the same fact whichever
 * of the three was asked for. Staged in
 * `docs/design-requests/2026-08-25-a-container-a-plan-does-not-hold.md`.
 */
export const ADDING_A_CONTAINER_IS_PAID =
  'Adding a container comes with the paid plan. Everything you already have carries on as it is.';

/**
 * The same, when what the gardener asked for is one more plant in a space they
 * already have.
 *
 * **An extension to the design system, marked as one.** Taken as written from
 * `scenario-add-planting.html`, which draws this card in full and says the shape
 * "is `adding a space`'s own and is followed without change". Only the subject
 * moves, for the reason it has to: a screen reached by pressing *Add a plant*
 * cannot open by saying what adding a space costs. The second sentence is the
 * published one, unchanged, because what is still true is the same fact either
 * way.
 */
export const GROWING_MORE_IS_PAID =
  'Growing more comes with the paid plan. Everything you already have carries on as it is.';

/**
 * What the agent says under the question that asks how many containers there
 * are.
 *
 * **An extension to the design system, marked as one.** It sits above the
 * answers rather than under them, which is the placement rule the failure card
 * already sets: the control the message is about is the thing underneath it, and
 * a reason printed after the answers is a reason read too late.
 */
export const CONTAINER_ROOM_NOTE =
  'So I am offering no more than that. A bigger garden comes with the paid plan.';

/**
 * What the agent says on the shortlist once every planting the plan has room
 * for is ticked.
 *
 * **An extension to the design system, marked as one.** It offers the one thing
 * the gardener can still do rather than telling them to stop, which is
 * `voice-rules.html`'s fifth rule read as closely as a ceiling allows: the
 * choosing is still theirs, and unticking is how they change their mind.
 */
export const PLANTING_ROOM_NOTE =
  'Untick one to swap it. A bigger garden comes with the paid plan.';
