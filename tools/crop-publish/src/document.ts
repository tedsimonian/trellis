/**
 * Serialises a value with its object keys in a fixed order.
 *
 * Needed because the stored document comes back from `jsonb`, which keeps no
 * key order of its own: Postgres reorders the keys of every object it stores,
 * so comparing `JSON.stringify` of the record against `JSON.stringify` of what
 * the database returns would report a difference on every record. Sorting both
 * sides is what makes "has this record changed since it was published" a
 * question about the values rather than about how Postgres happened to store
 * them.
 *
 * Arrays keep their order, because in a curated record the order is data: the
 * stage spine is a sequence and `flower_sexes` is written in the order the
 * flowers open.
 *
 * @param value - Anything `JSON.stringify` accepts.
 * @returns The value as JSON, with every object's keys in ascending order.
 */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

/**
 * Rebuilds a value with every object's keys in ascending order.
 *
 * @param value - The value to rebuild.
 * @returns The same value, with objects rebuilt in key order.
 */
function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value === null || typeof value !== 'object') return value;

  const entries = Object.entries(value as Record<string, unknown>);
  entries.sort(([left], [right]) => (left < right ? -1 : 1));
  return Object.fromEntries(entries.map(([key, nested]) => [key, sortKeys(nested)]));
}
