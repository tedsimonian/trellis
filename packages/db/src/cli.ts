import process from 'node:process';

import { formatProbeReport, runProbes } from './probes.js';

/**
 * Runs the immutability probe suite and prints the report.
 *
 * Exits non-zero when any probe disagrees with the design, so this is usable as
 * a gate and not only as a document.
 */
const report = await runProbes();
console.log(formatProbeReport(report));
process.exitCode = report.probes.every((result) => result.passed) ? 0 : 1;
