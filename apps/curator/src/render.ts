import { ENUM_OPTIONS, type EnumOption } from './generated/enum-options.js';
import { guideFor } from './guide.js';
import type { FieldNode, ObjectField, Scalar } from './introspect.js';

/**
 * Escapes text for an HTML text node or a double-quoted attribute.
 *
 * @param value - Raw text, which may be curator-authored prose.
 * @returns The same text, safe to interpolate.
 */
function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Strips array indices from a path, so `stages.0.stage_key` keys as `stages.stage_key`. */
function guideKey(path: string): string {
  return path
    .split('.')
    .filter((part) => !/^\d+$/.test(part))
    .join('.');
}

/** Reads a value out of the record by dotted path, or undefined when absent. */
function valueAt(root: unknown, path: string): unknown {
  let current = root;
  for (const part of path.split('.')) {
    if (part === '') continue;
    if (current === null || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

/** Renders the downstream-effect note beside a field, when the guide has one. */
function note(path: string, name: string): string {
  const text = guideFor(guideKey(path), name);
  return text === null ? '' : `<p class="guide">${esc(text)}</p>`;
}

/**
 * Renders one dropdown, with the catalogue rationale on each option.
 *
 * There is no free-text escape. A value the catalogue does not have is reached
 * through the proposal form, per plan section 7.2.3, which is why the "propose
 * a value" link sits beside the control rather than in a menu somewhere else.
 *
 * @param values - The literal values the schema accepts.
 * @param enumName - The catalogue this vocabulary came from, or null.
 * @param blankAllowed - True when leaving the field unset is legal.
 * @param current - The value on disk.
 * @returns The `select` element, and the proposal link when there is a catalogue.
 */
function renderChoice(
  values: readonly Scalar[],
  enumName: string | null,
  blankAllowed: boolean,
  current: unknown,
): string {
  const catalogue: readonly EnumOption[] =
    enumName === null ? [] : (ENUM_OPTIONS[enumName]?.options ?? []);
  const rationaleOf = (value: Scalar): string =>
    catalogue.find((option) => String(option.value) === String(value))?.rationale ?? '';

  const blank = blankAllowed ? '<option value="">(not set)</option>' : '';
  const options = values
    .map((value) => {
      const selected = String(current) === String(value) ? ' selected' : '';
      const rationale = rationaleOf(value);
      const title = rationale === '' ? '' : ` title="${esc(rationale)}"`;
      return `<option value="${esc(String(value))}"${selected}${title}>${esc(String(value))}</option>`;
    })
    .join('');

  const propose =
    enumName === null
      ? ''
      : ` <a class="propose" href="/propose/${esc(enumName)}">propose a value</a>`;
  // An integer scale such as `difficulty` reaches the browser as option text
  // and has to come back as a number, or the schema rejects "3" as a string.
  const numeric = values.every((value) => typeof value === 'number') ? ' data-numeric' : '';

  return `<select data-control="choice"${numeric}>${blank}${options}</select>${propose}`;
}

/** The numeric node, narrowed off the union. */
type NumberNode = Extract<FieldNode, { kind: 'number' }>;

/** The text node, narrowed off the union. */
type TextNode = Extract<FieldNode, { kind: 'text' }>;

/** Renders a number input, carrying the schema's own bounds as browser hints. */
function renderNumber(node: NumberNode, current: unknown): string {
  const min = node.min === null ? '' : ` min="${String(node.min)}"`;
  const max = node.max === null ? '' : ` max="${String(node.max)}"`;
  const step = node.integer ? ' step="1"' : ' step="any"';
  const value = typeof current === 'number' ? String(current) : '';
  return `<input type="number" data-control="number" value="${esc(value)}"${min}${max}${step}>`;
}

/** Renders a text input, or a textarea for the fields that run to sentences. */
function renderText(node: TextNode, current: unknown): string {
  const value = esc(typeof current === 'string' ? current : '');
  if (node.multiline) return `<textarea data-control="text" rows="3">${value}</textarea>`;
  const type = node.format === 'url' ? 'url' : 'text';
  return `<input type="${type}" data-control="text" value="${value}">`;
}

/** Renders a single-value input of whichever scalar kind the schema declared. */
function renderScalar(node: FieldNode, current: unknown): string {
  switch (node.kind) {
    case 'number':
      return renderNumber(node, current);
    case 'boolean':
      return `<input type="checkbox" data-control="boolean"${current === true ? ' checked' : ''}>`;
    case 'text':
      return renderText(node, current);
    case 'choice':
      return renderChoice(node.values, node.enumName, false, current);
    default:
      throw new Error(`renderScalar cannot draw a ${node.kind} node`);
  }
}

/** True when a node has children the reader must walk rather than a single value. */
function isStructural(node: FieldNode): boolean {
  return (
    node.kind === 'object' ||
    node.kind === 'array' ||
    node.kind === 'map' ||
    node.kind === 'variant'
  );
}

/** The list node, narrowed off the union so each renderer states what it draws. */
type ArrayNode = Extract<FieldNode, { kind: 'array' }>;

/** The discriminated-union node, narrowed off the union for the same reason. */
type VariantNode = Extract<FieldNode, { kind: 'variant' }>;

/** The heading and the note that precede every structural node's body. */
function preamble(path: string, name: string): string {
  const legend = name === '' ? '' : `<legend>${esc(name)}</legend>`;
  return `${legend}${note(path, name)}`;
}

/** The list plumbing every repeating node shares: the drawn rows, the blank template, the add button. */
function repeating(head: string, rows: string, template: string): string {
  return (
    `${head}<ol data-list>${rows}</ol>` +
    `<template data-item-template>${template}</template>` +
    '<button type="button" data-add>add</button>'
  );
}

/** Renders a list, whose element may itself be a whole object. */
function renderArray(node: ArrayNode, path: string, record: unknown, name: string): string {
  const current = valueAt(record, path);
  const items = Array.isArray(current) ? current : [];
  const leaf = isStructural(node.element) ? '' : ' data-leaf';

  const item = (index: string): string =>
    `<li data-item${leaf}>` +
    (isStructural(node.element)
      ? `<div class="item-body">${renderNode(node.element, `${path}.${index}`, index === '' ? {} : record, '')}</div>`
      : renderScalar(
          node.element,
          index === '' ? undefined : valueAt(record, `${path}.${index}`),
        )) +
    '<button type="button" data-remove>remove</button></li>';

  const rows = items.map((_value, index) => item(String(index))).join('');
  return repeating(preamble(path, name), rows, item(''));
}

/** Renders an open-keyed record, such as the per-field confidence override. */
function renderMap(path: string, record: unknown, name: string): string {
  const current = valueAt(record, path);
  const entries = current !== null && typeof current === 'object' ? Object.entries(current) : [];

  const row = (key: string, value: string): string =>
    '<li data-item>' +
    `<input type="text" data-map-key value="${esc(key)}" placeholder="field name">` +
    `<input type="text" data-map-value value="${esc(value)}" placeholder="value">` +
    '<button type="button" data-remove>remove</button></li>';

  const rows = entries.map(([key, value]) => row(key, String(value))).join('');
  return repeating(preamble(path, name), rows, row('', ''));
}

/** The literal value of a variant option's discriminator field, which names the option. */
function variantKind(option: FieldNode, path: string, discriminator: string): string {
  if (option.kind !== 'object') throw new Error(`${path}: a variant option must be an object`);
  const field = option.fields.find((entry) => entry.name === discriminator);
  if (field?.node.kind !== 'choice') {
    throw new Error(`${path}: the discriminator of a variant must be a literal`);
  }
  return String(field.node.values[0] ?? '');
}

/** Renders a discriminated union as one chooser above one body per kind, all but one hidden. */
function renderVariant(node: VariantNode, path: string, record: unknown, name: string): string {
  const discriminator = node.discriminator;
  if (discriminator === null) throw new Error(`${path}: only discriminated unions can be drawn`);

  const kinds = node.options.map((option) => variantKind(option, path, discriminator));
  const chosen = valueAt(record, `${path}.${discriminator}`);
  const selected = typeof chosen === 'string' ? chosen : '';
  const active = kinds.includes(selected) ? selected : (kinds[0] ?? '');

  const chooser = kinds
    .map(
      (kind) =>
        `<option value="${esc(kind)}"${kind === active ? ' selected' : ''}>${esc(kind)}</option>`,
    )
    .join('');

  const bodies = node.options
    .map((option, index) => {
      if (option.kind !== 'object') throw new Error(`${path}: a variant option must be an object`);
      const kind = kinds[index] ?? '';
      const isActive = kind === active;
      const fields = option.fields
        .filter((field) => field.name !== discriminator)
        .map((field) => renderField(field, path, isActive ? record : {}))
        .join('');
      return `<div data-variant-option="${esc(kind)}"${isActive ? '' : ' hidden'}>${fields}</div>`;
    })
    .join('');

  return (
    preamble(path, name) +
    `<label class="field"><span class="name">${esc(discriminator)}</span>` +
    `<select data-control="choice" data-variant-select data-name="${esc(discriminator)}">${chooser}</select>` +
    `</label>${bodies}`
  );
}

/**
 * Renders any node.
 *
 * Field identity lives in `data-name` and nesting lives in the DOM, so the
 * browser reads a value's path from where it sits rather than from a string
 * baked into the markup. Adding or removing an array item then costs nothing:
 * there are no indices to renumber and no stale paths to leave behind.
 *
 * @param node - The described schema node.
 * @param path - The dotted path this node sits at, used to read values and notes.
 * @param record - The record being edited.
 * @param name - The field name to draw as a heading, empty inside an array item.
 * @returns HTML for the node and everything under it.
 */
function renderNode(node: FieldNode, path: string, record: unknown, name: string): string {
  switch (node.kind) {
    case 'object': {
      const body = node.fields.map((field) => renderField(field, path, record)).join('');
      return `${preamble(path, name)}${body}`;
    }
    case 'array':
      return renderArray(node, path, record, name);
    case 'map':
      return renderMap(path, record, name);
    case 'variant':
      return renderVariant(node, path, record, name);
    default:
      return renderScalar(node, valueAt(record, path));
  }
}

/**
 * Renders one named field of an object.
 *
 * @param field - The field, with the wrappers the schema put around it.
 * @param parentPath - The dotted path of the object this field belongs to.
 * @param record - The record being edited.
 * @returns HTML for the field.
 */
function renderField(field: ObjectField, parentPath: string, record: unknown): string {
  const path = parentPath === '' ? field.name : `${parentPath}.${field.name}`;
  return isStructural(field.node)
    ? renderStructuralField(field, path, record)
    : renderLeafField(field, path, record);
}

/**
 * The attribute that tells the browser script what shape a fieldset holds.
 *
 * An object needs none: it is the default a fieldset is read as.
 */
function kindAttribute(node: FieldNode): string {
  switch (node.kind) {
    case 'array':
      return ' data-array';
    case 'map':
      return ' data-map';
    case 'variant':
      return ' data-variant';
    default:
      return '';
  }
}

/** Renders a field that holds other fields, as a fieldset. */
function renderStructuralField(field: ObjectField, path: string, record: unknown): string {
  const classes = field.node.kind === 'object' ? 'group' : 'group list';
  return (
    `<fieldset class="${classes}" data-name="${esc(field.name)}"${kindAttribute(field.node)}>` +
    `${renderNode(field.node, path, record, field.name)}</fieldset>`
  );
}

/** Renders a field that holds one value, as a labelled control. */
function renderLeafField(field: ObjectField, path: string, record: unknown): string {
  const isOptional = field.optional || field.nullable;
  const current = valueAt(record, path);
  const control =
    field.node.kind === 'choice'
      ? renderChoice(field.node.values, field.node.enumName, isOptional, current)
      : renderScalar(field.node, current);
  const optional = isOptional ? '<span class="optional">optional</span>' : '';
  return (
    `<label class="field" data-name="${esc(field.name)}" data-leaf>` +
    `<span class="name">${esc(field.name)}${optional}</span>${control}${note(path, field.name)}</label>`
  );
}

/**
 * Renders the whole record form.
 *
 * @param node - The described `cropRecordSchema`, which must be an object.
 * @param record - The record as it currently stands on disk.
 * @returns The form body, without the page chrome.
 */
export function renderRecord(node: FieldNode, record: unknown): string {
  if (node.kind !== 'object') throw new Error('the crop record schema must describe an object');
  return node.fields.map((field) => renderField(field, '', record)).join('');
}
