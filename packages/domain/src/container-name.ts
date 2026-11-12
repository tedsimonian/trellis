import type { ContainerKind, ContainerType } from './generated/enums.js';
import type { Container } from './garden.js';

const NAME_BY_TYPE: Readonly<Record<ContainerType, string>> = {
  pot: 'pot',
  tub: 'tub',
  tray: 'tray',
  grow_bag: 'grow bag',
  ground: 'open ground',
  raised_bed: 'raised bed',
};

const NAME_BY_KIND: Readonly<Record<ContainerKind, string>> = {
  container: 'planter',
  plot: 'bed',
};

const MADE_BEFORE_PLAIN_NAMES =
  /^(?:one|two|three|four|five|six|seven|eight|nine|ten|\d+) (?:[\d /]+(?:cm|-inch|in) )?(?:planters?|beds?|containers?|plots?)$/;

export function containerBaseName(held: {
  readonly kind: ContainerKind;
  readonly type?: ContainerType | null | undefined;
}): string {
  return held.type === undefined || held.type === null
    ? NAME_BY_KIND[held.kind]
    : NAME_BY_TYPE[held.type];
}

function isBaseOrNumbered(plain: string, base: string): boolean {
  return plain === base || new RegExp(`^${base} \\d+$`).test(plain);
}

export function containerInASentence(held: Pick<Container, 'kind' | 'type' | 'label'>): string {
  const base = containerBaseName(held);
  const label = held.label.trim();
  const plain = label.toLowerCase();
  if (plain === base) return `your ${plain}`;
  if (isBaseOrNumbered(plain, base)) return `your ${label}`;
  if (MADE_BEFORE_PLAIN_NAMES.test(plain)) return `your ${base}`;
  return `your ${label}`;
}

export function hasAPlainName(held: Pick<Container, 'kind' | 'type' | 'label'>): boolean {
  const plain = held.label.trim().toLowerCase();
  return isBaseOrNumbered(plain, containerBaseName(held)) || MADE_BEFORE_PLAIN_NAMES.test(plain);
}

export function isNumberedName(held: Pick<Container, 'kind' | 'type' | 'label'>): boolean {
  const base = containerBaseName(held);
  const plain = held.label.trim().toLowerCase();
  return plain !== base && isBaseOrNumbered(plain, base);
}

export function nameWithoutYour(held: Pick<Container, 'kind' | 'type' | 'label'>): string {
  return containerInASentence(held).replace(/^your /, '');
}

export function allOfGroup(count: number, base: string): string {
  return count === 2 ? `both ${base}s` : `the ${String(count)} ${base}s`;
}
