import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';

/**
 * The gate on the two pipelines that ship this app.
 *
 * A build that should have run and did not is the expensive failure here,
 * because nothing announces it: the merge is green, the phone keeps the build
 * it had, and the first sign of trouble is a gardener reading last week's app.
 * That is what the `apps/app/**` paths filter did, so this suite holds the two
 * halves of the answer in place.
 *
 * The first half is that a push to the pipeline's own branch always starts it,
 * with nothing between the merge and the run that could decide it away.
 * The second is that the stop happens afterwards, inside the run, and comes
 * from EAS comparing its own fingerprint of the native project against the
 * builds it already holds. A hash this repository worked out for itself would
 * be a second opinion about a question the build service already answers, and
 * the two would drift.
 *
 * These files are configuration, so the suite reads what ships rather than a
 * copy of it: the assertions parse `.eas/workflows/*.yml` off disk.
 */

/** Where EAS reads its workflows from, which Expo requires to be beside `eas.json`. */
const WORKFLOWS_DIR = path.join(import.meta.dirname, '.eas', 'workflows');

/** The job that asks EAS what the native project fingerprints to. */
const FINGERPRINT_JOB = 'fingerprint';

/** The job that asks EAS whether it already holds a build carrying that fingerprint. */
const GET_BUILD_JOB = 'get_android_build';

/** The job that builds, which is the one the fingerprint stops. */
const BUILD_JOB = 'build_android';

/** The job that publishes an over-the-air update, which is what runs instead. */
const UPDATE_JOB = 'publish_android_update';

/** The one part of an EAS job this suite reads. */
interface Job {
  readonly type?: string;
  readonly environment?: string;
  readonly needs?: readonly string[];
  readonly if?: string;
  readonly params?: Record<string, unknown>;
}

/** The one part of an EAS workflow this suite reads. */
interface Workflow {
  readonly on?: { readonly push?: Record<string, unknown> };
  readonly jobs?: Record<string, Job>;
}

/** One shipping pipeline, against the four values that are all it may differ by. */
interface Pipeline {
  /** The workflow file, under `.eas/workflows`. */
  readonly file: string;
  /** The git branch whose pushes start it. */
  readonly branch: string;
  /** The EAS environment its jobs read the app's public values from. */
  readonly environment: string;
  /** The build profile in `eas.json` it builds and searches under. */
  readonly profile: string;
  /** The EAS update branch it publishes to, which is not a git branch. */
  readonly updateBranch: string;
}

/**
 * The two pipelines, which CLAUDE.md describes as one file written twice.
 *
 * Both are named here rather than discovered, so that deleting a pipeline fails
 * this suite instead of quietly halving what it covers.
 */
const PIPELINES: readonly Pipeline[] = [
  {
    file: 'preview-android.yml',
    branch: 'develop',
    environment: 'preview',
    profile: 'preview',
    updateBranch: 'preview',
  },
  {
    file: 'production-android.yml',
    branch: 'main',
    environment: 'production',
    profile: 'production',
    updateBranch: 'production',
  },
];

/**
 * One workflow file, parsed.
 *
 * @param file - The file name, under `.eas/workflows`.
 * @returns What EAS would read.
 */
function workflow(file: string): Workflow {
  return parseYaml(readFileSync(path.join(WORKFLOWS_DIR, file), 'utf8')) as Workflow;
}

/**
 * One job of a workflow, refused loudly when it is no longer there.
 *
 * A renamed job would otherwise leave every assertion about it reading
 * `undefined`, which is a suite that passes while covering nothing.
 *
 * @param parsed - The parsed workflow.
 * @param name - The job's key.
 * @returns The job.
 */
function job(parsed: Workflow, name: string): Job {
  const found = parsed.jobs?.[name];
  if (found === undefined) throw new Error(`${name} is not a job in this workflow.`);
  return found;
}

/**
 * The push trigger of a workflow, refused loudly when there is none.
 *
 * @param parsed - The parsed workflow.
 * @returns Everything the trigger declares, so a filter cannot hide in it.
 */
function pushTrigger(parsed: Workflow): Record<string, unknown> {
  const push = parsed.on?.push;
  if (push === undefined) throw new Error('This workflow is not started by a push.');
  return push;
}

describe.each(PIPELINES)('$file', (pipeline: Pipeline) => {
  it(`starts on every push to ${pipeline.branch}`, () => {
    const push = pushTrigger(workflow(pipeline.file));

    expect(push['branches']).toEqual([pipeline.branch]);
    // The whole trigger, so that a paths filter added back under any spelling
    // fails here rather than being read past.
    expect(Object.keys(push)).toEqual(['branches']);
  });

  it('takes the fingerprint comparison from EAS rather than making one', () => {
    const parsed = workflow(pipeline.file);

    expect(job(parsed, FINGERPRINT_JOB).type).toBe('fingerprint');
    expect(job(parsed, GET_BUILD_JOB)).toMatchObject({
      type: 'get-build',
      needs: [FINGERPRINT_JOB],
      params: {
        fingerprint_hash: `\${{ needs.${FINGERPRINT_JOB}.outputs.android_fingerprint_hash }}`,
        profile: pipeline.profile,
      },
    });
  });

  it('builds only when no build carries that fingerprint', () => {
    const built = job(workflow(pipeline.file), BUILD_JOB);

    expect(built.needs).toEqual([GET_BUILD_JOB]);
    expect(built.if).toBe(`\${{ !needs.${GET_BUILD_JOB}.outputs.build_id }}`);
    expect(built.params).toMatchObject({ platform: 'android', profile: pipeline.profile });
  });

  it('publishes an update when one does, so the merge still reaches the phone', () => {
    const published = job(workflow(pipeline.file), UPDATE_JOB);

    expect(published.needs).toEqual([GET_BUILD_JOB]);
    expect(published.if).toBe(`\${{ needs.${GET_BUILD_JOB}.outputs.build_id }}`);
    expect(published.type).toBe('update');
    expect(published.environment).toBe(pipeline.environment);
    expect(published.params).toMatchObject({
      platform: 'android',
      branch: pipeline.updateBranch,
    });
  });

  it('reads its public values from its own environment', () => {
    const parsed = workflow(pipeline.file);

    expect(job(parsed, FINGERPRINT_JOB).environment).toBe(pipeline.environment);
  });
});

describe('every EAS workflow', () => {
  it('is the same pipeline twice, so a change to one is a change to both', () => {
    const shapes = PIPELINES.map((pipeline) =>
      Object.entries(workflow(pipeline.file).jobs ?? {}).map(([name, declared]) => ({
        name,
        type: declared.type,
        needs: declared.needs,
      })),
    );

    expect(shapes[1]).toEqual(shapes[0]);
  });

  it('carries no path filter on anything a push starts', () => {
    const filtered = readdirSync(WORKFLOWS_DIR)
      .filter((file) => file.endsWith('.yml'))
      .filter((file) => {
        const push = workflow(file).on?.push;
        return push !== undefined && ('paths' in push || 'paths-ignore' in push);
      });

    expect(filtered).toEqual([]);
  });
});
