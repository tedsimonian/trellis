import {
  TEMPERATURE_UNIT_VALUES,
  UNIT_SYSTEM_VALUES,
  renderMeasurementProse,
  unitPreferencesOf,
} from '@trellis/domain';
import { z } from 'zod';

import { cropRecordSchema, GARDENER_PROSE, type CropRecord } from '../schema.js';

export const EVERY_UNIT_SETTING = UNIT_SYSTEM_VALUES.flatMap((length) =>
  TEMPERATURE_UNIT_VALUES.map((temperature) => unitPreferencesOf(length, temperature)),
);

const STAGE_KEYED = z.object({ stage_key: z.string() });

function entrySegment(entry: unknown, index: number): string {
  const keyed = STAGE_KEYED.safeParse(entry);
  return keyed.success ? `.${keyed.data.stage_key}` : `[${String(index)}]`;
}

type ProseVisitor = (text: string, path: string) => void;

function visitProseValue(value: unknown, path: string, visit: ProseVisitor): void {
  if (typeof value === 'string') visit(value, path);
}

function unwrapped(schema: z.ZodType): z.core.$ZodType | null {
  if (schema instanceof z.ZodOptional) return schema.unwrap();
  if (schema instanceof z.ZodNullable) return schema.unwrap();
  if (schema instanceof z.ZodDefault) return schema.unwrap();
  return null;
}

function walkUnion(schema: z.ZodType, value: unknown, path: string, visit: ProseVisitor): void {
  if (!(schema instanceof z.ZodUnion)) return;
  for (const option of schema.options) walkProse(option, value, path, visit);
}

function walkArray(schema: z.ZodType, value: unknown, path: string, visit: ProseVisitor): void {
  if (!(schema instanceof z.ZodArray)) return;
  if (!Array.isArray(value)) return;
  const entries: readonly unknown[] = value;
  entries.forEach((entry, index) => {
    walkProse(schema.element, entry, `${path}${entrySegment(entry, index)}`, visit);
  });
}

function childPath(path: string, key: string): string {
  return path === '' ? key : `${path}.${key}`;
}

function fieldsOf(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null) return null;
  return { ...value };
}

function walkObject(schema: z.ZodType, value: unknown, path: string, visit: ProseVisitor): void {
  if (!(schema instanceof z.ZodObject)) return;
  const fields = fieldsOf(value);
  if (fields === null) return;
  const shape = schema.shape as Record<string, z.core.$ZodType>;
  for (const [key, field] of Object.entries(shape)) {
    walkProse(field, fields[key], childPath(path, key), visit);
  }
}

function walkContainer(schema: z.ZodType, value: unknown, path: string, visit: ProseVisitor): void {
  walkUnion(schema, value, path, visit);
  walkArray(schema, value, path, visit);
  walkObject(schema, value, path, visit);
}

export function walkProse(
  schema: z.core.$ZodType,
  value: unknown,
  path: string,
  visit: ProseVisitor,
): void {
  if (!(schema instanceof z.ZodType)) return;
  if (schema.description === GARDENER_PROSE) {
    visitProseValue(value, path, visit);
    return;
  }
  const inner = unwrapped(schema);
  if (inner !== null) {
    walkProse(inner, value, path, visit);
    return;
  }
  walkContainer(schema, value, path, visit);
}

export interface ProseRenderFailure {
  readonly path: string;
  readonly message: string;
}

function renderFailure(text: string, path: string): ProseRenderFailure | null {
  for (const units of EVERY_UNIT_SETTING) {
    try {
      renderMeasurementProse(text, units);
    } catch (error) {
      return { path, message: error instanceof Error ? error.message : String(error) };
    }
  }
  return null;
}

export function findProseThatWillNotRender(record: CropRecord): readonly ProseRenderFailure[] {
  const failures: ProseRenderFailure[] = [];
  walkProse(cropRecordSchema, record, '', (text, path) => {
    const failure = renderFailure(text, path);
    if (failure !== null) failures.push(failure);
  });
  return failures;
}
