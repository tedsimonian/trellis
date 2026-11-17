import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { REPO_ROOT } from '@trellis/config';

import type { StateModel } from './models.js';
import type { Toolchain } from './toolchain.js';

export interface EngineOutput {
  readonly chart: string;
  readonly report: string;
}

const MODELS_ROOT = path.join(REPO_ROOT, 'tools', 'statechart', 'models');

const EVERY_RULE_HOLDS_EXIT = 0;

const A_RULE_BREAKS_EXIT = 1;

function engineArguments(model: StateModel, out: string): readonly string[] {
  const folder = path.join(MODELS_ROOT, model.folder);
  return [
    path.join(folder, `${model.spec}.tla`),
    '--config',
    path.join(folder, `${model.spec}.cfg`),
    '--view',
    path.join(folder, 'view.ts'),
    '--out',
    out,
  ];
}

interface EngineRun {
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

/** Runs the engine on one model and resolves with its exit code and what it printed: the report on stdout, any failure on stderr. */
function engineRun(tools: Toolchain, model: StateModel, out: string): Promise<EngineRun> {
  return new Promise((resolve, reject) => {
    const child = spawn(path.join(tools.engine, 'statechart'), engineArguments(model, out), {
      env: { ...process.env, JAVA: tools.java, TLA2TOOLS: tools.tlaTools },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.on('error', reject);
    child.on('close', (code) => {
      resolve({ code, stdout, stderr });
    });
  });
}

async function chartOf(out: string, model: StateModel): Promise<string> {
  try {
    return await readFile(path.join(out, 'chart.mmd'), 'utf8');
  } catch {
    throw new Error(`${model.spec} has too many states for a chart. Make the model smaller.`);
  }
}

/** Checks one model with TLC through the statechart engine and returns its chart and report. */
export async function checkedModel(tools: Toolchain, model: StateModel): Promise<EngineOutput> {
  const out = await mkdtemp(path.join(os.tmpdir(), 'trellis-statechart-'));
  try {
    const { code, stdout, stderr } = await engineRun(tools, model, out);
    if (code !== EVERY_RULE_HOLDS_EXIT && code !== A_RULE_BREAKS_EXIT)
      throw new Error(`The statechart engine stopped on ${model.spec}:\n${stderr}`);
    return { chart: await chartOf(out, model), report: stdout };
  } finally {
    await rm(out, { recursive: true, force: true });
  }
}
