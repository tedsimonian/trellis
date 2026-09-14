import { z } from 'zod';

export const catalogueModelSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  context_window: z.number().int().positive(),
  max_output_tokens: z.number().int().positive(),
  input_usd_per_mtok: z.number().nonnegative(),
  output_usd_per_mtok: z.number().nonnegative(),
  /** Null where the model publishes no cached-read price, which is most of them. */
  cache_read_usd_per_mtok: z.number().nonnegative().nullable(),
  /** The gateway's capability tags are advertised rather than measured, so no routing decision reads them. */
  tags: z.array(z.string()),
});

export type CatalogueModel = z.infer<typeof catalogueModelSchema>;

export const catalogueSchema = z.object({
  pulled_at: z.iso.datetime(),
  source: z.url(),
  models: z.array(catalogueModelSchema).min(1),
});

export type Catalogue = z.infer<typeof catalogueSchema>;

/** The gateway quotes a per-token price as a decimal string, and multiplying one by a million is inexact in binary, so the point is moved in the string instead. */
const PRICE_DECIMAL_SHIFT = 6;

const DECIMAL_PRICE = /^\d+(?:\.\d*)?$/u;

const gatewayListingModelSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: z.string().min(1),
  context_window: z.number().int().positive(),
  max_tokens: z.number().int().positive(),
  tags: z.array(z.string()).optional(),
  pricing: z
    .object({
      input: z.string().optional(),
      output: z.string().optional(),
      input_cache_read: z.string().optional(),
    })
    .optional(),
});

/** The listing returns image, embedding and speech models beside the language ones, and the gateway adds new kinds without notice. */
const gatewayListingSchema = z.object({
  data: z.array(z.looseObject({ id: z.string().min(1), type: z.string().min(1) })),
});

const LANGUAGE_MODEL_TYPE = 'language';

function perMillion(price: string | undefined): number | null {
  if (price === undefined || !DECIMAL_PRICE.test(price)) return null;
  const [whole = '0', fraction = ''] = price.split('.');
  const padded = fraction.padEnd(PRICE_DECIMAL_SHIFT, '0');
  const shifted = `${whole}${padded.slice(0, PRICE_DECIMAL_SHIFT)}.${padded.slice(PRICE_DECIMAL_SHIFT)}`;
  return Number(shifted);
}

export function catalogueFromListing(listing: unknown, source: string, pulledAt: Date): Catalogue {
  const parsed = gatewayListingSchema.parse(listing);
  const models: CatalogueModel[] = [];
  for (const listed of parsed.data) {
    if (listed.type !== LANGUAGE_MODEL_TYPE) continue;
    const entry = gatewayListingModelSchema.parse(listed);
    const input = perMillion(entry.pricing?.input);
    const output = perMillion(entry.pricing?.output);
    if (input === null || output === null) continue;
    models.push({
      id: entry.id,
      name: entry.name,
      context_window: entry.context_window,
      max_output_tokens: entry.max_tokens,
      input_usd_per_mtok: input,
      output_usd_per_mtok: output,
      cache_read_usd_per_mtok: perMillion(entry.pricing?.input_cache_read),
      tags: [...(entry.tags ?? [])].sort(),
    });
  }
  models.sort((left, right) => left.id.localeCompare(right.id));
  return { pulled_at: pulledAt.toISOString(), source, models };
}

export function catalogueIndex(catalogue: Catalogue): ReadonlyMap<string, CatalogueModel> {
  return new Map(catalogue.models.map((model) => [model.id, model]));
}
