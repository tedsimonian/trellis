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

export const CONFORMANCE_ARTEFACT_PATH = 'data/models/conformance.json';

export async function registeredModelIds(): Promise<readonly string[]> {
  const ids: string[] = [];
  for (const item of await readdir(MODEL_REGISTRY_DIR, { withFileTypes: true })) {
    if (item.isDirectory()) ids.push(...(await idsUnder(path.join(MODEL_REGISTRY_DIR, item.name))));
  }
  return ids.sort();
}

async function idsUnder(provider: string): Promise<readonly string[]> {
  const ids: string[] = [];
  for (const file of await readdir(provider)) {
    if (!file.endsWith('.yaml')) continue;
    const parsed: unknown = parse(await readFile(path.join(provider, file), 'utf8'));
    ids.push(registryEntrySchema.parse(parsed).id);
  }
  return ids;
}

export interface ProbedModel {
  readonly modelId: string;
  readonly record: ConformanceRecord;
  readonly judgementFailures: readonly string[];
}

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
  const lost = unanswered === 0 ? '' : `, ${String(unanswered)} unanswered at the provider`;
  onProgress(`  judgement: ${String(correct)} of ${String(answered)} answered${lost}`);
  return {
    modelId,
    record: conformanceFrom(outcomes, judged.score),
    judgementFailures: judged.failed,
  };
}

// The gateway rate limits a burst of calls, and a limit tripped by running the probes
// concurrently would be recorded as a capability the model does not have.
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
