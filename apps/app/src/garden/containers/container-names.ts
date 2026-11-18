import {
  bandById,
  bandLabel,
  containerBaseName,
  type ContainerForm,
  type ContainerKind,
  depthBands,
  type UnitPreferences,
} from '@trellis/domain';

import type { ContainerPlan } from '../../model/onboarding-answers';
import { sentenceCase } from '../../model/words';
import {
  BAND_JOINER,
  CONTAINER_PLURAL,
  CONTAINER_SINGULAR,
  CONTAINER_TYPE_NOUN,
  DEEPER_THAN,
  EITHER_KIND,
  ofSoil,
  UNDER,
} from '../setup/onboarding-copy';

export function containerCountNoun(kind: ContainerKind | null, count: number): string {
  if (kind === null) return count === 1 ? EITHER_KIND.one : EITHER_KIND.many;
  return count === 1 ? CONTAINER_SINGULAR[kind] : CONTAINER_PLURAL[kind];
}

export function objectNoun(kind: ContainerKind, type: ContainerForm | null, count: number): string {
  if (type === null) return containerCountNoun(kind, count);
  const noun = CONTAINER_TYPE_NOUN[type];
  return count === 1 ? noun.one : noun.many;
}

export function containerDepthLine(plan: ContainerPlan, units: UnitPreferences): string | null {
  if (plan.depthBandId === null) return null;
  const band = bandById(depthBands(units.length), plan.depthBandId);
  const label = bandLabel(band, units, UNDER, DEEPER_THAN, BAND_JOINER);
  return band.to === null ? label : ofSoil(label);
}

export function defaultContainerName(
  container: { readonly kind: ContainerKind; readonly type?: ContainerForm | null | undefined },
  taken: readonly string[],
): string {
  const base = sentenceCase(containerBaseName(container));
  const numbered = (name: string): boolean =>
    name.startsWith(`${base} `) && /^\d+$/.test(name.slice(base.length + 1));
  if (!taken.includes(base) && !taken.some(numbered)) return base;
  let ordinal = 1;
  while (taken.includes(`${base} ${String(ordinal)}`)) ordinal += 1;
  return `${base} ${String(ordinal)}`;
}

export function defaultNamesFor(plans: readonly ContainerPlan[]): readonly string[] {
  const bases = plans.map((plan) => sentenceCase(containerBaseName(plan)));
  return bases.map((base, at) => {
    if (bases.filter((other) => other === base).length === 1) return base;
    return `${base} ${String(bases.slice(0, at + 1).filter((other) => other === base).length)}`;
  });
}

export function savedContainerName(plan: ContainerPlan, plans: readonly ContainerPlan[]): string {
  return defaultNamesFor(plans)[plans.indexOf(plan)] ?? sentenceCase(containerBaseName(plan));
}

export function shownContainerName(plan: ContainerPlan, plans: readonly ContainerPlan[]): string {
  const saved = savedContainerName(plan, plans);
  if (plan.count === 1) return saved;
  return sentenceCase(objectNoun(plan.kind, plan.type, plan.count));
}

export function numberedContainerName(
  plan: ContainerPlan,
  plans: readonly ContainerPlan[],
): string | null {
  const given = plan.name?.trim() ?? '';
  const name = given === '' ? savedContainerName(plan, plans) : given;
  return /^\D.* \d+$/.test(name) ? name : null;
}
