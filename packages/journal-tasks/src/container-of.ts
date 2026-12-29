import type { Container, ContainerKind, ContainerMaterial, ContainerType } from '@trellis/domain';
import { containerBaseName, positiveInt } from '@trellis/domain';

import type { StoredContainer } from './stored-garden.js';

type ContainerForm = Pick<Container, 'kind' | 'type' | 'material'>;

const BED_FORM_BY_WORD: readonly (readonly [RegExp, ContainerType])[] = [
  [/\bground\b/i, 'ground'],
  [/\b(raised|pallet)\b/i, 'raised_bed'],
];

const PLANTER_MATERIALS: ReadonlyMap<string, ContainerMaterial | null> = new Map([
  ['plastic', 'plastic'],
  ['terracotta', 'terracotta'],
  ['clay', null],
]);

const PLOT: ContainerKind = 'plot';

const PLANTER: ContainerKind = 'container';

function bedFormOf(shape: string): ContainerForm | null {
  const type = BED_FORM_BY_WORD.find(([word]) => word.test(shape))?.[1];
  return type === undefined ? null : { kind: PLOT, type };
}

function planterFormOf(material: string): ContainerForm | null {
  const known = PLANTER_MATERIALS.get(material.trim().toLowerCase());
  if (known === undefined) return null;
  return known === null ? { kind: PLANTER } : { kind: PLANTER, material: known };
}

/**
 * Reads whether a stored container is a bed or a planter.
 *
 * @returns null when neither its shape nor its material settles that, because how much water it
 * holds and how deep it lets roots go both rest on the answer
 */
export function formOf(container: StoredContainer): ContainerForm | null {
  return bedFormOf(container.shape) ?? planterFormOf(container.material);
}

function givenName(container: StoredContainer): string | null {
  const name = container.name?.trim() ?? '';
  return name === '' ? null : name;
}

function numberedName(base: string, position: number, count: number): string {
  return count === 1 ? base : `${base} ${String(position)}`;
}

function plainNameAmong(container: StoredContainer, all: readonly StoredContainer[]): string {
  const base = baseNameOf(container);
  const alike = all.filter((other) => givenName(other) === null && baseNameOf(other) === base);
  return numberedName(base, alike.indexOf(container) + 1, alike.length);
}

function baseNameOf(container: StoredContainer): string {
  return containerBaseName(formOf(container) ?? { kind: PLANTER });
}

/**
 * Describes a stored container to the task engine.
 *
 * @param all - every container in the garden, so two without a name are told apart by number
 * @returns null when nothing says whether it is a bed or a planter
 */
export function containerOf(
  container: StoredContainer,
  all: readonly StoredContainer[],
): Container | null {
  const form = formOf(container);
  if (form === null) return null;
  return {
    id: container.id,
    ...form,
    label: givenName(container) ?? plainNameAmong(container, all),
    quantity: positiveInt(1),
  };
}
