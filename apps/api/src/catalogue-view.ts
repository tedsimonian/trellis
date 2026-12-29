import { adviceFor, type PlantRecord } from '@trellis/catalogue/pure';

export const CATALOGUE_VERSION = 'unpublished';

function withoutSources<T extends { readonly sources: unknown }>(
  group: T | null,
): Omit<T, 'sources'> | null {
  if (group === null) return null;
  const { sources, ...rest } = group;
  void sources;
  return rest;
}

export function gardenerPlant(record: PlantRecord) {
  const advice = adviceFor(record);
  return {
    id: record.id,
    names: record.names,
    identity: record.identity,
    started_as: withoutSources(record.started_as),
    place_needs: withoutSources(record.place_needs),
    spacing: withoutSources(record.spacing),
    container: withoutSources(record.container),
    companions: withoutSources(record.companions),
    jobs: withoutSources(record.jobs),
    risks: withoutSources(record.risks),
    advice_withheld: advice.advice_withheld,
    catalogue_version: CATALOGUE_VERSION,
  };
}

export function gardenerCatalogueHit(record: PlantRecord) {
  const plant = gardenerPlant(record);
  return {
    id: plant.id,
    name: plant.names.en,
    advice_withheld: plant.advice_withheld,
    place_needs: plant.place_needs,
  };
}
