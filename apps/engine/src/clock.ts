export function now(): string {
  return new Date().toISOString();
}

export interface StepRunner {
  run: (id: string, handler: () => string) => Promise<string>;
}

// Inngest replays earlier steps from memoised results, so a clock read outside a step runs again
// on every step: https://www.inngest.com/docs/learn/inngest-steps
// Inngest serialises a step result as JSON, so this is an ISO string rather than a Date.
export async function readClock(step: StepRunner): Promise<Date> {
  return new Date(await step.run('read-clock', now));
}
