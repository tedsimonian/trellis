export function now(): string {
  return new Date().toISOString();
}

export interface StepRunner {
  run: (id: string, handler: () => string) => Promise<string>;
}

/**
 * Reads the wall clock inside an Inngest step. Inngest replays the handler once per step and
 * serves earlier steps from memo, so a read outside a step gives a new instant at every step. The
 * step returns an ISO string because Inngest stores a step's result as JSON.
 */
export async function readClock(step: StepRunner): Promise<Date> {
  return new Date(await step.run('read-clock', now));
}
