import type { ContainerKind } from './generated/enums.js';
import type { Container, ContainerForm } from './garden.js';

const NAME_BY_FORM: Readonly<Record<ContainerForm, string>> = {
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

export function containerBaseName(container: {
  readonly kind: ContainerKind;
  readonly type?: ContainerForm | null | undefined;
}): string {
  return container.type === undefined || container.type === null
    ? NAME_BY_KIND[container.kind]
    : NAME_BY_FORM[container.type];
}

function isBaseOrNumbered(plain: string, base: string): boolean {
  return plain === base || new RegExp(`^${base} \\d+$`).test(plain);
}

export function containerInASentence(
  container: Pick<Container, 'kind' | 'type' | 'label'>,
): string {
  const base = containerBaseName(container);
  const label = container.label.trim();
  const plain = label.toLowerCase();
  if (plain === base) return `your ${plain}`;
  if (isBaseOrNumbered(plain, base)) return label;
  if (MADE_BEFORE_PLAIN_NAMES.test(plain)) return `your ${base}`;
  return label;
}

export function hasAPlainName(container: Pick<Container, 'kind' | 'type' | 'label'>): boolean {
  const plain = container.label.trim().toLowerCase();
  return (
    isBaseOrNumbered(plain, containerBaseName(container)) || MADE_BEFORE_PLAIN_NAMES.test(plain)
  );
}

export function isNumberedName(container: Pick<Container, 'kind' | 'type' | 'label'>): boolean {
  const base = containerBaseName(container);
  const plain = container.label.trim().toLowerCase();
  return plain !== base && isBaseOrNumbered(plain, base);
}

export function nameWithoutYour(container: Pick<Container, 'kind' | 'type' | 'label'>): string {
  return containerInASentence(container).replace(/^your /, '');
}

export function allOfGroup(count: number, base: string): string {
  return count === 2 ? `both ${base}s` : `the ${String(count)} ${base}s`;
}
