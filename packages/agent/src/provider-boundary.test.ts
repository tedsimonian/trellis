import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { REPO_ROOT } from '@trellis/config';
import { describe, expect, it } from 'vitest';

/**
 * The other half of the rule ESLint holds up.
 *
 * `no-restricted-imports` refuses a provider SDK outside `packages/agent/src/adapters`.
 * It cannot refuse a model identifier written as a string, and a string is how
 * a model name actually leaks: a call site that "just needs Haiku for this one"
 * writes `anthropic/claude-haiku-4.5` and never imports anything.
 *
 * So this walks the source tree and fails on a provider-and-model identifier
 * anywhere outside the two places one belongs, which are `packages/agent` and
 * the registry in `data/models`. That is plan section 8.2's CI check, run as a
 * test so it needs no extra workflow step.
 */

/** The workspace roots, listed rather than walked from the repository root, so `node_modules` is never entered. */
const SOURCE_ROOTS = ['apps', 'packages', 'tools', 'supabase'];

/** Where a model identifier is allowed to appear, as repository-relative prefixes. */
const ALLOWED = ['packages/agent/'];

/**
 * What a gateway model identifier looks like.
 *
 * Assembled from the provider names the gateway actually serves rather than
 * from a generic `word/word`, because a generic one matches every import path
 * and every file path in the repository.
 */
const PROVIDERS = [
  'anthropic',
  'openai',
  'google',
  'alibaba',
  'amazon',
  'zai',
  'mistral',
  'meta',
  'xai',
  'deepseek',
  'moonshotai',
  'minimax',
];

/** The model families those providers publish, which is the half that makes a match a model. */
const FAMILIES = ['claude', 'gpt', 'gemini', 'qwen', 'nova', 'glm', 'llama', 'grok', 'kimi'];

/** One identifier, such as `anthropic/claude-sonnet-5`. */
const MODEL_IDENTIFIER = new RegExp(`\\b(${PROVIDERS.join('|')})/(${FAMILIES.join('|')})`, 'u');

/** The file kinds this walk reads. */
const SOURCE_SUFFIXES = ['.ts', '.tsx', '.sql', '.mjs'];

/** Every source file under one root, skipping anything a package manager wrote. */
async function sourceFiles(root: string): Promise<readonly string[]> {
  const found: string[] = [];
  const queue = [path.join(REPO_ROOT, root)];
  while (queue.length > 0) {
    const directory = queue.pop();
    if (directory === undefined) break;
    for (const item of await readdir(directory, { withFileTypes: true })) {
      const full = path.join(directory, item.name);
      if (item.isDirectory()) {
        if (item.name !== 'node_modules' && item.name !== 'dist') queue.push(full);
      } else if (SOURCE_SUFFIXES.some((suffix) => item.name.endsWith(suffix))) {
        found.push(full);
      }
    }
  }
  return found;
}

describe('where a model may be named', () => {
  it('names no model outside packages/agent and the registry it reads', async () => {
    const offenders: string[] = [];
    for (const root of SOURCE_ROOTS) {
      for (const file of await sourceFiles(root)) {
        const relative = path.relative(REPO_ROOT, file);
        if (ALLOWED.some((prefix) => relative.startsWith(prefix))) continue;
        const match = MODEL_IDENTIFIER.exec(await readFile(file, 'utf8'));
        if (match !== null) offenders.push(`${relative}: ${match[0]}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('would catch one if it appeared, which is the only way this test is worth having', () => {
    expect(MODEL_IDENTIFIER.test("const model = 'anthropic/claude-sonnet-5';")).toBe(true);
    expect(MODEL_IDENTIFIER.test("import { z } from 'zod';")).toBe(false);
    expect(MODEL_IDENTIFIER.test("import { thing } from './google/thing.js';")).toBe(false);
  });
});
