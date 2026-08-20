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
 * fact about the garden, and it is drawn as a site rather than as a plant.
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
 * @param state - The drawn state.
 * @returns True where something is really there.
 */
export function isInTheGround(state: DrawnState): boolean {
  return state !== PLANNED;
}
