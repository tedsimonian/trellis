import process from 'node:process';

/**
 * The last four lines of every command in this repository.
 *
 * A failure a command cannot continue past is a message, not a stack trace.
 * Each of these commands already raises an error that says which table refused
 * what or which argument was missing, and a person running one by hand is
 * better served by that one line than by the frames underneath it.
 *
 * One implementation rather than one per command, because three copies of a
 * four-line epilogue is three chances for one of them to swallow the message,
 * exit zero on a failure, or print a stack nobody wanted.
 */

/** The exit code a shell reads as failure. */
const FAILURE = 1;

/**
 * Runs a command and turns whatever it raises into one line and an exit code.
 *
 * @param run - The command, which returns the exit code it wants.
 */
export async function runCommandLine(run: (argv: readonly string[]) => Promise<number>) {
  try {
    process.exitCode = await run(process.argv);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = FAILURE;
  }
}
