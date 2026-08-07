import type { FieldNode } from './introspect.js';

/** The object node, narrowed off the union. */
type ObjectNode = Extract<FieldNode, { kind: 'object' }>;

/** The discriminated-union node, narrowed off the union. */
type VariantNode = Extract<FieldNode, { kind: 'variant' }>;

/**
 * Rebuilds an object with its keys in the order the schema declares them.
 *
 * Anything the schema does not name cannot exist: every object in the crop
 * schema is strict. Copying leftovers would hide that, so they are deliberately
 * dropped and the strict parse upstream is what reports them.
 */
function orderObject(node: ObjectNode, source: Record<string, unknown>): Record<string, unknown> {
  const ordered: Record<string, unknown> = {};
  for (const field of node.fields) {
    if (!(field.name in source)) continue;
    ordered[field.name] = orderBySchema(field.node, source[field.name]);
  }
  return ordered;
}

/** True when this variant option is the one whose discriminator carries `kind`. */
function optionMatches(option: FieldNode, discriminator: string, kind: unknown): boolean {
  if (option.kind !== 'object') return false;
  const field = option.fields.find((entry) => entry.name === discriminator);
  if (field?.node.kind !== 'choice') return false;
  return field.node.values.some((literal) => literal === kind);
}

/** Orders a union member by the option its discriminator selects, or leaves it alone. */
function orderVariant(node: VariantNode, source: Record<string, unknown>): unknown {
  const { discriminator } = node;
  if (discriminator === null) return source;
  const kind = source[discriminator];
  const option = node.options.find((candidate) => optionMatches(candidate, discriminator, kind));
  return option === undefined ? source : orderBySchema(option, source);
}

/**
 * Rewrites a parsed record so its keys sit in schema declaration order.
 *
 * Two things depend on this. Plan section 7.8 point 6 wants the record walked
 * in the order the task engine needs it, and a file whose key order follows
 * whatever the browser happened to send would produce a reordering diff on
 * every save. The schema already states the order once, so nothing here
 * restates it.
 *
 * @param node - The described schema node for this value.
 * @param value - The parsed value.
 * @returns The same data with object keys in schema order.
 */
export function orderBySchema(node: FieldNode, value: unknown): unknown {
  if (value === null || value === undefined) return value;

  switch (node.kind) {
    case 'object':
      return typeof value === 'object'
        ? orderObject(node, value as Record<string, unknown>)
        : value;
    case 'array':
      return Array.isArray(value) ? value.map((item) => orderBySchema(node.element, item)) : value;
    case 'variant':
      return typeof value === 'object'
        ? orderVariant(node, value as Record<string, unknown>)
        : value;
    default:
      return value;
  }
}
