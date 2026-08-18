import { execFileSync } from 'node:child_process';

/**
 * Maestro, as everything this harness asks of it.
 *
 * Two commands and nothing else: check a flow's syntax, which needs no phone,
 * and run one, which does. `flow.ts` writes the flows and knows nothing about
 * processes; this file runs them and knows nothing about surfaces.
 */

/**
 * How long a flow may take, in milliseconds.
 *
 * Longer than every timeout inside a flow added together, so that a flow that
 * fails reports its own failure rather than being cut off by this one. The
 * launch alone is allowed three minutes, because a development build fetches
 * its bundle from Metro over Wi-Fi.
 */
const FLOW_TIMEOUT_MS = 600_000;

/**
 * How much of Maestro's own output a failure carries, in characters.
 *
 * Maestro prints a tree of every command with a mark against each, so the tail
 * is where the failure is and the head is a list of things that worked. Enough
 * to hold the failing command and the hierarchy it printed under it.
 */
const OUTPUT_QUOTED = 4_000;

/**
 * One captured stream as text.
 *
 * `execFileSync` hands back a Buffer or a string depending on how it was
 * called, and anything else on that field is not output and is dropped rather
 * than stringified into `[object Object]`.
 *
 * @param stream - Whatever was on the field.
 * @returns The text, or an empty string.
 */
function asText(stream: unknown): string {
  if (Buffer.isBuffer(stream)) return stream.toString('utf8');
  return typeof stream === 'string' ? stream : '';
}

/**
 * Whatever a failed command printed, on either stream.
 *
 * `execFileSync` rejects with an error carrying both, and Maestro puts the
 * complaint that matters on standard output rather than standard error, so
 * reading only one of them loses it.
 *
 * @param failure - Whatever the command threw.
 * @returns What it printed, or an empty string when it printed nothing.
 */
export function commandOutput(failure: unknown): string {
  if (typeof failure !== 'object' || failure === null) return '';
  const said = failure as { stdout?: unknown; stderr?: unknown };
  return [said.stdout, said.stderr].map(asText).join('\n').trim();
}

/**
 * Whether a command failed because the binary is not there.
 *
 * @param failure - Whatever the command threw.
 * @returns True when nothing ran at all.
 */
function missing(failure: unknown): boolean {
  return (failure as { code?: unknown } | null)?.code === 'ENOENT';
}

/** What to do when Maestro is not installed. */
const NO_MAESTRO =
  'Maestro is not on the path. Install it with `curl -fsSL https://get.maestro.mobile.dev | bash`, which puts it in ~/.maestro/bin, and open a new shell.';

/**
 * A Maestro command that failed, carrying everything it printed.
 *
 * The message is the tail, because that is what a person reads. The whole
 * output is kept beside it because a caller has to be able to tell one kind of
 * failure from another, and the only place that is written down is the command
 * Maestro stopped on: it prints each command with its own selector and a mark
 * against it. `notDrawnToday` in `app-device.ts` is the one reader, and it is
 * how a garden with nothing to do is told from a phone that went somewhere
 * else.
 */
export class MaestroFailure extends Error {
  /** Everything Maestro printed, on both streams. */
  readonly output: string;

  /**
   * @param message - What to tell the person who ran this.
   * @param output - Everything Maestro printed.
   */
  constructor(message: string, output: string) {
    super(message);
    this.name = 'MaestroFailure';
    this.output = output;
  }
}

/**
 * Runs one Maestro command and hands back what it printed.
 *
 * @param args - The command and its arguments.
 * @param what - What the command was for, which heads a failure.
 * @returns Its output.
 * @throws {Error} When Maestro is missing.
 * @throws {MaestroFailure} When the command failed.
 */
function run(args: readonly string[], what: string): string {
  try {
    return execFileSync('maestro', [...args], {
      encoding: 'utf8',
      timeout: FLOW_TIMEOUT_MS,
    });
  } catch (failure) {
    if (missing(failure)) throw new Error(NO_MAESTRO);
    const printed = commandOutput(failure);
    throw new MaestroFailure(`${what}\n${printed.slice(-OUTPUT_QUOTED)}`, printed);
  }
}

/**
 * Checks a flow without a phone in the room.
 *
 * The whole of what can be proved about a generated flow offline, and it is
 * more than it sounds: it parses the YAML, refuses a command Maestro does not
 * have and refuses a property a command does not take. That is the half of this
 * route that can be tested today, so the test suite runs it over every flow the
 * generator can produce.
 *
 * @param path - The flow file.
 * @throws {MaestroFailure} When Maestro will not accept it.
 */
export function checkSyntax(path: string): void {
  run(['check-syntax', path], `Maestro refused ${path}.`);
}

/**
 * Drives one phone through one flow.
 *
 * Every check the flow makes is Maestro's to fail: a step that presses nothing,
 * a name that has become ambiguous, or a surface that never drew the words it
 * is recognised by all end the run here, before anything is photographed.
 *
 * @param path - The flow file.
 * @param serial - The phone to drive.
 * @returns What Maestro printed, which is its own tree of commands.
 * @throws {MaestroFailure} When the flow did not reach the surface.
 */
export function runFlow(path: string, serial: string): string {
  return run(
    ['test', '--device', serial, path],
    'The phone never reached the surface, so nothing was photographed. Maestro said:',
  );
}
