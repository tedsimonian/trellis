import { containerColumns, type MintedGarden, type NewContainer } from '@trellis/db/garden-write';
import type { Container, GardenSpace } from '@trellis/domain';

import { withContainerAccountId } from '../../model/account-id-ledger';
import { mintedForSpace, type SpaceAccountIdSteps } from './space-account-ids';

export type ContainerWriteOutcome =
  | { readonly kind: 'written'; readonly containerId: string }
  | { readonly kind: 'not-written'; readonly reason: string };

export interface NewContainerInSpace extends NewContainer {
  readonly garden_space_id: string;
}

export type AddContainerCall = (container: NewContainerInSpace) => PromiseLike<{
  readonly data: unknown;
  readonly error: { readonly message: string } | null;
}>;

export interface ContainerWriteSteps extends SpaceAccountIdSteps {
  readonly addContainer: AddContainerCall;
}

const NO_SPACE_ACCOUNT_ID = 'the database holds no space this container could join';

const NO_CONTAINER_ACCOUNT_ID = 'the database named no container for this bed';

function reasonFrom(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : String(thrown);
}

function refused(reason: string): ContainerWriteOutcome {
  return { kind: 'not-written', reason };
}

async function sendOne(
  steps: ContainerWriteSteps,
  minted: MintedGarden,
  space: GardenSpace,
  container: Container,
): Promise<ContainerWriteOutcome> {
  const answer = await steps.addContainer({
    garden_space_id: minted.space,
    key: container.id,
    ...containerColumns(container),
  });
  if (answer.error !== null) return refused(answer.error.message);
  const accountId = accountIdFrom(answer.data);
  if (accountId === null) return refused(NO_CONTAINER_ACCOUNT_ID);
  await steps.remember(space.id, withContainerAccountId(minted, container.id, accountId));
  return { kind: 'written', containerId: accountId };
}

function accountIdFrom(answer: unknown): string | null {
  return typeof answer === 'string' && answer.length > 0 ? answer : null;
}

export async function publishContainer(
  steps: ContainerWriteSteps,
  space: GardenSpace,
  cellKey: string,
  container: Container,
): Promise<ContainerWriteOutcome> {
  try {
    const minted = await mintedForSpace(steps, space, cellKey);
    if (minted === null) return refused(NO_SPACE_ACCOUNT_ID);
    return await sendOne(steps, minted, space, container);
  } catch (thrown) {
    return refused(reasonFrom(thrown));
  }
}
