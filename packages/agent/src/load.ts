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

/** The pulled gateway catalogue, which is where every price and limit comes from. */
const CATALOGUE_FILE = 'catalogue.json';

/** What the probe suite measured, which is what admits a model to a tier. */
const CONFORMANCE_FILE = 'conformance.json';

/** The job registry: which model each purpose uses, and why. */
const PURPOSES_FILE = 'purposes.yaml';

/**
 * The probe suite this loader understands.
 *
 * A conformance record written by a different suite is refused rather than
 * trusted, because a pass recorded against a question that has since changed is
 * not evidence for the question being asked now. Bump this in `probe.ts` and
 * here together, and re-probe.
 */
export const PROBE_SUITE_VERSION = 6;

/** Everything `data/models` holds, joined and ready to route on. */
export interface ModelRegistry {
  readonly catalogue: Catalogue;
  readonly conformance: Conformance;
  readonly models: ReadonlyMap<string, ModelDescriptor>;
  readonly purposes: ReadonlyMap<AgentPurposeId, PurposeEntry>;
}

/** Reads and parses one JSON file under the registry directory. */
async function readJson(directory: string, file: string): Promise<unknown> {
  return JSON.parse(await readFile(path.join(directory, file), 'utf8')) as unknown;
}

/**
 * Every curated entry file, which is one YAML per model under a provider directory.
 *
 * @param directory - The registry directory.
 * @returns The absolute paths, sorted, so a load is deterministic.
 */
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

/**
 * Loads the whole registry, joining the curated entries to the pulled catalogue
 * and to the probe measurement.
 *
 * The join is where the two failures that matter are caught. A model whose id
 * the catalogue does not know cannot be priced, and a price is not something
 * this repository will invent, so the load fails rather than routing to a model
 * whose cost is unknown. A conformance file from an older probe suite is
 * refused for the same reason: it answers a question nobody asked.
 *
 * @param directory - Where the registry lives. Defaults to `data/models`.
 * @returns The joined registry.
 * @throws {Error} When a file is malformed, or a curated entry names a model the
 *   catalogue does not carry, or the measurement is from another suite.
 */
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
