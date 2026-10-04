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

function isTheBaseName(base: string, plain: string): boolean {
  return plain === base || new RegExp(`^${base} \\d+$`).test(plain);
}

export function containerOwnName(held: Pick<Container, 'kind' | 'type' | 'label'>): string | null {
  const label = held.label.trim();
  const plain = label.toLowerCase();
  if (isTheBaseName(containerBaseName(held), plain) || MADE_BEFORE_PLAIN_NAMES.test(plain)) {
    return null;
  }
  return label;
}

export function containerInASentence(held: Pick<Container, 'kind' | 'type' | 'label'>): string {
  const base = containerBaseName(held);
  const plain = held.label.trim().toLowerCase();
  if (isTheBaseName(base, plain)) return `your ${plain}`;
  return `your ${containerOwnName(held) ?? base}`;
}
