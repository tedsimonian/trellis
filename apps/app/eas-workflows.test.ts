import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';

/**
 * The gate on the pipelines that build this app, and on the profiles they name.
 *
 * An EAS build costs credits, and until 31 August 2026 the control on that was
 * the absence of a trigger: a person started every run from a terminal, and
 * this suite proved that neither shipping pipeline could start itself. The
 * captain reversed that on 31 August 2026, once the Expo GitHub connection was
 * restored and the second long-lived branch was merged into `main` and
 * deleted. There is one branch and one shipping pipeline now, and it builds on
 * a push to `main`.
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
 * `maestro` job needs a paid plan, from building on every pull request, and
 * what keeps the internal APK a maintainer installs by hand off every merge.
 *
 * **The two build pipelines are one shape asserted twice.** `PIPELINES` below
 * is the whole of the difference between them, which is the EAS environment
 * they read, the build profile they name and the update branch they publish to;
 * everything else about the four jobs is shared and is asserted for both, so a
 * second pipeline cannot quietly grow a shape the first was held to.
 *
 * **A channel is the other half of the cost control and is a correctness one.**
 * A channel is baked into the binary and EAS links each one to the update
 * branch of its own name, so two profiles sharing a channel cross-deliver:
 * a store release lands on a maintainer's test build and the reverse. That is
 * a claim about `eas.json` rather than about a workflow, so this suite reads
 * that file too.
 *
 * These files are configuration, so the suite reads what ships rather than a
 * copy of it: the assertions parse `.eas/workflows/*.yml` and `eas.json` off
 * disk.
 */

/** Where EAS reads its workflows from, which Expo requires to be beside `eas.json`. */
const WORKFLOWS_DIR = path.join(import.meta.dirname, '.eas', 'workflows');

/** The build profiles, which the workflows name and a phone is built from. */
const EAS_JSON = path.join(import.meta.dirname, 'eas.json');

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

/** The pipeline that builds the APK a maintainer installs by hand. */
const INTERNAL_PIPELINE = 'internal-android.yml';

/** The build profile that pipeline names, which is the one it proves. */
const INTERNAL_PROFILE = 'internal';

/** The one git branch a push may ship from, which is the only one there is. */
const TRUNK = 'main';

/** What one build pipeline names, which is the whole of the difference between them. */
interface Pipeline {
  /** The file name, under `.eas/workflows`. */
  readonly file: string;
  /** The EAS environment its jobs read the app's public values from. */
  readonly environment: string;
  /** The build profile in `eas.json` it builds and searches under. */
  readonly profile: string;
  /** The EAS update branch it publishes to, which is not a git branch. */
  readonly updateBranch: string;
}

/** Every pipeline that can spend a build, which is every one that has these four jobs. */
const PIPELINES: readonly Pipeline[] = [
  {
    file: SHIPPING_PIPELINE,
    environment: 'production',
    profile: 'production',
    updateBranch: 'production',
  },
  {
    file: INTERNAL_PIPELINE,
    environment: 'preview',
    profile: INTERNAL_PROFILE,
    updateBranch: INTERNAL_PROFILE,
  },
];

/** The keys of a build profile this suite reads, which is all of the ones it may hold. */
interface BuildProfile {
  readonly channel?: string;
  readonly distribution?: string;
  readonly environment?: string;
  readonly developmentClient?: boolean;
  readonly withoutCredentials?: boolean;
  readonly autoIncrement?: boolean;
  readonly android?: Record<string, unknown>;
  readonly ios?: Record<string, unknown>;
}

/** The one part of `eas.json` this suite reads. */
interface EasJson {
  readonly build?: Record<string, BuildProfile>;
}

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
 * The build profiles, with the file's own comments taken off.
 *
 * `eas.json` is JSON with comments, which nothing in this workspace parses, and
 * every comment in it is a whole line. Dropping those lines is therefore exact
 * rather than approximate, and a comment written after a value on a line of its
 * own fails here loudly instead of being read wrong.
 *
 * @returns What EAS would read.
 */
function readEasJson(): EasJson {
  const lines = readFileSync(EAS_JSON, 'utf8')
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('//'));
  return JSON.parse(lines.join('\n')) as EasJson;
}

/**
 * One build profile, refused loudly when it is no longer there.
 *
 * @param name - The profile's key under `build`.
 * @returns The profile.
 */
function profile(name: string): BuildProfile {
  const found = readEasJson().build?.[name];
  if (found === undefined) throw new Error(`${name} is not a build profile in eas.json.`);
  return found;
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

describe.each(PIPELINES)('$file', ({ file, environment, profile: named, updateBranch }) => {
  it('queues a second run rather than cancelling the one already in flight', () => {
    const { concurrency } = workflow(file);

    expect(concurrency?.group ?? '').not.toBe('');
    expect(concurrency?.cancel_in_progress).toBe(false);
  });

  it('takes the fingerprint comparison from EAS rather than making one', () => {
    const parsed = workflow(file);

    expect(job(parsed, FINGERPRINT_JOB).type).toBe('fingerprint');
    expect(job(parsed, GET_BUILD_JOB)).toMatchObject({
      type: 'get-build',
      needs: [FINGERPRINT_JOB],
      params: {
        fingerprint_hash: `\${{ needs.${FINGERPRINT_JOB}.outputs.android_fingerprint_hash }}`,
        profile: named,
      },
    });
  });

  it('builds only when no build carries that fingerprint', () => {
    const built = job(workflow(file), BUILD_JOB);

    expect(built.needs).toEqual([GET_BUILD_JOB]);
    expect(built.if).toBe(`\${{ !needs.${GET_BUILD_JOB}.outputs.build_id }}`);
    expect(built.params).toMatchObject({ platform: 'android', profile: named });
  });

  it('publishes an update when one does, so the run still reaches the phone', () => {
    const published = job(workflow(file), UPDATE_JOB);

    expect(published.needs).toEqual([GET_BUILD_JOB]);
    expect(published.if).toBe(`\${{ needs.${GET_BUILD_JOB}.outputs.build_id }}`);
    expect(published.type).toBe('update');
    expect(published.environment).toBe(environment);
    expect(published.params).toMatchObject({ platform: 'android', branch: updateBranch });
  });

  it('reads its public values from the environment its profile names', () => {
    expect(job(workflow(file), FINGERPRINT_JOB).environment).toBe(environment);
    expect(profile(named).environment).toBe(environment);
  });
});

describe(SHIPPING_PIPELINE, () => {
  it('ships on a push to the trunk and on no other branch', () => {
    const parsed = workflow(SHIPPING_PIPELINE);

    expect(triggerKinds(SHIPPING_PIPELINE)).toEqual(['push']);
    expect((parsed.on?.['push'] as PushTrigger).branches).toEqual([TRUNK]);
  });

  it('filters that trigger by no path, because a filter can decline to ship in silence', () => {
    // A merge commit whose own tip changes no file matches no path, so a paths
    // filter let the pipeline skip itself without saying so. The fingerprint
    // comparison above is what decides whether a build is spent.
    const push = workflow(SHIPPING_PIPELINE).on?.['push'] as PushTrigger;

    expect(push.paths).toBeUndefined();
  });
});

describe(INTERNAL_PIPELINE, () => {
  it('starts only when a maintainer asks, so the per-merge spend is unchanged', () => {
    expect(triggerKinds(INTERNAL_PIPELINE)).toEqual(['workflow_dispatch']);
  });
});

describe('every EAS workflow', () => {
  it('is still there, because a deleted pipeline ships nothing', () => {
    expect(workflowFiles()).toContain(SHIPPING_PIPELINE);
    expect(workflowFiles()).toContain(INTERNAL_PIPELINE);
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

describe('eas.json', () => {
  it('gives every profile that names a channel one of its own', () => {
    // A channel is baked into the binary and EAS links each one to the update
    // branch of its own name, so a shared channel is an update meant for one
    // build reaching another.
    const named = Object.values(readEasJson().build ?? {})
      .map((each) => each.channel)
      .filter((channel) => channel !== undefined);

    expect([...new Set(named)]).toHaveLength(named.length);
  });

  it('builds the real app internally, and not a shell or a debug-signed stand-in', () => {
    // Stated whole rather than key by key, so a `developmentClient` or a
    // `withoutCredentials` added later fails here. The first would make this a
    // shell that fetches its bundle from Metro, and the second would have EAS
    // sign it with a debug key, which is the certificate no Android OAuth
    // client names and the reason `e2e-test` cannot sign in.
    expect(profile(INTERNAL_PROFILE)).toEqual({
      distribution: 'internal',
      environment: 'preview',
      channel: INTERNAL_PROFILE,
      autoIncrement: true,
      android: { buildType: 'apk' },
    });
  });

  it('installs over the build already on the handset', () => {
    // Android refuses a version code at or under the one it holds, and
    // `appVersionSource: remote` puts the counter on EAS, so the profile has to
    // ask for the next one rather than reusing whatever the config carries.
    expect(profile(INTERNAL_PROFILE).autoIncrement).toBe(true);
  });
});
