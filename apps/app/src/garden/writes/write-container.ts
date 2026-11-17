import type { CropRecord } from '@trellis/crop-schema/pure';
import type { Container, GardenSpace, Planting } from '@trellis/domain';

import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import type { GrowingAnswer } from '../../model/onboarding-answers';
import { readAccountNames, readAccountIds, rememberSpace } from '../sync/account-id-store';
import { readOwnSpaces } from '../read-own-spaces';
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
  const steps = {
    readAccountIds,
    readAccountNames,
    readSpaces: readOwnSpaces,
    remember: rememberSpace,
  };
  const written = await publishContainer(
    { ...steps, addContainer: postContainer },
    space,
    cellKey,
    container,
  );
  if (written.kind !== 'written' || growing.length === 0) return;
  await publishPlantings(
    { ...steps, addPlanting: postPlanting },
    { space, cellKey, plantings: growing, crops: cropsNamed(named) },
  );
}

export function cropsNamed(named: readonly GrowingAnswer[]): ReadonlyMap<string, CropRecord> {
  return new Map(
    named.flatMap(({ slug }) => {
      const crop = CROP_CATALOGUE[slug];
      return crop === undefined ? [] : [[slug, crop] as const];
    }),
  );
}
