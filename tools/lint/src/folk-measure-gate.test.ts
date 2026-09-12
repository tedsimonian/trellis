import path from 'node:path';

import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';

/**
 * The gate that holds design system amendment A5 over the generator itself.
 *
 * `packages/task-engine/src/generate.ts` writes both halves of a held
 * candidate. `reason` is prose for a developer reading `pnpm simulate`, and
 * `said` is the sentence a gardener reads: `cancelledLines` in `apps/engine/src/copy.ts` puts it
 * verbatim into `diary_entries.body`, which is append-only, so a folk measure
 * that reaches it cannot be taken back. Amendment A6 already covered this file,
 * because `eslint.config.mjs` applies NO_HARDCODED_UNITS to the whole package;
 * A5 did not, because its scope is a named file list and this file was not on
 * it.
 *
 * The file is now on that list whole rather than by a selector aimed at the
 * gardener's half, and three of these probes are why: today's code writes a
 * `said` three ways that no property-keyed selector would see. What gating it
 * whole costs is a probe of its own, stated as a test so it is a decision on
 * the record rather than a surprise.
 *
 * This suite lints probes through the repository's real configuration rather
 * than asserting the configuration says the right thing, which is the shape
 * `packages/agent/model-sdk-import.test.ts` set and for the same reason. It
 * sits here rather than beside the generator because `NO_ENGINE_IO` refuses
 * `node:path` inside `packages/task-engine`, tests included, and the tools are
 * the layer that is allowed to read the tree the configuration is rooted in.
 */

/** Where `eslint.config.mjs` lives, which is three levels above `tools/lint/src`. */
const REPO_ROOT = path.join(import.meta.dirname, '..', '..', '..');

/** The generator, which is the file this gate was extended to cover. */
const GENERATOR_FILE = path.join(REPO_ROOT, 'packages/task-engine/src/generate.ts');

/**
 * A sibling in the same package that writes no prose.
 *
 * It is what the generator's path answered before this gate was extended, so a
 * probe refused at one path and allowed at this one is the whole of what the
 * change did.
 */
const SIBLING_FILE = path.join(REPO_ROOT, 'packages/task-engine/src/capacity.ts');

/**
 * The repository configuration, with the type-aware rules switched off.
 *
 * They need a TypeScript program and these snippets are not the file on disk.
 * Turning them off costs nothing: `no-restricted-syntax` reads the syntax tree,
 * and nothing about a string literal needs a type.
 */
const eslint = new ESLint({
  cwd: REPO_ROOT,
  overrideConfig: [{ files: ['**/*.ts', '**/*.tsx'], ...tseslint.configs.disableTypeChecked }],
});

/**
 * Lints a snippet as if it were the given file and returns what A5 refused.
 *
 * `no-restricted-syntax` carries several selector sets at these paths, so the
 * messages are filtered down to the folk-measure one by its own first sentence.
 *
 * @param code - The snippet to lint.
 * @param filePath - The absolute path whose configuration should apply.
 * @returns Every folk-measure refusal, in source order.
 */
async function refusedMeasures(code: string, filePath: string): Promise<readonly string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? [])
    .filter((message) => message.ruleId === 'no-restricted-syntax')
    .map((message) => message.message)
    .filter((message) => message.startsWith('Folk measure'));
}

/** The gardener's half of a hold, written the way every gate in the file writes it. */
const SAID_INLINE = `hold(builder, 'sow.direct', item, reason, {
  said: 'these seeds want covering a knuckle deep',
});
`;

/** The same sentence with the dimension stated, which is what A5 asks for. */
const SAID_STATED = `hold(builder, 'sow.direct', item, reason, {
  said: \`these seeds want covering \${stated(context, depth, 'mm')} deep\`,
});
`;

describe('a folk measure in the generator', () => {
  it('is refused in the gardener half of a hold', async () => {
    const messages = await refusedMeasures(SAID_INLINE, GENERATOR_FILE);

    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('amendment A5');
  });

  it('is allowed once the dimension is stated as a number with a unit', async () => {
    expect(await refusedMeasures(SAID_STATED, GENERATOR_FILE)).toStrictEqual([]);
  });

  it('is refused in a module constant a hold reads its sentence from', async () => {
    const messages = await refusedMeasures(
      "const NOTHING_SAID = 'the shade is about a hand above these plants';\n",
      GENERATOR_FILE,
    );

    expect(messages).toHaveLength(1);
  });

  it('is refused in a helper that returns the sentence rather than writing it inline', async () => {
    const messages = await refusedMeasures(
      "function words(): HoldWords {\n  return { reason, said: 'water these plants a watering can each' };\n}\n",
      GENERATOR_FILE,
    );

    expect(messages).toHaveLength(1);
  });

  it('is refused in the log half too, which is what gating the file whole costs', async () => {
    const messages = await refusedMeasures(
      "hold(builder, 'sow.direct', item, 'held: a handful of models answered');\n",
      GENERATOR_FILE,
    );

    expect(messages).toHaveLength(1);
  });

  it('is left alone in a sibling of the same package, which writes no prose', async () => {
    expect(await refusedMeasures(SAID_INLINE, SIBLING_FILE)).toStrictEqual([]);
  });
});
