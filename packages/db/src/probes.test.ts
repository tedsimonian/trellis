import { describe, expect, it } from 'vitest';

import {
  everyViewLandedInOneList,
  formatProbeReport,
  runProbes,
  type ProbeReport,
} from './probes.js';
import type { ViewSweep } from './reachable-through-a-view.js';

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

/**
 * A finished sweep of one view that landed in `judged`, which is the shape the
 * partition probe has to pass on.
 *
 * Built by hand rather than taken from a real database, because what this probe
 * has to catch is a walk that drops a view out of every bucket, and no schema
 * anybody can write today makes the real walk do that. The eighteen-view fixture
 * in `reachable-through-a-view.test.ts` cannot stand in either: it is exactly
 * the run this probe exists because a fixture cannot speak for.
 */
function sweptOneView(): ViewSweep {
  return {
    views: ['task_view'],
    judged: ['task_view'],
    leaks: [],
    unassessable: [],
    passedOver: [],
    judgedWithSomethingUnmodelled: [],
  };
}

describe('the partition behind the sweep pass sentence', () => {
  it('passes where the three lists account for every view exactly once', () => {
    const result = everyViewLandedInOneList(sweptOneView());

    expect(result.passed).toBe(true);
    expect(result.actual).toBe('allowed');
    expect(result.message).toContain('judged 1 of 1 view in public');
  });

  it('fails and names a view no list holds', () => {
    const result = everyViewLandedInOneList({ ...sweptOneView(), judged: [] });

    expect(result.passed).toBe(false);
    expect(result.actual).toBe('rejected');
    expect(result.message).toBe('unaccounted for: in no list: task_view');
  });

  it('fails and names a view two lists both claim', () => {
    const result = everyViewLandedInOneList({
      ...sweptOneView(),
      passedOver: [{ view: 'task_view', reason: 'it runs with invoker rights' }],
    });

    expect(result.passed).toBe(false);
    expect(result.message).toBe('unaccounted for: in more than one list: task_view');
  });

  it('fails and names a view it counted without ever sweeping it', () => {
    const result = everyViewLandedInOneList({
      ...sweptOneView(),
      judged: ['task_view', 'ghost_view'],
    });

    expect(result.passed).toBe(false);
    expect(result.message).toBe('unaccounted for: counted but never swept: ghost_view');
  });

  it('names every way it failed at once rather than only the first', () => {
    const result = everyViewLandedInOneList({
      ...sweptOneView(),
      views: ['dropped_view', 'task_view'],
      judged: ['task_view', 'task_view', 'ghost_view'],
    });

    expect(result.message).toBe(
      'unaccounted for: in no list: dropped_view; in more than one list: task_view; counted but never swept: ghost_view',
    );
  });

  it('fails where one view fell out and another was invented, so the totals agree', () => {
    // The counts match here, so a partition read as two lengths and a set size
    // calls this run whole while a view in `public` really was never classified.
    // The question is asked as which names fell out for exactly that reason.
    const result = everyViewLandedInOneList({
      ...sweptOneView(),
      views: ['dropped_view', 'task_view'],
      judged: ['task_view', 'ghost_view'],
    });

    expect(result.passed).toBe(false);
    expect(result.message).toBe(
      'unaccounted for: in no list: dropped_view; counted but never swept: ghost_view',
    );
  });

  it('reports the real run beside the two probes that read the same sweep', () => {
    const views = report.probes.filter((result) => result.name.startsWith('views: '));

    expect(views.map((result) => result.name)).toContain(
      'views: every one in public landed in exactly one list',
    );
    // The pass message is one sentence built from one figure per list, so the
    // three probes over one sweep have to be printing the same one.
    expect(new Set(views.map((result) => result.message)).size).toBe(1);
  });
});
