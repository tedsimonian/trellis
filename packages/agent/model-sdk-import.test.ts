import path from 'node:path';

import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';

/**
 * The gate that makes "no provider is named outside one package" a build
 * failure rather than an intention.
 *
 * Plan section 8.2 asks for a layer that can change model without changing a
 * job, and the whole of that rests on one boundary: a transport lives in
 * `packages/agent/src/adapters` and nothing above it names a vendor. An
 * intention nothing enforces is not a boundary, so `eslint.config.mjs` refuses
 * every model SDK everywhere else, including in the rest of this package.
 *
 * `src/provider-boundary.test.ts` is the other half, and the two catch
 * different things: this one catches an import, and that one catches a model
 * identifier written as a string, which is the far easier leak.
 *
 * This suite lints probes through the repository's real configuration rather
 * than asserting the configuration says the right thing, which is the shape
 * `apps/app/pressable-import.test.ts` set and for the same reason.
 */

/** Where `eslint.config.mjs` lives, which is two levels above `packages/agent`. */
const REPO_ROOT = path.join(import.meta.dirname, '..', '..');

/** The one directory allowed to hold a transport. */
const ADAPTER_FILE = path.join(REPO_ROOT, 'packages/agent/src/adapters/probe-adapter.ts');

/** This package above the adapter boundary, which is where a leak would be least visible. */
const LAYER_FILE = path.join(REPO_ROOT, 'packages/agent/src/probe-layer.ts');

/** The engine, which now runs on the phone as well as on this machine. */
const ENGINE_FILE = path.join(REPO_ROOT, 'packages/task-engine/src/probe-rule.ts');

/** The app's own source, which is the code Metro puts on the device. */
const APP_FILE = path.join(REPO_ROOT, 'apps/app/src/probe-screen.tsx');

/**
 * The repository configuration, with the type-aware rules switched off.
 *
 * They need a TypeScript program and these snippets are not on disk. Turning
 * them off costs nothing: `no-restricted-imports` reads the import specifier,
 * and nothing about that needs a type.
 */
const eslint = new ESLint({
  cwd: REPO_ROOT,
  overrideConfig: [{ files: ['**/*.ts', '**/*.tsx'], ...tseslint.configs.disableTypeChecked }],
});

/**
 * Lints a snippet as if it were the given file and returns what the import ban
 * refused.
 *
 * @param code - The snippet to lint.
 * @param filePath - The absolute path whose configuration should apply.
 * @returns Every message `no-restricted-imports` reported, in source order.
 */
async function refusedImports(code: string, filePath: string): Promise<readonly string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? [])
    .filter((message) => message.ruleId === 'no-restricted-imports')
    .map((message) => message.message);
}

/** The SDK this repository actually uses, which is the one a leak would reach for. */
const GATEWAY_IMPORT = "import { createGateway } from 'ai';\n";

describe('where a model SDK may be imported', () => {
  it('lets the adapter directory hold the transport', async () => {
    expect(await refusedImports(GATEWAY_IMPORT, ADAPTER_FILE)).toStrictEqual([]);
  });

  it('refuses it in the rest of the agent package', async () => {
    const messages = await refusedImports(GATEWAY_IMPORT, LAYER_FILE);

    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('packages/agent/src/adapters');
  });

  it('refuses it in the task engine, which runs on the phone', async () => {
    expect(await refusedImports(GATEWAY_IMPORT, ENGINE_FILE)).toHaveLength(1);
  });

  it('refuses it in the app, where the bundle carries no provider key at all', async () => {
    expect(await refusedImports(GATEWAY_IMPORT, APP_FILE)).toHaveLength(1);
  });

  it('refuses a provider package nobody has added yet', async () => {
    const messages = await refusedImports(
      "import Anthropic from '@anthropic-ai/sdk';\nimport OpenAI from 'openai';\n",
      LAYER_FILE,
    );

    expect(messages).toHaveLength(2);
  });

  it('leaves an ordinary dependency alone', async () => {
    const messages = await refusedImports("import { z } from 'zod';\n", LAYER_FILE);

    expect(messages).toStrictEqual([]);
  });
});
