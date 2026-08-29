import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import {
  conformanceFrom,
  createGatewayAdapter,
  probeCapabilities,
  REVIEW_MAX_OUTPUT_TOKENS,
  scoreJudgement,
  registryEntrySchema,
  SUITE_VERSION,
  type ConformanceRecord,
  type ModelAdapter,
} from '@trellis/agent';
import type { GeneratedArtefact } from '@trellis/artefacts';
import { MODEL_REGISTRY_DIR } from '@trellis/config';
import { parse } from 'yaml';

/** Where the measurement is committed, relative to the repository root. */
export const CONFORMANCE_ARTEFACT_PATH = 'data/models/conformance.json';

/**
 * Every model the registry carries, from the curated entry files.
 *
 * The probe run follows the registry rather than a list of its own, which is
 * what makes "run it on any registry change" a real instruction: adding a
 * candidate is adding a file, and the next run measures it.
 *
 * @returns The model ids, sorted.
 */
export async function registeredModelIds(): Promise<readonly string[]> {
  const ids: string[] = [];
  for (const item of await readdir(MODEL_REGISTRY_DIR, { withFileTypes: true })) {
    if (item.isDirectory()) ids.push(...(await idsUnder(path.join(MODEL_REGISTRY_DIR, item.name))));
  }
  return ids.sort();
}

/**
 * The model ids declared by one provider directory.
 *
 * @param provider - The directory, such as `data/models/openai`.
 * @returns The ids its entry files name.
 */
async function idsUnder(provider: string): Promise<readonly string[]> {
  const ids: string[] = [];
  for (const file of await readdir(provider)) {
    if (!file.endsWith('.yaml')) continue;
    const parsed: unknown = parse(await readFile(path.join(provider, file), 'utf8'));
    ids.push(registryEntrySchema.parse(parsed).id);
  }
  return ids;
}

/** What one model's probe run produced, for the terminal as well as for the artefact. */
export interface ProbedModel {
  readonly modelId: string;
  readonly record: ConformanceRecord;
  /**
   * The judgement rounds it did not get right, each with what was seen.
   *
   * A round lost at the provider is in this list and says so, rather than being
   * hidden: it costs the run a round of evidence, and only the person watching
   * can decide whether that is worth re-running.
   */
  readonly judgementFailures: readonly string[];
}

/**
 * Probes one model and scores it where the probes admit it to the full tier.
 *
 * Judgement is scored only for a full-tier model, and that is a statement
 * rather than an economy: the scorer sends the real review prompt and reads the
 * real response schema, so a model that cannot answer in that shape has no
 * judgement to measure.
 *
 * @param adapter - The gateway adapter.
 * @param modelId - The model to probe.
 * @param onProgress - Called as each stage finishes, so a long run says where it is.
 * @returns What was measured.
 */
export async function probeModel(
  adapter: ModelAdapter,
  modelId: string,
  onProgress: (message: string) => void,
): Promise<ProbedModel> {
  const outcomes = await probeCapabilities(adapter, modelId);
  const passed = outcomes.filter((outcome) => outcome.passed).length;
  onProgress(`  capabilities: ${String(passed)} of ${String(outcomes.length)}`);

  const provisional = conformanceFrom(outcomes, null);
  if (provisional.tier !== 'full') {
    return { modelId, record: provisional, judgementFailures: [] };
  }

  const judged = await scoreJudgement(adapter, modelId, REVIEW_MAX_OUTPUT_TOKENS);
  const { correct, answered, unanswered } = judged.score;
  // The two figures are said apart, because "17 of 18" and "17 of 17, one round
  // lost at the provider" are the same model and a different measurement, and a
  // person watching a long run is the only one who can decide to run it again.
  const lost = unanswered === 0 ? '' : `, ${String(unanswered)} unanswered at the provider`;
  onProgress(`  judgement: ${String(correct)} of ${String(answered)} answered${lost}`);
  return {
    modelId,
    record: conformanceFrom(outcomes, judged.score),
    judgementFailures: judged.failed,
  };
}

/**
 * Runs the whole suite over a set of models and builds the artefact.
 *
 * Sequential, for the reason the capability probes are: this is a burst of
 * calls against one shared rate limit, and a limit tripped by concurrency would
 * be recorded as a capability a model does not have.
 *
 * @param modelIds - The models to probe.
 * @param probedAt - The instant of the run, injected rather than read.
 * @param onProgress - Called as the run moves, so it says where it is.
 * @returns The artefact to write, and what was measured.
 */
export async function runProbes(
  modelIds: readonly string[],
  probedAt: Date,
  onProgress: (message: string) => void,
): Promise<{ readonly artefact: GeneratedArtefact; readonly probed: readonly ProbedModel[] }> {
  const adapter = createGatewayAdapter();
  const probed: ProbedModel[] = [];
  for (const modelId of modelIds) {
    onProgress(modelId);
    probed.push(await probeModel(adapter, modelId, onProgress));
  }

  const models: Record<string, ConformanceRecord> = {};
  for (const entry of [...probed].sort((a, b) => a.modelId.localeCompare(b.modelId))) {
    models[entry.modelId] = entry.record;
  }
  const conformance = {
    probed_at: probedAt.toISOString(),
    suite_version: SUITE_VERSION,
    models,
  };
  return {
    artefact: {
      path: CONFORMANCE_ARTEFACT_PATH,
      contents: `${JSON.stringify(conformance, null, 2)}\n`,
    },
    probed,
  };
}
