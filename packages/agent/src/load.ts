import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { MODEL_REGISTRY_DIR } from '@trellis/config';
import { parse } from 'yaml';

import { catalogueIndex, catalogueSchema, type Catalogue } from './catalogue.js';
import type { AgentPurposeId } from './ports.js';
import {
  conformanceSchema,
  describeModel,
  purposeIndex,
  purposesSchema,
  registryEntrySchema,
  type Conformance,
  type ModelDescriptor,
  type PurposeEntry,
} from './registry.js';

const CATALOGUE_FILE = 'catalogue.json';

const CONFORMANCE_FILE = 'conformance.json';

const PURPOSES_FILE = 'purposes.yaml';

export const PROBE_SUITE_VERSION = 6;

export interface ModelRegistry {
  readonly catalogue: Catalogue;
  readonly conformance: Conformance;
  readonly models: ReadonlyMap<string, ModelDescriptor>;
  readonly purposes: ReadonlyMap<AgentPurposeId, PurposeEntry>;
}

async function readJson(directory: string, file: string): Promise<unknown> {
  return JSON.parse(await readFile(path.join(directory, file), 'utf8')) as unknown;
}

async function entryFiles(directory: string): Promise<readonly string[]> {
  const found: string[] = [];
  for (const item of await readdir(directory, { withFileTypes: true })) {
    if (!item.isDirectory()) continue;
    const provider = path.join(directory, item.name);
    for (const file of await readdir(provider)) {
      if (file.endsWith('.yaml')) found.push(path.join(provider, file));
    }
  }
  return found.sort();
}

export async function loadModelRegistry(
  directory: string = MODEL_REGISTRY_DIR,
): Promise<ModelRegistry> {
  const catalogue = catalogueSchema.parse(await readJson(directory, CATALOGUE_FILE));
  const conformance = conformanceSchema.parse(await readJson(directory, CONFORMANCE_FILE));
  if (conformance.suite_version !== PROBE_SUITE_VERSION) {
    throw new Error(
      `${CONFORMANCE_FILE} was measured by probe suite ${String(conformance.suite_version)} and this build runs suite ${String(PROBE_SUITE_VERSION)}. Re-run \`pnpm exec tsx tools/model-registry/src/cli.ts probe\`.`,
    );
  }

  const priced = catalogueIndex(catalogue);
  const models = new Map<string, ModelDescriptor>();
  for (const file of await entryFiles(directory)) {
    const entry = registryEntrySchema.parse(parse(await readFile(file, 'utf8')) as unknown);
    const catalogued = priced.get(entry.id);
    if (catalogued === undefined) {
      throw new Error(
        `${path.relative(directory, file)} names ${entry.id}, which the pulled catalogue does not carry. Re-run \`pnpm models:pull\`, or remove the entry.`,
      );
    }
    models.set(entry.id, describeModel(entry, catalogued, conformance.models[entry.id]));
  }

  const purposesFile: unknown = parse(await readFile(path.join(directory, PURPOSES_FILE), 'utf8'));
  const purposes = purposeIndex(purposesSchema.parse(purposesFile).purposes);
  return { catalogue, conformance, models, purposes };
}
