import type { GardenCap } from '@trellis/domain';

import { countWordCapitalised } from '../day/copy';

const CAP_NOUN: Readonly<Record<GardenCap, { readonly one: string; readonly many: string }>> = {
  spaces: { one: 'space', many: 'spaces' },
  containers: { one: 'container', many: 'containers' },
  plantings: { one: 'planting', many: 'plantings' },
};

function counted(cap: GardenCap, count: number): string {
  const noun = CAP_NOUN[cap];
  return `${countWordCapitalised(count)} ${count === 1 ? noun.one : noun.many}`;
}

export function capHeading(cap: GardenCap, ceiling: number): string {
  return `${counted(cap, ceiling)} is what your plan holds`;
}

export function roomHeading(cap: GardenCap, left: number): string {
  return `${counted(cap, left)} is what your plan has room for`;
}

export const ADDING_A_SPACE_IS_PAID =
  'Adding a space comes with the paid plan. Everything you already have carries on as it is.';

export const ADDING_A_CONTAINER_IS_PAID =
  'Adding a container comes with the paid plan. Everything you already have carries on as it is.';

export const GROWING_MORE_IS_PAID =
  'Growing more comes with the paid plan. Everything you already have carries on as it is.';

export const CONTAINER_ROOM_NOTE =
  'So I am offering no more than that. A bigger garden comes with the paid plan.';

export const PLANTING_ROOM_NOTE =
  'Untick one to swap it. A bigger garden comes with the paid plan.';
