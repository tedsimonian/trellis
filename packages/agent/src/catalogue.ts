import { z } from 'zod';

/**
 * What the gateway publishes about one model, kept down to what the registry
 * reads.
 *
 * Derived rather than verbatim, and the two fields dropped are the reason: the
 * listing carries a marketing description and a long parameter list per model,
 * which between them are five sixths of a three hundred kilobyte file and none
 * of which any decision here reads. What is kept is what a routing decision is
 * actually made on, so the committed artefact stays a diff a person can review
 * when a price moves.
 */
export const catalogueModelSchema = z.object({
  /** `provider/model`, which is the identifier every other file keys on. */
  id: z.string().min(1),
  name: z.string().min(1),
  context_window: z.number().int().positive(),
  max_output_tokens: z.number().int().positive(),
  input_usd_per_mtok: z.number().nonnegative(),
  output_usd_per_mtok: z.number().nonnegative(),
  /** Null where the model publishes no cached-read price, which is most of them. */
  cache_read_usd_per_mtok: z.number().nonnegative().nullable(),
  /** The gateway's own capability tags. Advertised, never trusted: see `probe.ts`. */
  tags: z.array(z.string()),
});

export type CatalogueModel = z.infer<typeof catalogueModelSchema>;

/** The whole pulled catalogue, as it is committed. */
export const catalogueSchema = z.object({
  /**
   * When the pull ran, as an ISO instant.
   *
   * Recorded because every price below is a fact about a day rather than a
   * constant, and a cost argued from a remembered figure is the failure this
   * artefact exists to prevent.
   */
  pulled_at: z.iso.datetime(),
  /** The endpoint the figures came off, so the artefact says where it is from. */
  source: z.url(),
  models: z.array(catalogueModelSchema).min(1),
});

export type Catalogue = z.infer<typeof catalogueSchema>;

/**
 * How many decimal places separate a per-token price from a per-million one.
 *
 * The gateway quotes a per-token price as a decimal string, which is unreadable
 * at eight leading zeros and is not how any published price list states it. The
 * catalogue stores dollars per million tokens, which is the unit the model pages
 * and the plan both use, and six places is what a million is.
 *
 * The conversion moves the point in the string rather than multiplying by a
 * million, because the multiplication is not exact in binary: `5e-8 * 1e6`
 * evaluates to 0.049999999999999996, and a committed artefact full of those
 * would make every price diff unreadable and every quoted figure slightly
 * untrue.
 */
const PRICE_DECIMAL_SHIFT = 6;

/** A price as the gateway writes one: digits, optionally a point and more digits. */
const DECIMAL_PRICE = /^\d+(?:\.\d*)?$/u;

/** One model as `GET /v1/models` returns it, before it is trimmed. */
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

/**
 * The listing response, at the only depth this reader can insist on.
 *
 * Kept to the identifier and the type, because the endpoint returns image,
 * embedding and speech models beside the language ones and those carry
 * different fields. Insisting on a language model's shape across the whole
 * array would make the pull fail the day the gateway lists a new kind of model,
 * which is a thing it does without notice.
 */
const gatewayListingSchema = z.object({
  data: z.array(z.looseObject({ id: z.string().min(1), type: z.string().min(1) })),
});

/** The `type` the listing gives a model that generates text. */
const LANGUAGE_MODEL_TYPE = 'language';

/**
 * Reads one decimal per-token price into dollars per million tokens.
 *
 * @param price - The per-token price as the gateway states it, or nothing.
 * @returns The price per million tokens, or null where none was published.
 */
function perMillion(price: string | undefined): number | null {
  if (price === undefined || !DECIMAL_PRICE.test(price)) return null;
  const [whole = '0', fraction = ''] = price.split('.');
  const padded = fraction.padEnd(PRICE_DECIMAL_SHIFT, '0');
  const shifted = `${whole}${padded.slice(0, PRICE_DECIMAL_SHIFT)}.${padded.slice(PRICE_DECIMAL_SHIFT)}`;
  return Number(shifted);
}

/**
 * Turns the gateway's listing into the committed catalogue.
 *
 * Pure, so the trimming and the price arithmetic are testable without a
 * network. A model with no published input or output price is dropped rather
 * than defaulted to zero: a routing decision made against a price nobody
 * published would be the invented number this product never allows.
 *
 * @param listing - The parsed body of `GET /v1/models`.
 * @param source - The endpoint it came from, recorded in the artefact.
 * @param pulledAt - The instant of the pull, injected rather than read.
 * @returns The catalogue, sorted by id so the artefact has a stable diff.
 * @throws {Error} When the listing is not the shape this reader knows.
 */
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

/**
 * Indexes a catalogue by model id.
 *
 * @param catalogue - The pulled catalogue.
 * @returns Each model against its `provider/model` identifier.
 */
export function catalogueIndex(catalogue: Catalogue): ReadonlyMap<string, CatalogueModel> {
  return new Map(catalogue.models.map((model) => [model.id, model]));
}
