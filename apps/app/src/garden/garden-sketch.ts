import { containersNamed, type ContainerKind, type Exposure } from '@trellis/domain';

import type { ContainerPlan, OnboardingAnswers } from '../model/onboarding-answers';
import { plantCountLabel } from './copy';
import { EXPOSURE_LABEL, gardenSoFar } from './setup/onboarding-copy';

export const MOST_TILES = 4;

const MOST_PLANTS_A_TILE = 3;

export interface SketchTile {
  readonly key: string;
  readonly kind: ContainerKind;
  readonly count: number;
  readonly plants: readonly string[];
}

export interface GardenSketch {
  readonly town: string | null;
  readonly frame: Exposure | null;
  readonly tiles: readonly SketchTile[];
  readonly hiddenTiles: number;
  readonly loosePlants: readonly string[];
  readonly summary: string;
}

const KINDS: readonly ContainerKind[] = ['plot', 'container'];

function containerParts(plans: readonly ContainerPlan[]): readonly string[] {
  return KINDS.flatMap((kind) => {
    const count = plans
      .filter((plan) => plan.kind === kind)
      .reduce((sum, plan) => sum + plan.count, 0);
    return count > 0 ? [containersNamed(kind, count)] : [];
  });
}

function picksPart(answers: OnboardingAnswers): readonly string[] {
  return answers.picks.length === 0 ? [] : [plantCountLabel(answers.picks.length)];
}

function townPart(answers: OnboardingAnswers, namesTown: boolean): readonly string[] {
  return answers.place === null || !namesTown ? [] : [answers.place.location.label];
}

function summaryOf(
  answers: OnboardingAnswers,
  plans: readonly ContainerPlan[],
  names: { readonly town: boolean; readonly containers: boolean },
): string {
  return gardenSoFar([
    ...townPart(answers, names.town),
    ...(answers.exposure === null ? [] : [EXPOSURE_LABEL[answers.exposure]]),
    ...(names.containers ? containerParts(plans) : []),
    ...picksPart(answers),
  ]);
}

export function savedFactsOf(
  answers: OnboardingAnswers,
  allPlans: readonly ContainerPlan[],
): readonly string[] {
  const containers = containerParts(allPlans.filter((plan) => plan.slugs.length > 0));
  return [
    ...(answers.place === null ? [] : [answers.place.location.label]),
    ...(containers.length === 0 ? [] : [containers.join(', ')]),
    ...picksPart(answers),
  ];
}

export function sketchOf(
  answers: OnboardingAnswers,
  allPlans: readonly ContainerPlan[],
  names: { readonly town: boolean; readonly containers: boolean },
): GardenSketch {
  const plans = allPlans.filter((plan) => plan.slugs.length > 0);
  const tiles = plans.map((plan) => ({
    key: plan.key,
    kind: plan.kind,
    count: plan.count,
    plants: plan.slugs.slice(0, MOST_PLANTS_A_TILE),
  }));
  const housed = new Set(plans.flatMap((plan) => plan.slugs));
  return {
    town: answers.place?.location.label ?? null,
    frame: answers.exposure,
    tiles: tiles.slice(0, MOST_TILES),
    hiddenTiles: Math.max(tiles.length - MOST_TILES, 0),
    loosePlants: answers.picks.filter((slug) => !housed.has(slug)).slice(0, MOST_PLANTS_A_TILE),
    summary: summaryOf(answers, plans, names),
  };
}
