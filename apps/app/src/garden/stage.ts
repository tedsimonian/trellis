import { assertNever, type Planting, type StageKey } from '@trellis/domain';

/**
 * How far along a planting is, in the states the product has words for.
 *
 * The crop record's stage spine is eleven keys long because the engine reasons
 * over it; this is four stages plus a spent state, because that is what the
 * design system publishes a word for. The set was drawn as five silhouettes
 * until the captain's playtest of 3 September 2026 took the drawing off the
 * Garden tab, and it is unchanged by that: what a gardener is told about one
 * plant is the same fold of the same spine, said rather than drawn. This module
 * is the join, and it is here rather than in a component because it is a rule
 * about the data.
 *
 * One thing the product has to say is not a stage at all: a planting the
 * gardener has chosen and not yet put in. It is stated, because it is a real
 * fact about the garden, and it is stated as a plant to plant rather than as a
 * plant. See `garden-planned-planting.html`, which is the card for that whole
 * state.
 */

/** The five states a plant is said to be in. */
export type GrowthStage = 'sown' | 'seedling' | 'growing' | 'ready' | 'spent';

/** The state a planting the gardener has chosen and not yet put in carries. */
export const PLANNED = 'planned' as const;

/**
 * What the product has to say about one planting, which is one state more.
 *
 * A crop the gardener chose and has not put in yet is a real fact about the
 * garden and the product states it, but it is not a growth stage: nothing is
 * growing. So it sits beside the five rather than inside them, and it is given a
 * line of its own rather than the sown one. Nothing in the app draws a mark for
 * it since 11 September 2026: the chip row the add-planting screen carried was
 * the last row that had one, and what replaced it is the plant list the Garden
 * tab draws, whose rows say where a plant has got to in words.
 */
export type DrawnState = typeof PLANNED | GrowthStage;

/**
 * Which drawn stage each key of the spine falls into.
 *
 * Sown and seedling are shared across every archetype on purpose: a lettuce
 * seedling and a chard seedling are at the same point of their own spines, so
 * they are said the same way, and a distinguishing word there would be the
 * product inventing a fact.
 *
 * The last three keys are the perennial cycle, which no curated record reaches
 * yet. They are answered anyway, because a stage with no fold would leave a row
 * saying nothing about a plant that is really there: `establishment` is a
 * first-year plant that has not produced, `dormant` has no top growth at all,
 * and `bud_break` is growth resuming.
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
 * Whether a state is a plant in the ground rather than a spot kept for one.
 *
 * The one question every count on the Garden tab turns on, asked here so that
 * the counts, the rows and the setup control cannot answer it three different
 * ways.
 *
 * It narrows the type as well as answering the question, because what is left
 * once the site is out of the way is exactly the five growth stages. That is
 * what lets `group.ts` fold a planting onto its label through a table the
 * compiler holds complete, rather than through a run of guesses ending in
 * "growing".
 *
 * @param state - The drawn state.
 * @returns True where something is really there.
 */
export function isInTheGround(state: DrawnState): state is GrowthStage {
  return state !== PLANNED;
}
