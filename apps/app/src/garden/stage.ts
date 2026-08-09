import { assertNever, type Planting, type StageKey } from '@trellis/domain';

/**
 * How far along a planting is, in the five states the drawing has shapes for.
 *
 * The crop record's stage spine is eleven keys long because the engine reasons
 * over it; the glyph set is four stages plus a spent state because that is what
 * a drawing can tell apart at 44dp in sunlight. This module is the join, and it
 * is here rather than in a component because it is a rule about the data.
 *
 * Growth is drawn as height and mass rather than as detail, which is why the
 * five states are so far apart: a glyph that changed only its internal detail
 * between stages would be identical under glare.
 */

/** The five states the plant glyphs are drawn in. */
export type GrowthStage = 'sown' | 'seedling' | 'growing' | 'ready' | 'spent';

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
 * The stage a planting is drawn at, or null when it is not in the ground.
 *
 * A `planned` planting is a crop and a space the gardener has chosen and nothing
 * more, so the plot draws nothing for it. Drawing the sown mark would claim
 * there is seed in that soil, which is the one thing the mark is for.
 *
 * Every terminal status is drawn spent, and a plant that finished and a plant
 * that died are drawn identically. The difference is what the diary says about
 * it, not what the drawing claims: a dedicated dead-plant glyph would be the
 * interface passing judgement.
 *
 * @param planting - The planting.
 * @returns The drawn stage, or null where there is nothing to draw.
 */
export function growthStageOf(planting: Planting): GrowthStage | null {
  const status = planting.status;
  switch (status) {
    case 'planned':
      return null;
    case 'harvested':
    case 'failed':
    case 'removed':
      return 'spent';
    case 'active':
    case 'overwintering':
    case 'dormant':
      return STAGE_BY_KEY[planting.current_stage_key];
    default:
      return assertNever(status, 'growthStageOf');
  }
}

/**
 * Whether a stage draws the plant at its full size.
 *
 * The mature glyph overflows its cell, which is what turns five plants sitting
 * politely apart on an April grid into the closed canopy a bed actually has in
 * July. A spent plant does not: the gap it leaves behind is the fact worth
 * showing.
 *
 * @param stage - The drawn stage.
 * @returns True where the glyph overflows its cell.
 */
export function isFullGrown(stage: GrowthStage): boolean {
  return stage === 'ready';
}
