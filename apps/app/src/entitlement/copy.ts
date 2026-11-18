import type { GardenCeiling } from '@trellis/domain';

import type { CapReached } from './caps';

const CAP_NOUN: Readonly<Record<GardenCeiling, { readonly one: string; readonly many: string }>> = {
  spaces: { one: 'space', many: 'spaces' },
  containers: { one: 'container', many: 'containers' },
  plantings: { one: 'plant', many: 'plants' },
};

function counted(cap: GardenCeiling, count: number): string {
  const noun = CAP_NOUN[cap];
  return `${String(count)} ${count === 1 ? noun.one : noun.many}`;
}

export function capHeading({ cap, ceiling }: CapReached): string {
  return `Your plan allows ${counted(cap, ceiling)}`;
}

export function roomHeading(cap: GardenCeiling, left: number): string {
  const noun = CAP_NOUN[cap];
  return `You can add ${String(left)} more ${left === 1 ? noun.one : noun.many} on your plan`;
}

export const ADDING_A_SPACE_IS_PAID =
  'Adding a space needs the paid plan. Everything you have stays as it is.';

export const ADDING_A_CONTAINER_IS_PAID =
  'Adding a container needs the paid plan. Everything you have stays as it is.';

export const GROWING_MORE_IS_PAID =
  'Growing more needs the paid plan. Everything you have stays as it is.';

export const CONTAINER_ROOM_NOTE = "That's the most your plan allows. Upgrade for a bigger garden.";

export const PLANTING_ROOM_NOTE = 'Uncheck one to pick another. Upgrade for a bigger garden.';
