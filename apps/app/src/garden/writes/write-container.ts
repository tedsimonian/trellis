import { SPACE_ACCOUNT_ID_STEPS } from '../../account/account-id-store';
import { postContainer } from './post-container';
import { postPlanting } from './post-planting';
import { publishContainer, type ContainerToWrite } from './publish-container';
import { publishPlantings, type PlantingsToWrite } from './publish-planting';

export async function writeContainer(written: ContainerToWrite & PlantingsToWrite): Promise<void> {
  const outcome = await publishContainer(
    { ...SPACE_ACCOUNT_ID_STEPS, addContainer: postContainer },
    written,
  );
  if (outcome.kind !== 'written' || written.plantings.length === 0) return;
  await publishPlantings({ ...SPACE_ACCOUNT_ID_STEPS, addPlanting: postPlanting }, written);
}
