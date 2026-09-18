import { containerNoun, type Container, type GardenSpace } from '@trellis/domain';

import { askWhatYouCall, SPACE_NOUN } from '../onboarding/copy';

import { changeWhatYouCall, whatYouCall } from './copy';

export const NAME_MAX_CHARS = 28;

export function nameGiven(typed: string): string | null {
  const name = typed.trim();
  return name === '' ? null : name;
}

export type NameTarget =
  | { readonly thing: 'space'; readonly spaceId: string }
  | { readonly thing: 'container'; readonly spaceId: string; readonly containerId: string };

export interface NameRow {
  readonly target: NameTarget;
  readonly label: string;
  readonly caption: string;
  readonly hint: string;
  readonly question: string;
}

export function spaceNameRow(space: GardenSpace): NameRow {
  return {
    target: { thing: 'space', spaceId: space.id },
    label: space.name,
    caption: whatYouCall(SPACE_NOUN),
    hint: changeWhatYouCall(SPACE_NOUN),
    question: askWhatYouCall(SPACE_NOUN),
  };
}

const CONTAINERS_WORTH_NAMING = 1;

export function containerNameUnder(space: GardenSpace, containerId: string): string | null {
  if (space.containers.length <= CONTAINERS_WORTH_NAMING) return null;
  return space.containers.find((container) => container.id === containerId)?.label ?? null;
}

export function containerStoodIn(space: GardenSpace, containerId: string): string | null {
  return space.containers.find((container) => container.id === containerId)?.label ?? null;
}

function containerNameRow(space: GardenSpace, container: Container): NameRow {
  const noun = containerNoun(container.kind);
  return {
    target: { thing: 'container', spaceId: space.id, containerId: container.id },
    label: container.label,
    caption: whatYouCall(noun),
    hint: changeWhatYouCall(noun),
    question: askWhatYouCall(noun),
  };
}

function nameRows(space: GardenSpace): readonly NameRow[] {
  return [
    spaceNameRow(space),
    ...space.containers.map((container) => containerNameRow(space, container)),
  ];
}

export function nameRowFor(space: GardenSpace, target: NameTarget): NameRow | null {
  return nameRows(space).find((row) => sameTarget(row.target, target)) ?? null;
}

function sameTarget(left: NameTarget, right: NameTarget): boolean {
  if (left.thing !== right.thing) return false;
  if (left.thing === 'space' || right.thing === 'space') return left.spaceId === right.spaceId;
  return left.containerId === right.containerId;
}
