import { describe, expect, it } from 'vitest';

import type { DeviceState, PhoneDisplay } from './adb.js';
import { missedScreens, screensOf, widthDpOf } from './screens.js';

/**
 * Which screens a run photographs, decided without a phone.
 *
 * The rule is worth testing on its own because it is the one part of the device
 * route that has to be right about a handset nobody has in front of them: a
 * fold reports two panels, calls whichever it is driving display 0, and swaps
 * that number when it folds. A rule that identified a screen by the number
 * would photograph the same panel twice and file the second picture under the
 * other screen's name.
 */

/** The captain's two panels, as `dumpsys display` reports them. */
const INNER: PhoneDisplay = {
  logicalId: 0,
  physicalId: '4630946165277524611',
  active: true,
  densityDpi: 420,
  pixels: { width: 1856, height: 2160 },
};

const COVER: PhoneDisplay = {
  logicalId: 1,
  physicalId: '4630947194243491972',
  active: false,
  densityDpi: 420,
  pixels: { width: 968, height: 2376 },
};

/** Its folded states, in the order it lists them. */
const CLOSED: DeviceState = { identifier: 0, name: 'CLOSED' };
const TENT: DeviceState = { identifier: 1, name: 'TENT' };
const HALF_OPENED: DeviceState = { identifier: 2, name: 'HALF_OPENED' };
const OPENED: DeviceState = { identifier: 3, name: 'OPENED' };
const CONCURRENT: DeviceState = { identifier: 4, name: 'CONCURRENT_INNER_DEFAULT' };

/**
 * A stand-in for the phone: which panel each folded state puts it on.
 *
 * @param byState - What each state reaches.
 * @returns The reader, and the states it was asked about, in order.
 */
function phoneWhere(byState: Readonly<Record<string, PhoneDisplay>>): {
  inUseAfter: (state: DeviceState) => Promise<PhoneDisplay>;
  asked: string[];
} {
  const asked: string[] = [];
  return {
    asked,
    inUseAfter: async (state) => {
      asked.push(state.name);
      return Promise.resolve(byState[state.name] ?? INNER);
    },
  };
}

describe('how wide a screen is', () => {
  it('is the panel over its own density, in the unit the design system states', () => {
    expect(widthDpOf(INNER)).toBe(707);
    expect(widthDpOf(COVER)).toBe(369);
  });
});

describe('the screens a run photographs', () => {
  it('reaches both panels of a fold, each by the first state that gets there', async () => {
    const phone = phoneWhere({ CLOSED: COVER, TENT: INNER, HALF_OPENED: INNER, OPENED: INNER });
    const found = await screensOf(
      [INNER, COVER],
      [CLOSED, TENT, HALF_OPENED, OPENED],
      phone.inUseAfter,
    );

    expect(found.reached.map((screen) => screen.side)).toStrictEqual([
      'device-369dp',
      'device-707dp',
    ]);
    expect(found.reached.map((screen) => screen.state?.name)).toStrictEqual(['CLOSED', 'TENT']);
    expect(found.missed).toStrictEqual([]);
  });

  it('stops as soon as every panel is claimed, so a self-cancelling state is never entered', async () => {
    const phone = phoneWhere({ CLOSED: COVER, TENT: INNER });
    await screensOf(
      [INNER, COVER],
      [CLOSED, TENT, HALF_OPENED, OPENED, CONCURRENT],
      phone.inUseAfter,
    );
    expect(phone.asked).toStrictEqual(['CLOSED', 'TENT']);
  });

  it('never folds a handset that has one screen', async () => {
    const phone = phoneWhere({});
    const found = await screensOf([INNER], [CLOSED, OPENED], phone.inUseAfter);
    expect(phone.asked).toStrictEqual([]);
    expect(found.reached).toStrictEqual([
      { display: INNER, state: null, side: 'device-707dp', widthDp: 707 },
    ]);
  });

  it('leaves out a panel no state reached rather than photographing the other one twice', async () => {
    const phone = phoneWhere({ CLOSED: INNER, OPENED: INNER });
    const found = await screensOf([INNER, COVER], [CLOSED, OPENED], phone.inUseAfter);
    expect(found.reached.map((screen) => screen.side)).toStrictEqual(['device-707dp']);
    expect(found.missed).toStrictEqual([COVER]);
  });
});

describe('a screen that could not be reached', () => {
  it('is named, with what to run and what to do instead', () => {
    const said = missedScreens([COVER]);
    expect(said).toContain('369dp');
    expect(said).toContain('4630947194243491972');
    expect(said).toContain('cmd device_state print-states');
    expect(said).toContain('fold it by hand');
  });

  it('says nothing where every screen was reached', () => {
    expect(missedScreens([])).toBeNull();
  });
});
