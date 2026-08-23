import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { REPO_ROOT } from '@trellis/config';
import { describe, expect, it } from 'vitest';

import { THEMES } from './device.js';
import { canvasColour, frameColourSource, APP_FRAME_SELECTOR } from './palette.js';

/**
 * That the palette proof can tell the two palettes apart.
 *
 * It is what stands between one visit and two pictures of one palette filed
 * under two names, so the claim worth holding is that the colours it compares
 * are different colours and are written the way a browser writes them.
 */

describe('the canvas each palette is drawn on', () => {
  it('is a colour written the way getComputedStyle writes one', () => {
    for (const theme of THEMES) {
      expect(canvasColour(theme)).toMatch(/^rgb\(\d{1,3}, \d{1,3}, \d{1,3}\)$/u);
    }
  });

  it('is a different colour in every palette', () => {
    const colours = new Set(THEMES.map(canvasColour));

    // A proof that compared one colour against itself would pass on a switch
    // that never happened, which is the one thing it exists to catch.
    expect(colours.size).toBe(THEMES.length);
  });

  it('is the light paper and the dark ground the design system states', () => {
    // Written out rather than derived, so that a palette moving under this
    // harness is a failing test rather than a silent change of what is proved.
    expect(canvasColour('light')).toBe('rgb(247, 240, 229)');
    expect(canvasColour('dark')).toBe('rgb(24, 21, 17)');
  });
});

/** Where the app names the view every surface is drawn inside. */
const APP_FILE = join(REPO_ROOT, 'apps/app/src/app.tsx');

/** How that name is found in it. */
const APP_FRAME_ID = /APP_FRAME_ID\s*=\s*'([\w-]+)'/u;

describe('the frame the proof reads', () => {
  it('is the one the app names, read out of the app itself', () => {
    const named = APP_FRAME_ID.exec(readFileSync(APP_FILE, 'utf8'))?.[1] ?? '';

    // Asserted to exist before it is compared, because a file that stopped
    // stating the name would otherwise make this claim vacuously true.
    expect(named).not.toBe('');

    // react-native-web writes `testID` out as `data-testid`, which is the one
    // handle a React Native view has on the web. Renaming the app's frame
    // without moving this would leave every palette switch unprovable, and the
    // two live in two programs that never import from each other.
    expect(APP_FRAME_SELECTOR).toBe(`[data-testid="${named}"]`);
  });
});

describe('what the page is asked', () => {
  it('reads the app frame the app itself names', () => {
    expect(frameColourSource()).toContain(JSON.stringify(APP_FRAME_SELECTOR));
  });

  it('says so rather than answering nothing where the app has drawn no frame', () => {
    // A page with no app on it has to come back with something a failure can
    // quote, because that reading is what the switch's own deadline reports.
    expect(frameColourSource()).toContain('the app has drawn no frame');
  });
});
