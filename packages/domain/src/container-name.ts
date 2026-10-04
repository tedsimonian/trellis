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

export function containerInASentence(held: Pick<Container, 'kind' | 'type' | 'label'>): string {
  const base = containerBaseName(held);
  const label = held.label.trim();
  const plain = label.toLowerCase();
  if (plain === base || new RegExp(`^${base} \\d+$`).test(plain)) return `your ${plain}`;
  if (MADE_BEFORE_PLAIN_NAMES.test(plain)) return `your ${base}`;
  return `your ${label}`;
}
