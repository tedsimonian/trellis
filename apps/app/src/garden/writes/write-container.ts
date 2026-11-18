import type { Container, GardenSpace, Planting } from '@trellis/domain';

import type { GrowingAnswer } from '../../model/onboarding-answers';
import { catalogueCropsFor } from '../shortlist/catalogue';
import { SPACE_ACCOUNT_ID_STEPS } from '../sync/account-id-store';
import { postContainer, postPlanting } from './post-planting';
import { publishContainer } from './publish-container';
import { publishPlantings } from './publish-planting';

export async function writeContainer(
  space: GardenSpace,
  cellKey: string,
  container: Container,
  growing: readonly Planting[],
  named: readonly GrowingAnswer[],
): Promise<void> {
  const written = await publishContainer(
    { ...SPACE_ACCOUNT_ID_STEPS, addContainer: postContainer },
    space,
    cellKey,
    container,
  );
  if (written.kind !== 'written' || growing.length === 0) return;
  await publishPlantings(
    { ...SPACE_ACCOUNT_ID_STEPS, addPlanting: postPlanting },
    { space, cellKey, plantings: growing, crops: catalogueCropsFor(named.map(({ slug }) => slug)) },
  );
}
