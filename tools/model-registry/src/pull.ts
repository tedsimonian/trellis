import { catalogueFromListing, createGatewayAdapter } from '@trellis/agent';
import type { GeneratedArtefact } from '@trellis/artefacts';

export const CATALOGUE_ARTEFACT_PATH = 'data/models/catalogue.json';

export async function pullCatalogue(
  pulledAt: Date,
): Promise<{ readonly artefact: GeneratedArtefact; readonly count: number }> {
  const listing = await createGatewayAdapter().listModels();
  const catalogue = catalogueFromListing(listing.body, listing.source, pulledAt);
  return {
    artefact: {
      path: CATALOGUE_ARTEFACT_PATH,
      contents: `${JSON.stringify(catalogue, null, 2)}\n`,
    },
    count: catalogue.models.length,
  };
}
