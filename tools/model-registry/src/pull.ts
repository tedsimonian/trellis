import { catalogueFromListing, createGatewayAdapter } from '@trellis/agent';
import type { GeneratedArtefact } from '@trellis/artefacts';

/** Where the pulled catalogue is committed, relative to the repository root. */
export const CATALOGUE_ARTEFACT_PATH = 'data/models/catalogue.json';

/**
 * Pulls the gateway's model listing into the committed catalogue.
 *
 * Every price, context window and maximum output the router reads comes from
 * here, and nothing in this repository types one in by hand. The pull is a
 * command run deliberately rather than a step in continuous integration,
 * because it needs the credential and because a price moving is a change
 * somebody should look at rather than a diff that appears overnight.
 *
 * @param pulledAt - The instant of the pull, injected rather than read.
 * @returns The artefact to write, and how many models it carries.
 */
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
