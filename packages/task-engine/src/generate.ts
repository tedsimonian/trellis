import { isResting, type TaskCandidate } from '@trellis/domain';
import { ruleAcquire } from './rules/acquire.js';
import { ruleAskIfFinished } from './rules/ask-if-finished.js';
import { ruleConfirm, ruleObserveStage } from './rules/observe-confirm.js';
import { ruleGreenhouseCondition } from './rules/greenhouse-condition.js';
import { ruleGreenhouseVent } from './rules/greenhouse-vent.js';
import { heldForGoodIn, ruleTooLateNotice } from './rules/end-of-life.js';

import { type GenerationContext, type ResolvedPlanting, resolvePlantings } from './context.js';
import { type Builder, heldAsTooLate, type HeldCandidate } from './rules/builder.js';
import { plantingsHardeningOff, ruleHardenOff } from './rules/harden-off.js';
import { frostUrgencyForBand, ruleFrostProtect } from './rules/frost-protect.js';
import { ruleHeatProtect } from './rules/heat-protect.js';
import { rulePinch } from './rules/pinch.js';
import { rulePollinate } from './rules/pollinate.js';
import { rulePotOn } from './rules/pot-on.js';
import { ruleSupport } from './rules/support.js';
import { ruleThin } from './rules/thin.js';
import { ruleHarvest } from './rules/harvest.js';
import { TRANSPLANT_RULE } from './rules/transplant.js';
import { ruleSowDirect } from './rules/sow-direct.js';
import { ruleSowIndoor } from './rules/sow-indoor.js';
import { ruleSowSuccession } from './rules/sow-succession.js';
import {
  ruleWaterGreenhouse,
  ruleWaterIndoor,
  ruleWaterOutdoor,
  ruleWaterRounds,
} from './rules/water.js';

export { frostUrgencyForBand, plantingsHardeningOff };
export type { HeldCandidate };

export interface GenerationResult {
  readonly candidates: readonly TaskCandidate[];
  readonly held: readonly HeldCandidate[];
}

const CONTAINER_RULES: readonly ((builder: Builder, items: readonly ResolvedPlanting[]) => void)[] =
  [ruleFrostProtect, ruleHeatProtect];

function reportHardeningTooLate(builder: Builder, item: ResolvedPlanting): void {
  heldAsTooLate(builder, 'harden_off', item);
}

const RULES_THAT_OUTLIVE_THE_SEASON: readonly ((
  builder: Builder,
  item: ResolvedPlanting,
) => void)[] = [ruleSowDirect, ruleSowIndoor, TRANSPLANT_RULE, reportHardeningTooLate];

const RULES: readonly ((builder: Builder, item: ResolvedPlanting) => void)[] = [
  ruleSowDirect,
  ruleSowIndoor,
  TRANSPLANT_RULE,
  ruleGreenhouseCondition,
  ruleWaterOutdoor,
  ruleWaterIndoor,
  ruleWaterGreenhouse,
  ruleThin,
  rulePotOn,
  ruleSupport,
  rulePinch,
  rulePollinate,
  ruleSowSuccession,
];

const SPACE_RULES: readonly ((builder: Builder, items: readonly ResolvedPlanting[]) => void)[] = [
  ruleWaterRounds,
  ruleHardenOff,
  ruleGreenhouseVent,
  ruleHarvest,
  ruleAcquire,
  ruleObserveStage,
];

function spaceRulesFor(
  builder: Builder,
  items: readonly ResolvedPlanting[],
  going: readonly ResolvedPlanting[],
): void {
  for (const rule of SPACE_RULES) rule(builder, rule === ruleAcquire ? items : going);
}

function rulesFor(builder: Builder, item: ResolvedPlanting, heldFrom: Date | undefined): void {
  if (heldFrom !== undefined) ruleTooLateNotice(builder, item, heldFrom);
  const rules = heldFrom === undefined ? RULES : RULES_THAT_OUTLIVE_THE_SEASON;
  for (const rule of rules) rule(builder, item);
}

export function generateCandidates(context: GenerationContext): GenerationResult {
  if (isResting(context.space)) return { candidates: [], held: [] };
  const builder: Builder = {
    context,
    candidates: [],
    held: [],
    watering: [],
    waterSlot: null,
  };
  const items = resolvePlantings(context);
  const over = heldForGoodIn(context, items);
  const going = items.filter((item) => !over.has(item.planting.id));
  for (const rule of CONTAINER_RULES) rule(builder, going);
  for (const item of items) rulesFor(builder, item, over.get(item.planting.id));
  spaceRulesFor(builder, items, going);
  for (const item of going) ruleAskIfFinished(builder, item);
  ruleConfirm(builder, over);
  return { candidates: builder.candidates, held: builder.held };
}
