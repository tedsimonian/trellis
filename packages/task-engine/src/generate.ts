import { isResting, type TaskCandidate } from '@trellis/domain';
import { ruleAcquire } from './rules/acquire.js';
import { ruleAskIfFinished } from './rules/ask-if-finished.js';
import { ruleFrostCheck } from './rules/frost-check.js';
import { ruleAssumedStage, ruleConfirm, ruleObserveStage } from './rules/observe-confirm.js';
import { ruleGreenhouseCondition } from './rules/greenhouse-condition.js';
import { ruleGreenhouseVent } from './rules/greenhouse-vent.js';
import { heldForGoodIn, ruleTooLateNotice } from './rules/end-of-life.js';

import {
  type GenerationContext,
  type HeldCandidate,
  type ResolvedPlanting,
  resolvePlantings,
} from './context.js';
import { type Builder } from './rules/builder.js';
import { reportHardeningTooLate, ruleHardenOff } from './rules/harden-off.js';
import { ruleFrostProtect } from './rules/frost-protect.js';
import { ruleHeatProtect } from './rules/heat-protect.js';
import { rulePinch } from './rules/pinch.js';
import { rulePollinate } from './rules/pollinate.js';
import { rulePotOn } from './rules/pot-on.js';
import { ruleSupport } from './rules/support.js';
import { ruleThin } from './rules/thin.js';
import { ruleHarvest } from './rules/harvest.js';
import { ruleTransplant } from './rules/transplant.js';
import { ruleSowDirect } from './rules/sow-direct.js';
import { ruleSowIndoor } from './rules/sow-indoor.js';
import { ruleSowSuccession } from './rules/sow-succession.js';
import { ruleWaterGreenhouse, ruleWaterIndoor, ruleWaterOutdoor } from './rules/water.js';
import { ruleWaterRounds } from './rules/water-rounds.js';

export interface GenerationResult {
  readonly candidates: readonly TaskCandidate[];
  readonly held: readonly HeldCandidate[];
}

const CONTAINER_RULES: readonly ((builder: Builder, items: readonly ResolvedPlanting[]) => void)[] =
  [ruleFrostProtect, ruleHeatProtect];

const RULES_THAT_OUTLIVE_THE_SEASON: readonly ((
  builder: Builder,
  item: ResolvedPlanting,
) => void)[] = [ruleSowDirect, ruleSowIndoor, ruleTransplant, reportHardeningTooLate];

const RULES: readonly ((builder: Builder, item: ResolvedPlanting) => void)[] = [
  ruleSowDirect,
  ruleSowIndoor,
  ruleTransplant,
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

type SpaceRule = (builder: Builder, items: readonly ResolvedPlanting[]) => void;

interface SpaceRuleEntry {
  readonly rule: SpaceRule;
  readonly sees: 'every_planting' | 'going_plantings';
}

const SPACE_RULES: readonly SpaceRuleEntry[] = [
  { rule: ruleWaterRounds, sees: 'going_plantings' },
  { rule: ruleHardenOff, sees: 'going_plantings' },
  { rule: ruleGreenhouseVent, sees: 'going_plantings' },
  { rule: ruleHarvest, sees: 'going_plantings' },
  { rule: ruleAcquire, sees: 'every_planting' },
  { rule: ruleObserveStage, sees: 'going_plantings' },
  { rule: ruleAssumedStage, sees: 'going_plantings' },
];

function spaceRulesFor(
  builder: Builder,
  items: readonly ResolvedPlanting[],
  going: readonly ResolvedPlanting[],
): void {
  const plantingsFor = { every_planting: items, going_plantings: going };
  for (const { rule, sees } of SPACE_RULES) rule(builder, plantingsFor[sees]);
}

function rulesFor(builder: Builder, item: ResolvedPlanting, heldFrom: Date | undefined): void {
  if (heldFrom !== undefined) ruleTooLateNotice(builder, item, heldFrom);
  const rules = heldFrom === undefined ? RULES : RULES_THAT_OUTLIVE_THE_SEASON;
  for (const rule of rules) rule(builder, item);
}

function askAfterTheSeason(builder: Builder, item: ResolvedPlanting): void {
  ruleAskIfFinished(builder, item);
  ruleFrostCheck(builder, item);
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
  for (const item of going) askAfterTheSeason(builder, item);
  ruleConfirm(builder, over);
  return { candidates: builder.candidates, held: builder.held };
}
