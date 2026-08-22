import { assertNever, type Planting, type StageKey } from '@trellis/domain';

/**
 * How far along a planting is, in the states the drawing has shapes for.
 *
 * The crop record's stage spine is eleven keys long because the engine reasons
 * over it; the glyph set is four stages plus a spent state because that is what
 * a drawing can tell apart at 44dp in sunlight. This module is the join, and it
 * is here rather than in a component because it is a rule about the data.
 *
 * One thing the drawing has to say is not a stage at all: a planting the
 * gardener has chosen and not yet put in. It is drawn, because it is a real
 * fact about the garden, and it is drawn as a site rather than as a plant. See
 * `garden-planned-planting.html`, which is the card for that whole state.
 *
 * Growth is drawn as height and mass rather than as detail, which is why the
 * five states are so far apart: a glyph that changed only its internal detail
 * between stages would be identical under glare.
 */

/** The five states the plant glyphs are drawn in. */
export type GrowthStage = 'sown' | 'seedling' | 'growing' | 'ready' | 'spent';

/** The state a planting the gardener has chosen and not yet put in is drawn as. */
export const PLANNED = 'planned' as const;

/**
 * What the drawing has to say about one planting, which is one state more.
 *
 * A crop the gardener chose and has not put in yet is a real fact about the
 * garden and the drawing states it, but it is not a growth stage: nothing is
 * growing. So it sits beside the five rather than inside them, and the drawing
 * gives it a mark of its own rather than the sown glyph. See
 * `ui/garden/planting-site.tsx`.
 */
export type DrawnState = typeof PLANNED | GrowthStage;

/**
 * Which drawn stage each key of the spine falls into.
 *
 * Sown and seedling are shared across every archetype on purpose: a lettuce
 * seedling and a chard seedling look the same, so they are drawn the same, and
 * a distinguishing detail there would be the interface inventing a fact.
 *
 * The last three keys are the perennial cycle, which no curated record reaches
 * yet. They are answered anyway, because a stage with no drawing would be a
 * blank patch of soil where a plant is: `establishment` is a first-year plant
 * that has not produced, `dormant` has no top growth at all, and `bud_break` is
 * growth resuming.
 */
const STAGE_BY_KEY: Readonly<Record<StageKey, GrowthStage>> = {
  sown: 'sown',
  germinated: 'seedling',
  seedling: 'seedling',
  vegetative: 'growing',
  flowering: 'growing',
  fruiting: 'ready',
  harvest: 'ready',
  senescence: 'spent',
  establishment: 'seedling',
  dormant: 'spent',
  bud_break: 'growing',
};

/**
 * What a planting is drawn as.
 *
 * A `planned` planting is a crop and a container the gardener has chosen and
 * nothing more, so it is drawn as a planting site rather than as a plant.
 * Drawing the sown mark for it would claim there is seed in that soil, which is
 * the one thing that mark is for, and drawing nothing at all was the screen
 * telling a gardener their bed was empty on the day they filled it.
 *
 * Every terminal status is drawn spent, and a plant that finished and a plant
 * that died are drawn identically. The difference is what the diary says about
 * it, not what the drawing claims: a dedicated dead-plant glyph would be the
 * interface passing judgement.
 *
 * @param planting - The planting.
 * @returns The state the drawing takes.
 */
export function drawnStateOf(planting: Planting): DrawnState {
  const status = planting.status;
  switch (status) {
    case 'planned':
      return PLANNED;
    case 'harvested':
    case 'failed':
    case 'removed':
      return 'spent';
    case 'active':
    case 'overwintering':
    case 'dormant':
      return STAGE_BY_KEY[planting.current_stage_key];
    default:
      return assertNever(status, 'drawnStateOf');
  }
}

/**
 * Whether a state draws the plant at its full size.
 *
 * The mature glyph overflows its cell, which is what turns five plants sitting
 * politely apart on an April grid into the closed canopy a bed actually has in
 * July. A spent plant does not: the gap it leaves behind is the fact worth
 * showing. Neither does a planting site, which is a mark on empty soil.
 *
 * @param state - The drawn state.
 * @returns True where the glyph overflows its cell.
 */
export function isFullGrown(state: DrawnState): boolean {
  return state === 'ready';
}

/**
 * Whether a state is a plant in the ground rather than a spot kept for one.
 *
 * The one question every count on the Garden tab turns on, asked here so that
 * the chips, the captions and the drawing cannot answer it three different ways.
 *
 * It narrows the type as well as answering the question, because what is left
 * once the site is out of the way is exactly the five growth stages. That is
 * what lets `group.ts` fold the drawing onto its chip through a table the
 * compiler holds complete, rather than through a run of guesses ending in
 * "growing".
 *
 * @param state - The drawn state.
 * @returns True where something is really there.
 */
export function isInTheGround(state: DrawnState): state is GrowthStage {
  return state !== PLANNED;
}

/**
 * The share a plant at its full size is given.
 *
 * One, which is the top of the ladder and the size the drawing has always given
 * it, because the mature overflow is applied on top of it and this must not move
 * that figure.
 */
const NOT_CLIMBING = 1;

/**
 * The share the two states that are not a growing plant are given: the bottom.
 *
 * A spent plant is the gap it left behind and a planting site is a mark on soil
 * with nothing in it, and taking the least room in its own cell is how a picture
 * says both. A spent plant was drawn at exactly the size of an established
 * growing plant until 2026-08-21, which is why a bed holding eleven picked
 * batches of radish and one still growing was drawn as twelve identical plants.
 *
 * The site takes it too, and takes it for a second reason: it stands where the
 * sown seed that replaces it will stand, and the bottom rung is where a sown
 * planting sits, so the picture does not jump on the morning it is sown.
 */
const NOT_A_GROWING_PLANT = 0;

/**
 * Whether a drawn state is a plant still on its way up.
 *
 * The four states the ladder runs through, which is every state that is really
 * a growing plant and is not yet at its full size.
 *
 * @param drawn - The drawn state.
 * @returns True where the plant is still climbing.
 */
function isClimbing(drawn: DrawnState): boolean {
  return drawn === 'sown' || drawn === 'seedling' || drawn === 'growing';
}

/**
 * How far along a list of climbing spine keys one key sits, as a share.
 *
 * Nought at the first key and one at the last, so the last stage before a plant
 * reaches its full size is drawn at exactly the size every plant was drawn at
 * before this ladder existed. A crop whose spine has one climbing stage, or a
 * key the spine does not carry, gets that same value, because there is no
 * ladder to climb and inventing a position on one would be the drawing making
 * up a fact.
 *
 * @param climbing - The climbing keys of a crop's own spine, in spine order.
 * @param key - Where the planting currently sits.
 * @returns The share, between nought and one.
 */
function shareAlong(climbing: readonly StageKey[], key: StageKey): number {
  const last = climbing.length - 1;
  const index = climbing.indexOf(key);
  if (last <= 0 || index < 0) return NOT_CLIMBING;
  return index / last;
}

/**
 * Whether a spine key is one the plant is still growing through.
 *
 * @param key - A key of a crop's stage spine.
 * @returns True where a plant at that key is still climbing.
 */
function isClimbingKey(key: StageKey): boolean {
  return isClimbing(STAGE_BY_KEY[key]);
}

/**
 * How far along its own crop's spine a planting has come, as a share.
 *
 * The one figure that lets a bed carrying several batches of one crop draw them
 * at the sizes their ages have earned. It is read off the planting's own
 * `current_stage_key` against the crop record's own spine, so nothing is
 * estimated from a date and no growth curve is invented: a batch sown in June
 * is smaller than one sown in April because the engine has moved it through
 * fewer stages, which is the same fact the task cards are built on.
 *
 * The spine's own length is what the share is taken against, so a radish with
 * four climbing stages and a tomato with five each use every rung they have.
 *
 * @param planting - The planting.
 * @param spine - The stage keys of its crop's own spine, in spine order.
 * @returns The share, one at the top of the ladder and nought at the bottom.
 */
export function growthShareOf(planting: Planting, spine: readonly StageKey[]): number {
  const drawn = drawnStateOf(planting);
  if (drawn === 'ready') return NOT_CLIMBING;
  if (!isClimbing(drawn)) return NOT_A_GROWING_PLANT;
  return shareAlong(spine.filter(isClimbingKey), planting.current_stage_key);
}
