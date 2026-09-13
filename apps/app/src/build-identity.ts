import { z } from 'zod';

/**
 * Which build of the app is running, and where each half of that comes from.
 *
 * Nothing here is written down. Both figures are read back out of what the
 * build system already published: the version code off the installed binary
 * itself, and the commit out of the manifest `app.config.ts` stamped it into.
 * A literal in this file would be the exact failure the row exists to prevent,
 * because a number typed by hand goes stale the moment the next build lands and
 * says nothing about the copy actually drawing the screen.
 *
 * The type is here and the reading is in `read-build-identity.ts`, in the split
 * every other boundary in this app keeps: this half is plain TypeScript that
 * `app.config.ts` can import under Node at build time, and the other half names
 * the two Expo modules that only exist on a device.
 */

/**
 * The key under which `app.config.ts` publishes the commit into the Expo
 * manifest, and under which the app reads it back.
 *
 * One constant imported by both sides, so the two halves cannot disagree. The
 * same arrangement `PUBLIC_ENV_EXTRA_KEY` is in, and for the same reason.
 */
export const BUILD_COMMIT_EXTRA_KEY = 'buildCommit';

/**
 * The EAS build worker's own name for the commit a build was made from.
 *
 * A variable EAS sets on every build, alongside `EAS_BUILD_ID` and
 * `EAS_BUILD_PROFILE`. Reading it is the published route to the commit; there
 * is no other, because nothing in `expo-updates` or `expo-constants` carries a
 * revision of its own.
 *
 * It is a build variable and not an update one, so a build that later takes an
 * over-the-air update reads whatever the update's own manifest carried, which
 * today is nothing. That absence is stated on the row rather than papered over
 * with the build's commit, because after an update the build's commit is no
 * longer the commit the running JavaScript came from.
 */
export const EAS_COMMIT_ENV_KEY = 'EAS_BUILD_GIT_COMMIT_HASH';

/**
 * Every environment variable this app's build configuration reads that only an
 * EAS build worker ever sets.
 *
 * A closed set, because a name on it may not reach the EAS fingerprint: the
 * runtime version is a hash of the evaluated app config, the machine that
 * starts a build takes that hash with these names absent, the worker takes it
 * with them present, and EAS errors the build where the two differ.
 *
 * What a second name declared here inherits is the coverage, not a fix. The
 * hook in `apps/app/fingerprint.config.js` removes `extra.buildCommit` by name
 * and nothing else, so a second worker-only name on this list turns
 * `apps/app/fingerprint-off-the-build-worker.test.ts` red until somebody keeps
 * that one out of the hash too. Going red is the point: declaring the name here
 * is what forces the work, instead of leaving a build to discover it.
 *
 * This list is no longer the whole guard, and was never able to be. It holds
 * the line for the names somebody has already thought of, and an undeclared one
 * is invisible to it; the general half of that test is what holds the rest, by
 * standing a build worker's whole environment in place of this machine's rather
 * than by naming anything. So a name belongs here when declaring it is worth
 * more than the general half already gives: it is what states, in one place a
 * reader can find, which names this app's build configuration reads that a
 * developer machine never sets.
 */
export const NAMES_ONLY_A_BUILD_WORKER_SETS: readonly string[] = [EAS_COMMIT_ENV_KEY];

/** Which build of the app is drawing the screen. */
export interface BuildIdentity {
  /**
   * The app's own version string, as the installed copy states it.
   *
   * `app.config.ts` holds it under `version`, prebuild writes it into Android's
   * `versionName`, and both readers below hand back that one figure. It is the
   * figure a gardener can read back to us over the phone, which is why the
   * Account screen states this and no longer states the ordinal beside it.
   *
   * Null where no copy states one at all, which is the web bundle the visual
   * harness draws.
   */
  readonly version: string | null;
  /**
   * Android's own `versionCode` for the installed binary, as a string.
   *
   * The number expo.dev lists a build under, which is what makes a report from
   * a handset comparable with what has been built since. Null where there is no
   * installed binary at all, which is the web bundle the visual harness draws.
   */
  readonly versionCode: string | null;
  /**
   * The full commit hash the running JavaScript was published from.
   *
   * Null on a copy no EAS build produced, such as a bundle served by the
   * development server.
   */
  readonly commit: string | null;
}

/**
 * The commit, where the manifest carries one.
 *
 * Parsed rather than cast, because `extra` is whatever a manifest happened to
 * hold and an absent commit is an ordinary state rather than a failure: a
 * bundle from the development server has never been through a build worker. So
 * this answers null instead of throwing, which is the opposite of the reading
 * `env.ts` takes of the same block and is right for the opposite reason.
 *
 * @param extra - The Expo manifest's `extra` block, or anything else.
 * @returns The commit, or null where the manifest names none.
 */
export function buildCommitIn(extra: unknown): string | null {
  const parsed = z.object({ [BUILD_COMMIT_EXTRA_KEY]: z.string().nonempty() }).safeParse(extra);
  return parsed.success ? parsed.data[BUILD_COMMIT_EXTRA_KEY] : null;
}
