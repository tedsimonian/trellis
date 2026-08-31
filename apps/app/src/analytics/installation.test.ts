import { describe, expect, it } from 'vitest';

import { installationIdFrom, mintInstallationId } from './installation';

/**
 * The name this product measures itself under.
 *
 * Two claims are worth a test. It is drawn rather than derived, so nothing about
 * a gardener can be recovered from it; and it reads back, so one installation is
 * counted once rather than minted again on every launch.
 */

/** A draw that answers a fixed number, so a mint can be compared with another. */
function drawing(value: number): () => number {
  return () => value;
}

/** A draw that walks a sequence, so one mint can be told from the next. */
function drawingInTurn(values: readonly number[]): () => number {
  let at = 0;
  return () => {
    const value = values[at % values.length] ?? 0;
    at += 1;
    return value;
  };
}

/** The instant a handset first opened the app. */
const AT = new Date('2027-04-15T09:30:00.000Z');

describe('minting a name', () => {
  it('reads back', () => {
    const minted = mintInstallationId(Math.random, AT);
    expect(installationIdFrom(minted)).toBe(minted);
  });

  it('differs when the draw differs', () => {
    const one = mintInstallationId(drawingInTurn([0.1, 0.2, 0.3]), AT);
    const other = mintInstallationId(drawingInTurn([0.4, 0.5, 0.6]), AT);
    expect(one).not.toBe(other);
    expect(installationIdFrom(other)).toBe(other);
  });

  it('differs when the instant differs', () => {
    const one = mintInstallationId(drawing(0.5), AT);
    const other = mintInstallationId(drawing(0.5), new Date(AT.getTime() + 1));
    expect(one).not.toBe(other);
  });

  it('reads back from a draw at either end of its range', () => {
    for (const value of [0, 0.999_999_999, 1]) {
      const minted = mintInstallationId(drawing(value), AT);
      expect(installationIdFrom(minted)).toBe(minted);
    }
  });

  it('reads back from a phone whose clock is before the epoch', () => {
    const minted = mintInstallationId(drawing(0.5), new Date('1969-07-20T20:17:00.000Z'));
    expect(installationIdFrom(minted)).toBe(minted);
  });

  it('reads back from a phone whose clock cannot be read at all', () => {
    const minted = mintInstallationId(drawing(0.5), new Date(Number.NaN));
    expect(installationIdFrom(minted)).toBe(minted);
  });
});

describe('reading a stored name', () => {
  it('refuses anything that is not one', () => {
    for (const stored of [
      null,
      undefined,
      '',
      42,
      'LM0ABC-QRSTUVWXYZ0123456789ABCD',
      '3f2504e0-4f89-11d3-9a0c-0305e82c3301',
      'lm0abc-short',
      { id: 'lm0abc-qrstuvwxyz0123456789abcd' },
    ]) {
      expect(installationIdFrom(stored)).toBeNull();
    }
  });
});
