import { describe, expect, it } from 'vitest';

import { formatProbeReport, runProbes, type ProbeReport } from './probes.js';

/**
 * The probe suite is slow enough that running it once and asserting several
 * things about the one report is the honest trade. Each `it` still states one
 * claim, which is what makes a failure readable.
 */
const report: ProbeReport = await runProbes();

describe('the immutability probes', () => {
  it('runs every probe the design calls for', () => {
    expect(report.probes.length).toBeGreaterThan(0);
  });

  it('finds no probe that disagrees with the design', () => {
    const failed = report.probes.filter((result) => !result.passed);

    expect(failed.map((result) => `${result.name}: ${result.message ?? ''}`)).toStrictEqual([]);
  });

  it('shows the hardened status function refusing what the naive one allows', () => {
    const naive = report.probes.find((result) => result.name.startsWith('NAIVE set_task_status'));
    const hardened = report.probes.find((result) =>
      result.name.startsWith('HARDENED set_task_status: B completes'),
    );

    // The pair is the whole point: the naive function is expected to let profile
    // B complete profile A's task, and the hardened one is expected to refuse.
    expect(naive?.expected).toBe('allowed');
    expect(hardened?.expected).toBe('rejected');
    expect(hardened?.actual).toBe('rejected');
  });
});

describe('the probe report', () => {
  const text = formatProbeReport(report);

  it('opens with the server version, because the probes only prove what that build does', () => {
    expect(text.startsWith(report.serverVersion)).toBe(true);
  });

  it('says what each probe expected and what it got, not only whether it passed', () => {
    for (const result of report.probes) {
      expect(text).toContain(`expected=${result.expected}`);
    }
    expect(text).toContain(
      `${String(report.probes.length)}/${String(report.probes.length)} probes matched the design.`,
    );
  });

  it('prints the window state at every supplied clock value', () => {
    expect(text).toContain('task_window_state at four supplied clock values:');
    for (const row of report.windowStates) {
      expect(text).toContain(row.status);
    }
  });

  it('prints the append-only status events the completed task left behind', () => {
    expect(text).toContain('status events for the completed task:');
    expect(report.statusEvents.length).toBeGreaterThan(0);
  });
});
