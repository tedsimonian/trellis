import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';

/**
 * The gate on the two pipelines that ship this app.
 *
 * An EAS build costs credits, and building on every merge spent them faster
 * than the work justified. The captain's direction of 18 August 2026 is that a
 * person decides when a build is worth spending, once enough has landed on
 * `develop`, so neither shipping pipeline may start itself. This suite proves
 * that absence rather than tolerating it: the two files must declare no `on`
 * key at all, and no workflow in the directory may declare a trigger kind that
 * fires without somebody asking.
 *
 * That leaves the fingerprint comparison doing the job it always did, which is
 * to stop the build from inside a run somebody started: EAS compares its own
 * fingerprint of the native project against the builds it already holds, and a
 * run whose changes are JavaScript alone publishes an over-the-air update
 * instead. A hash this repository worked out for itself would be a second
 * opinion about a question the build service already answers, and the two
 * would drift.
 *
 * These files are configuration, so the suite reads what ships rather than a
 * copy of it: the assertions parse `.eas/workflows/*.yml` off disk.
 */

/** Where EAS reads its workflows from, which Expo requires to be beside `eas.json`. */
const WORKFLOWS_DIR = path.join(import.meta.dirname, '.eas', 'workflows');

/** The top-level key EAS reads a workflow's triggers from. */
const TRIGGER_KEY = 'on';

/**
 * The trigger kinds a workflow in this repository may declare.
 *
 * An allow list rather than a list of the kinds that are banned, so a trigger
 * EAS adds later fails here until somebody decides it is one a person pulls.
 * `workflow_dispatch` is the only member: it is a run somebody asked for.
 */
const MANUAL_TRIGGER_KINDS: readonly string[] = ['workflow_dispatch'];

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
  readonly on?: Record<string, unknown>;
  readonly jobs?: Record<string, Job>;
}

/** One shipping pipeline, against the three values that are all it may differ by. */
interface Pipeline {
  /** The workflow file, under `.eas/workflows`. */
  readonly file: string;
  /**
   * The EAS environment its jobs read the app's public values from.
   *
   * Not a build name, which is why the develop pipeline's is still `preview`:
   * EAS gives a project three environments by default and this repository does
   * not own their names. `apps/app/eas.json` states it in full.
   */
  readonly environment: string;
  /** The build profile in `eas.json` it builds and searches under. */
  readonly profile: string;
  /** The EAS update branch it publishes to, which is not a git branch. */
  readonly updateBranch: string;
}

/**
 * The two pipelines, which AGENTS.md describes as one file written twice.
 *
 * Both are named here rather than discovered, so that deleting a pipeline fails
 * this suite instead of quietly halving what it covers. Which git branch a
 * person runs each one against is no longer a property of the file, because
 * neither reads a branch to start itself. Since the Expo GitHub connection was
 * removed on 22 August 2026 a run uploads the working copy rather than reading
 * a branch at all, so it is the branch a person checks out before running the
 * command, and AGENTS.md holds it.
 */
const PIPELINES: readonly Pipeline[] = [
  {
    file: 'develop-android.yml',
    environment: 'preview',
    profile: 'develop',
    updateBranch: 'develop',
  },
  {
    file: 'production-android.yml',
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
 * Every workflow EAS would read out of the directory.
 *
 * @returns The file names, so a new workflow is covered by writing it.
 */
function workflowFiles(): readonly string[] {
  return readdirSync(WORKFLOWS_DIR).filter((file) => file.endsWith('.yml'));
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
 * The trigger kinds one workflow declares, whatever each one is filtered by.
 *
 * @param file - The file name, under `.eas/workflows`.
 * @returns The keys under `on`, and nothing when the workflow declares none.
 */
function triggerKinds(file: string): readonly string[] {
  return Object.keys(workflow(file).on ?? {});
}

describe.each(PIPELINES)('$file', (pipeline: Pipeline) => {
  it('declares no trigger, so nothing but a person can start it', () => {
    const parsed = workflow(pipeline.file);

    // The key itself, rather than an empty trigger map underneath it: a build
    // costs credits, so this file must give EAS nothing at all to read here.
    expect(Object.keys(parsed)).not.toContain(TRIGGER_KEY);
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

  it('publishes an update when one does, so the run still reaches the phone', () => {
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

  it('starts only when somebody asks, whichever workflow it is', () => {
    const automatic = workflowFiles().flatMap((file) =>
      triggerKinds(file)
        .filter((kind) => !MANUAL_TRIGGER_KINDS.includes(kind))
        .map((kind) => `${file} declares ${kind}`),
    );

    expect(automatic).toEqual([]);
  });
});
