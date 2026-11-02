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

const GROUP_NAME_BY_TYPE: Readonly<Record<ContainerType, string>> = {
  pot: 'pots',
  tub: 'tubs',
  tray: 'trays',
  grow_bag: 'grow bags',
  ground: 'patches of open ground',
  raised_bed: 'raised beds',
};

const GROUP_NAME_BY_KIND: Readonly<Record<ContainerKind, string>> = {
  container: 'planters',
  plot: 'beds',
};

interface Named {
  readonly kind: ContainerKind;
  readonly type?: ContainerType | null | undefined;
}

const MADE_BEFORE_PLAIN_NAMES =
  /^(?:one|two|three|four|five|six|seven|eight|nine|ten|\d+) (?:[\d /]+(?:cm|-inch|in) )?(?:planters?|beds?|containers?|plots?)$/;

export function containerBaseName(held: Named): string {
  return held.type === undefined || held.type === null
    ? NAME_BY_KIND[held.kind]
    : NAME_BY_TYPE[held.type];
}

export function containerGroupName(held: Named): string {
  return held.type === undefined || held.type === null
    ? GROUP_NAME_BY_KIND[held.kind]
    : GROUP_NAME_BY_TYPE[held.type];
}

function isBaseOrNumbered(plain: string, held: Named): boolean {
  return [containerBaseName(held), containerGroupName(held)].some(
    (name) => plain === name || new RegExp(`^${name} \\d+$`).test(plain),
  );
}

export function containerInASentence(held: Pick<Container, 'kind' | 'type' | 'label'>): string {
  const base = containerBaseName(held);
  const label = held.label.trim();
  const plain = label.toLowerCase();
  if (isBaseOrNumbered(plain, held)) return `your ${plain}`;
  if (MADE_BEFORE_PLAIN_NAMES.test(plain)) return `your ${base}`;
  return `your ${label}`;
}

export function hasAPlainName(held: Pick<Container, 'kind' | 'type' | 'label'>): boolean {
  const plain = held.label.trim().toLowerCase();
  return isBaseOrNumbered(plain, held) || MADE_BEFORE_PLAIN_NAMES.test(plain);
}
