import { describe, expect, it } from 'vitest';

import { countOf, formatDuration, formatSpans, startTrace } from './trace.js';

describe('a capture stopwatch', () => {
  it('records a stretch in the order it happened, with what it found', async () => {
    const trace = startTrace();

    await trace.measure(
      'reach',
      async () => await Promise.resolve(3),
      (looks) => `${String(looks)} looks`,
    );
    await trace.measure('drawn', async () => await Promise.resolve('done'));

    expect(trace.spans().map((span) => ({ label: span.label, detail: span.detail }))).toStrictEqual(
      [
        { label: 'reach', detail: '3 looks' },
        { label: 'drawn', detail: null },
      ],
    );
  });

  it('records a stretch that threw, because its length is what a reader needs beside the failure', async () => {
    const trace = startTrace();

    await expect(
      trace.measure('press Allotment', async () => {
        await Promise.resolve();
        throw new Error('the page kept moving');
      }),
    ).rejects.toThrow('the page kept moving');

    expect(trace.spans()).toHaveLength(1);
    expect(trace.spans()[0]?.detail).toBe('failed');
  });

  it('hands back whatever the stretch returned', async () => {
    const trace = startTrace();

    expect(
      await trace.measure('reach', async () => await Promise.resolve({ seeds: 1 })),
    ).toStrictEqual({
      seeds: 1,
    });
  });
});

describe('a capture breakdown', () => {
  it('writes a duration in the seconds it is read in', () => {
    expect(formatDuration(2846)).toBe('2.8s');
    expect(formatDuration(0)).toBe('0.0s');
  });

  it('puts every stretch on one line, and leaves out a detail there is none of', () => {
    const spans = [
      { label: 'reach', milliseconds: 6100, detail: '2 looks' },
      { label: 'press Garden', milliseconds: 1600, detail: null },
      { label: 'press Allotment', milliseconds: 2900, detail: '2 looks, 1 stale press' },
    ];

    expect(formatSpans(spans)).toBe(
      'reach 6.1s (2 looks) · press Garden 1.6s · press Allotment 2.9s (2 looks, 1 stale press)',
    );
  });

  it('counts one thing without pluralising it', () => {
    expect(countOf(1, 'look')).toBe('1 look');
    expect(countOf(3, 'stale press', 'stale presses')).toBe('3 stale presses');
  });
});
