import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  MISSING_ANSWERS,
  SCREEN_HAD_NOTHING_TO_DRAW,
  hueForMissing,
  noteMissingAnswer,
  statementForMissing,
} from './missing-answer';

/**
 * The table behind every screen that can be opened with nothing to draw.
 *
 * What a route picks and how it reads on the screen is
 * `screens/missing-answer-routes.test.tsx`, which mounts the real routes. This
 * is the half underneath: that each absence is stated as its own fact rather
 * than as one sentence covering three, and that a line goes out where a person
 * can read it. One shared wording would be the same defect in a politer form,
 * because "something is missing" tells a gardener nothing they can act on.
 */

afterEach(() => {
  vi.restoreAllMocks();
});

describe('what the gardener is told', () => {
  it('states every absence as its own fact', () => {
    const said = MISSING_ANSWERS.flatMap((missing) => {
      const { heading, sentence } = statementForMissing(missing);
      return [heading, sentence];
    });

    expect(new Set(said).size).toBe(said.length);
  });

  it('never says a word the design system bans from a failure', () => {
    // `voice-rules.html` names all three. A card the gardener reads is written
    // in the agent's own voice, and a platform's word for a fault is not it.
    const banned = /\b(?:error|invalid|failed)\b/iu;

    for (const missing of MISSING_ANSWERS) {
      const { heading, sentence } = statementForMissing(missing);
      expect(heading).not.toMatch(banned);
      expect(sentence).not.toMatch(banned);
    }
  });
});

describe('which hue the card is ruled in', () => {
  it('rules the day moving on in the slate rather than in the rust of a failure', () => {
    // `timeline-task-detail.html` settles it: nothing went wrong, time passed,
    // and the record is intact, so the card takes the unconfirmed status's hue.
    expect(hueForMissing('job')).toBe('rest');
  });

  it('leaves every absence the garden meets ruled as a failure', () => {
    for (const missing of MISSING_ANSWERS.filter((answer) => answer !== 'job')) {
      expect(hueForMissing(missing)).toBe('late');
    }
  });
});

describe('what the maintainer is told', () => {
  it('writes one tagged line naming which answer was absent', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    for (const missing of MISSING_ANSWERS) noteMissingAnswer(missing);

    const lines = warn.mock.calls.map(([line]) => String(line));
    expect(lines).toHaveLength(MISSING_ANSWERS.length);
    expect(new Set(lines).size).toBe(lines.length);
    for (const line of lines) {
      expect(line.startsWith(`trellis: ${SCREEN_HAD_NOTHING_TO_DRAW}: `)).toBe(true);
    }
  });

  it('carries no identifier and nothing the gardener typed', () => {
    // A log line is for a maintainer and a name a gardener gave a bed is
    // theirs. The absence is the same defect whichever space met it, so the
    // reason names the shape of the gap and never an instance of it.
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    for (const missing of MISSING_ANSWERS) noteMissingAnswer(missing);

    for (const [line] of warn.mock.calls) {
      expect(String(line)).not.toMatch(/[0-9]/u);
    }
  });
});
