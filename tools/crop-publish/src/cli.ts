import process from 'node:process';

import { run } from './run.js';

/** The exit code a shell reads as failure. */
const FAILURE = 1;

/**
 * A failure this command cannot continue past is a message, not a stack trace.
 *
 * Every error it raises already says which table refused what, and a person
 * running a publish by hand is better served by that one line than by the
 * frames underneath it.
 */
try {
  process.exitCode = await run(process.argv);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = FAILURE;
}
