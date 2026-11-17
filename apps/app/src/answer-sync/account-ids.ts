import type { WireCandidate } from '../model/wire-season';
import type { SowAgain } from '../model/answer-log';
import type { AccountIds } from '../model/account-id-ledger';

export interface AccountIdMap {
  readonly spaces: ReadonlyMap<string, string>;
  readonly plantings: ReadonlyMap<string, string>;
}

export function towardTheAccount(accountIds: AccountIds): AccountIdMap {
  const spaces = new Map<string, string>();
  const plantings = new Map<string, string>();
  for (const [deviceId, minted] of Object.entries(accountIds)) {
    spaces.set(deviceId, minted.space);
    for (const [device, account] of Object.entries(minted.plantings ?? {})) {
      plantings.set(device, account);
    }
  }
  return { spaces, plantings };
}

export function backFromTheAccount(accountIds: AccountIds): AccountIdMap {
  const toward = towardTheAccount(accountIds);
  return { spaces: reversed(toward.spaces), plantings: reversed(toward.plantings) };
}

function reversed(map: ReadonlyMap<string, string>): ReadonlyMap<string, string> {
  return new Map([...map].map(([from, to]) => [to, from]));
}

const NO_PLANTING = 'space';

const ID_PARTS = 3;

export function mappedTaskId(taskId: string, ids: AccountIdMap): string {
  const parts = taskId.split(':');
  if (parts.length < ID_PARTS) return taskId;
  const [space, planting] = parts as [string, string];
  const named = planting === NO_PLANTING ? planting : mapped(planting, ids.plantings);
  return [mapped(space, ids.spaces), named, ...parts.slice(2)].join(':');
}

function mapped(id: string, map: ReadonlyMap<string, string>): string {
  return map.get(id) ?? id;
}

export function mappedCard(card: WireCandidate, ids: AccountIdMap): WireCandidate {
  return {
    ...card,
    id: mappedTaskId(card.id, ids),
    garden_space_id: mapped(card.garden_space_id, ids.spaces),
    planting_id: card.planting_id === null ? null : mapped(card.planting_id, ids.plantings),
    subject_task_id: card.subject_task_id === null ? null : mappedTaskId(card.subject_task_id, ids),
  };
}

export function mappedSowAgain(sowAgain: SowAgain, ids: AccountIdMap): SowAgain {
  return {
    spaceId: mapped(sowAgain.spaceId, ids.spaces),
    plantingId: mapped(sowAgain.plantingId, ids.plantings),
  };
}
