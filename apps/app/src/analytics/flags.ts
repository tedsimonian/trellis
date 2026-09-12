import { z } from 'zod';

/**
 * The switches this product may ask a service about, and the reading of what it
 * answered.
 *
 * **A flag that could not be read is off, and that is not a failure.** Nothing
 * here throws, nothing here reaches a screen, and a product that never got an
 * answer behaves exactly as a product whose flags are all off does, which is how
 * it behaved before any of this existed. The reason a read did not land goes to
 * `apps/app/src/log.ts` and no further.
 *
 * **A flag is not one of this product's own decisions.** `PLANS_ARE_IN_FORCE`
 * holds a surface back and is a decision on the record with a comment saying who
 * took it and when. `ADD_CARD_AT_ONE_SPACE` was the other and went on 11
 * September 2026, with the row it held back. A service that can be changed from a
 * dashboard is a different thing and does not replace it: it is for a switch
 * somebody has to be able to throw between builds, and the one declared below is
 * exactly that.
 *
 * **An experiment is a multivariate flag, so one reading answers both.** Which
 * arm this installation was served is read once and held for the session, in
 * `analytics.ts`, so a screen cannot change under somebody halfway through a
 * flow. The arm travels as a property on every measurement and never as an
 * identity of its own.
 *
 * Pure. The request itself is `posthog.ts`.
 */

/**
 * Every flag this product may ask about.
 *
 * One today, and it is the switch that a product measuring itself has to have:
 * a way to stop measuring without shipping a build. It is phrased so that off
 * means normal, because a flag that could not be read is off and the answer to
 * a service that is out of reach cannot be "stop working".
 *
 * The list is closed for the reason every vocabulary in this repository is: a
 * flag key typed at a call site is a key nothing owns, and a key that stops
 * matching the dashboard fails silently for ever.
 */
export const FEATURE_FLAGS = ['analytics.paused'] as const;

/** One flag, by the name the dashboard knows it by. */
export type FeatureFlag = (typeof FEATURE_FLAGS)[number];

/** An experiment this product is running, and every arm it is allowed to serve. */
export interface Experiment {
  /** The multivariate flag the experiment is run on. */
  readonly key: string;
  /**
   * The arms, by name.
   *
   * Closed for the same reason the flag list is, and for one more: the arm
   * becomes a property on every measurement, and a property that could carry
   * any string the service happened to answer with would be the one hole in a
   * vocabulary that is otherwise shut. An arm outside this list is read as no
   * arm at all.
   */
  readonly arms: readonly string[];
}

/**
 * Every experiment being run.
 *
 * None today, and that is the honest state rather than a gap: starting one is a
 * decision about the product and this branch draws nothing. The machinery is
 * here and every function that touches it takes the table as an argument, which
 * is the shape `entitlements.ts` already uses, so `flags.test.ts` drives it with
 * a table of its own exactly as `entitlements.test.ts` does.
 */
export const EXPERIMENTS: readonly Experiment[] = [];

/** What the service said about one flag. */
export interface FlagState {
  /** Whether it is on for this installation. */
  readonly on: boolean;
  /** Which arm was served, where the flag is a multivariate one. */
  readonly arm: string | null;
}

/** What one reading of the flags said, by flag key. */
export type FlagReading = Readonly<Record<string, FlagState>>;

/**
 * The answer the `?v=2` flags endpoint gives.
 *
 * Only the two fields this product reads are declared. `reason`, `metadata`,
 * `requestId` and `errorsWhileComputingFlags` are all present on the wire and
 * none is read: a flag that could not be computed is absent from the map, and a
 * flag that is absent from the map is off, which is the same answer the error
 * field would have led to.
 */
const flagsAnswerSchema = z.object({
  flags: z.record(z.string(), z.object({ enabled: z.boolean(), variant: z.string().optional() })),
});

/**
 * What the request to the flags endpoint carries.
 *
 * Nothing but the public project key, the name this installation is measured
 * under, and the instruction not to look the request's address up on a map.
 * `person_properties` and `groups` are the two fields a caller would put
 * something about a person in, and neither is sent.
 */
export interface FlagsRequest {
  /** The public project key. */
  readonly token: string;
  /** The installation, which names nobody. */
  readonly distinct_id: string;
  /** Never enrich this request with a place worked out from where it came from. */
  readonly geoip_disable: true;
}

/**
 * What to ask the flags endpoint.
 *
 * @param key - The public project key.
 * @param installation - The name this installation is measured under.
 * @returns The request body.
 */
export function flagsRequest(key: string, installation: string): FlagsRequest {
  return { token: key, distinct_id: installation, geoip_disable: true };
}

/**
 * What a flags answer said, or null where it did not parse.
 *
 * @param raw - The decoded response body.
 * @returns The reading, or null.
 */
export function flagReadingFrom(raw: unknown): FlagReading | null {
  const parsed = flagsAnswerSchema.safeParse(raw);
  if (!parsed.success) return null;
  const reading: Record<string, FlagState> = {};
  for (const [key, state] of Object.entries(parsed.data.flags)) {
    reading[key] = { on: state.enabled, arm: state.variant ?? null };
  }
  return reading;
}

/**
 * Whether a flag is on.
 *
 * @param reading - The last reading, or null where none has landed.
 * @param flag - The flag.
 * @returns True only where a reading landed and said so.
 */
export function flagIsOn(reading: FlagReading | null, flag: FeatureFlag): boolean {
  return reading?.[flag]?.on === true;
}

/**
 * Which arm of each declared experiment this installation was served.
 *
 * An experiment the reading does not hold, one it holds as off, and one it holds
 * with an arm the experiment does not declare all answer the same way, which is
 * no arm. The last of those is the one worth stating: an arm nobody declared
 * would put a string this repository never wrote onto every measurement.
 *
 * @param reading - The last reading, or null where none has landed.
 * @param experiments - Every experiment being run.
 * @returns The arm served for each experiment that served one.
 */
export function armsIn(
  reading: FlagReading | null,
  experiments: readonly Experiment[],
): Readonly<Record<string, string>> {
  const served: Record<string, string> = {};
  for (const experiment of experiments) {
    const arm = reading?.[experiment.key]?.arm ?? null;
    if (arm !== null && experiment.arms.includes(arm)) served[experiment.key] = arm;
  }
  return served;
}
