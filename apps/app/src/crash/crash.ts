import { logFailure } from '../log';

export interface Crash {
  readonly message: string;
  readonly stack: string | null;
}

const CRASH_ACT = 'the app could not start';

export function crashFrom(thrown: unknown): Crash {
  if (thrown instanceof Error) {
    const said = thrown.message === '' ? thrown.name : `${thrown.name}: ${thrown.message}`;
    return { message: said, stack: thrown.stack ?? null };
  }
  if (typeof thrown === 'string' && thrown !== '') {
    return { message: thrown, stack: null };
  }
  return { message: `Something that is not an error was thrown: ${textOf(thrown)}`, stack: null };
}

export function logCrash(crash: Crash): void {
  logFailure(CRASH_ACT, crash.stack ?? crash.message);
}

// `String(x)` runs `x.toString()`, which a symbol refuses outright and an object can be written to
// throw from.
function textOf(thrown: unknown): string {
  try {
    return String(thrown);
  } catch {
    return 'a value that cannot be described';
  }
}
