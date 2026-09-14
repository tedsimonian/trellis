import { z } from 'zod';

export type FeatureFlag = 'analytics.paused';

export interface Experiment {
  readonly key: string;
  readonly arms: readonly string[];
}

export const EXPERIMENTS: readonly Experiment[] = [];

export interface FlagState {
  readonly on: boolean;
  readonly arm: string | null;
}

export type FlagReading = Readonly<Record<string, FlagState>>;

const flagsAnswerSchema = z.object({
  flags: z.record(z.string(), z.object({ enabled: z.boolean(), variant: z.string().optional() })),
});

export interface FlagsRequest {
  readonly token: string;
  readonly distinct_id: string;
  /** PostHog works a place out of the address a request arrived from unless this is set. */
  readonly geoip_disable: true;
}

export function flagsRequest(key: string, installation: string): FlagsRequest {
  return { token: key, distinct_id: installation, geoip_disable: true };
}

export function flagReadingFrom(raw: unknown): FlagReading | null {
  const parsed = flagsAnswerSchema.safeParse(raw);
  if (!parsed.success) return null;
  const reading: Record<string, FlagState> = {};
  for (const [key, state] of Object.entries(parsed.data.flags)) {
    reading[key] = { on: state.enabled, arm: state.variant ?? null };
  }
  return reading;
}

export function flagIsOn(reading: FlagReading | null, flag: FeatureFlag): boolean {
  return reading?.[flag]?.on === true;
}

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
