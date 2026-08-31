import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';

/**
 * The gate on the pipeline that ships this app.
 *
 * An EAS build costs credits, and until 31 August 2026 the control on that was
 * the absence of a trigger: a person started every run from a terminal, and
 * this suite proved that neither shipping pipeline could start itself. The
 * captain reversed that on 31 August 2026, once the Expo GitHub connection was
 * restored and the second long-lived branch was merged into `main` and
 * deleted. There is one
 * branch and one shipping pipeline now, and it builds on a push to `main`.
 *
 * So the cost control this suite guards moved rather than went. Four things
 * hold it up and each is asserted below. The fingerprint comparison stops the
 * build from inside a run: EAS compares its own fingerprint of the native
 * project against the builds it already holds, and a run whose changes are
 * JavaScript alone publishes an over-the-air update instead. A hash this
 * repository worked out for itself would be a second opinion about a question
 * the build service already answers, and the two would drift. The concurrency
 * group is what makes that comparison real, because two merges inside one
 * build window would each look for a build the other had not finished; it
 * queues rather than cancels, so a ship already in flight is not dropped for a
 * newer one. The trigger is bounded to `main` and to a push, so a pull request
 * cannot spend a build. And every other workflow in the directory still starts
 * only when somebody asks, which is what keeps the Maestro run, whose
 * `maestro` job needs a paid plan, from building on every pull request.
 *
 * These files are configuration, so the suite reads what ships rather than a
 * copy of it: the assertions parse `.eas/workflows/*.yml` off disk.
 */

/** Where EAS reads its workflows from, which Expo requires to be beside `eas.json`. */
const WORKFLOWS_DIR = path.join(import.meta.dirname, '.eas', 'workflows');

/**
 * The trigger kinds a workflow other than the shipping pipeline may declare.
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

/** A push trigger, which is the only automatic one this repository declares. */
interface PushTrigger {
  readonly branches?: readonly string[];
  readonly paths?: readonly string[];
}

/** How EAS is told to sequence two runs of one workflow. */
interface Concurrency {
  readonly group?: string;
  readonly cancel_in_progress?: boolean;
}

/** The one part of an EAS workflow this suite reads. */
interface Workflow {
  readonly on?: Record<string, unknown>;
  readonly concurrency?: Concurrency;
  readonly jobs?: Record<string, Job>;
}

/** The shipping pipeline, under `.eas/workflows`. */
const SHIPPING_PIPELINE = 'production-android.yml';

/** The EAS environment its jobs read the app's public values from. */
const SHIPPING_ENVIRONMENT = 'production';

/** The build profile in `eas.json` it builds and searches under. */
const SHIPPING_PROFILE = 'production';

/** The EAS update branch it publishes to, which is not a git branch. */
const SHIPPING_UPDATE_BRANCH = 'production';

/** The one git branch a push may ship from, which is the only one there is. */
const TRUNK = 'main';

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

describe(SHIPPING_PIPELINE, () => {
  it('ships on a push to the trunk and on no other branch', () => {
    const parsed = workflow(SHIPPING_PIPELINE);

    expect(triggerKinds(SHIPPING_PIPELINE)).toEqual(['push']);
    expect((parsed.on?.['push'] as PushTrigger).branches).toEqual([TRUNK]);
  });

  it('filters that trigger by no path, because a filter can decline to ship in silence', () => {
    // A merge commit whose own tip changes no file matches no path, so a paths
    // filter let the pipeline skip itself without saying so. The fingerprint
    // comparison below is what decides whether a build is spent.
    const push = workflow(SHIPPING_PIPELINE).on?.['push'] as PushTrigger;

    expect(push.paths).toBeUndefined();
  });

  it('queues a second merge rather than cancelling the ship already in flight', () => {
    const { concurrency } = workflow(SHIPPING_PIPELINE);

    expect(concurrency?.group ?? '').not.toBe('');
    expect(concurrency?.cancel_in_progress).toBe(false);
  });

  it('takes the fingerprint comparison from EAS rather than making one', () => {
    const parsed = workflow(SHIPPING_PIPELINE);

    expect(job(parsed, FINGERPRINT_JOB).type).toBe('fingerprint');
    expect(job(parsed, GET_BUILD_JOB)).toMatchObject({
      type: 'get-build',
      needs: [FINGERPRINT_JOB],
      params: {
        fingerprint_hash: `\${{ needs.${FINGERPRINT_JOB}.outputs.android_fingerprint_hash }}`,
        profile: SHIPPING_PROFILE,
      },
    });
  });

  it('builds only when no build carries that fingerprint', () => {
    const built = job(workflow(SHIPPING_PIPELINE), BUILD_JOB);

    expect(built.needs).toEqual([GET_BUILD_JOB]);
    expect(built.if).toBe(`\${{ !needs.${GET_BUILD_JOB}.outputs.build_id }}`);
    expect(built.params).toMatchObject({ platform: 'android', profile: SHIPPING_PROFILE });
  });

  it('publishes an update when one does, so the run still reaches the phone', () => {
    const published = job(workflow(SHIPPING_PIPELINE), UPDATE_JOB);

    expect(published.needs).toEqual([GET_BUILD_JOB]);
    expect(published.if).toBe(`\${{ needs.${GET_BUILD_JOB}.outputs.build_id }}`);
    expect(published.type).toBe('update');
    expect(published.environment).toBe(SHIPPING_ENVIRONMENT);
    expect(published.params).toMatchObject({
      platform: 'android',
      branch: SHIPPING_UPDATE_BRANCH,
    });
  });

  it('reads its public values from the production environment', () => {
    const parsed = workflow(SHIPPING_PIPELINE);

    expect(job(parsed, FINGERPRINT_JOB).environment).toBe(SHIPPING_ENVIRONMENT);
  });
});

describe('every EAS workflow', () => {
  it('is still there, because a deleted pipeline ships nothing', () => {
    expect(workflowFiles()).toContain(SHIPPING_PIPELINE);
  });

  it('starts only when somebody asks, unless it is the one that ships', () => {
    const automatic = workflowFiles()
      .filter((file) => file !== SHIPPING_PIPELINE)
      .flatMap((file) =>
        triggerKinds(file)
          .filter((kind) => !MANUAL_TRIGGER_KINDS.includes(kind))
          .map((kind) => `${file} declares ${kind}`),
      );

    expect(automatic).toEqual([]);
  });
});
