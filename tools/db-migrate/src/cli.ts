import { runCommandLine } from '@trellis/command-line';

import { run } from './run.js';

/**
 * The hosted migration catch-up command.
 *
 * Everything it does is in `run.js`; this is the entry point and the epilogue,
 * and the epilogue is shared with every other command in this repository.
 */
await runCommandLine(run);
