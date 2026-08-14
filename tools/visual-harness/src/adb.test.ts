import { deflateSync } from 'node:zlib';

import { describe, expect, it } from 'vitest';

import {
  displaysIn,
  focusByDisplayIn,
  frameRecord,
  lockedIn,
  NO_PHONE,
  notInFront,
  phoneLocked,
  pngSize,
  statesIn,
  tooManyPhones,
} from './adb.js';
import { DEVICE_HEIGHT, DEVICE_WIDTH } from './device.js';

/**
 * What the phone says about itself, read without one attached.
 *
 * Every fixture here is real output from the captain's Galaxy Z Fold 6, taken
 * over `adb` on 14 August 2026 and trimmed to the lines that are read. Invented
 * output would prove only that the parser matches the invention, and the two
 * things this file is really about, that a fold has two panels and that the
 * logical id of a panel changes when it folds, are exactly what an invented
 * fixture would have got wrong.
 */

/** `dumpsys display`, unfolded: the inner panel is in use and is display 0. */
const UNFOLDED =
  "  mViewports=[DisplayViewport{type=INTERNAL, valid=true, isActive=true, displayId=0, uniqueId='local:4630946165277524611', physicalPort=131, orientation=0, densityDpi=420, xDpi=377.139, yDpi=375.78, logicalFrame=Rect(0, 0 - 1856, 2160), physicalFrame=Rect(0, 0 - 1856, 2160), deviceWidth=1856, deviceHeight=2160}, DisplayViewport{type=INTERNAL, valid=true, isActive=false, displayId=1, uniqueId='local:4630947194243491972', physicalPort=132, orientation=0, densityDpi=420, xDpi=416.732, yDpi=410.546, logicalFrame=Rect(0, 0 - 968, 2376), physicalFrame=Rect(0, 0 - 968, 2376), deviceWidth=968, deviceHeight=2376}]";

/** The same phone folded: the same two panels, with the numbers the other way round. */
const FOLDED =
  "  mViewports=[DisplayViewport{type=INTERNAL, valid=true, isActive=true, displayId=0, uniqueId='local:4630947194243491972', physicalPort=132, orientation=0, densityDpi=420, xDpi=416.732, yDpi=410.546, logicalFrame=Rect(0, 0 - 968, 2376), physicalFrame=Rect(0, 0 - 968, 2376), deviceWidth=968, deviceHeight=2376}, DisplayViewport{type=INTERNAL, valid=true, isActive=false, displayId=1, uniqueId='local:4630946165277524611', physicalPort=131, orientation=0, densityDpi=420, xDpi=377.139, yDpi=375.78, logicalFrame=Rect(0, 0 - 1856, 2160), physicalFrame=Rect(0, 0 - 1856, 2160), deviceWidth=1856, deviceHeight=2160}]";

/** The physical ids of the two panels, which are what `screencap -d` takes. */
const INNER = '4630946165277524611';
const COVER = '4630947194243491972';

/** `cmd device_state print-states` on the same handset. */
const STATES = `Supported states: [
  DeviceState{identifier=0, name='CLOSED', app_accessible=true, cancel_when_requester_not_on_top=false},
  DeviceState{identifier=1, name='TENT', app_accessible=true, cancel_when_requester_not_on_top=false},
  DeviceState{identifier=2, name='HALF_OPENED', app_accessible=true, cancel_when_requester_not_on_top=false},
  DeviceState{identifier=3, name='OPENED', app_accessible=true, cancel_when_requester_not_on_top=false},
]`;

/** `dumpsys window`, trimmed to the lines the focus reading is taken from. */
const WINDOW = `  mFocusedWindow=com.sec.android.app.launcher/com.sec.android.app.launcher.activities.LauncherActivity
  Display: mDisplayId=1 (organized)
    mAppTransition=...
  mCurrentFocus=null
  mFocusedApp=null
  Display: mDisplayId=0 (organized)
    mAppTransition=...
  mCurrentFocus=Window{98240ce u0 com.tedsimonian.trellis/com.tedsimonian.trellis.MainActivity}
  mFocusedApp=ActivityRecord{73078343 u0 com.tedsimonian.trellis/.MainActivity t378}`;

/**
 * A PNG of a stated size, built rather than committed.
 *
 * Only the first chunk is read, but a real deflate stream is written anyway so
 * the fixture is a file an image reader would accept rather than a shape that
 * happens to satisfy the one function under test.
 *
 * @param width - How wide to say it is.
 * @param height - How tall to say it is.
 * @returns The bytes.
 */
function png(width: number, height: number): Buffer {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const header = Buffer.alloc(25);
  header.writeUInt32BE(13, 0);
  header.write('IHDR', 4);
  header.writeUInt32BE(width, 8);
  header.writeUInt32BE(height, 12);
  header.writeUInt8(8, 16);
  header.writeUInt8(6, 17);
  return Buffer.concat([signature, header, deflateSync(Buffer.alloc(0))]);
}

describe('the screens a phone has', () => {
  it('finds both panels of a fold, each with the id screencap takes', () => {
    expect(displaysIn(UNFOLDED)).toStrictEqual([
      {
        logicalId: 0,
        physicalId: INNER,
        active: true,
        densityDpi: 420,
        pixels: { width: 1856, height: 2160 },
      },
      {
        logicalId: 1,
        physicalId: COVER,
        active: false,
        densityDpi: 420,
        pixels: { width: 968, height: 2376 },
      },
    ]);
  });

  it('keeps a panel identified by its physical id, because the logical one swaps on folding', () => {
    const [drivingUnfolded] = displaysIn(UNFOLDED).filter((display) => display.active);
    const [drivingFolded] = displaysIn(FOLDED).filter((display) => display.active);
    // Both are logical display 0. They are not the same screen.
    expect(drivingUnfolded?.logicalId).toBe(0);
    expect(drivingFolded?.logicalId).toBe(0);
    expect(drivingUnfolded?.physicalId).toBe(INNER);
    expect(drivingFolded?.physicalId).toBe(COVER);
  });

  it('says what it asked for when the phone lists none', () => {
    expect(() => displaysIn('nothing like a viewport')).toThrow(/mViewports/u);
  });
});

describe('which package is in front', () => {
  it('is read for each screen separately, because only one of them has focus', () => {
    const focus = focusByDisplayIn(WINDOW);
    expect(focus.get(0)).toBe('com.tedsimonian.trellis');
    expect(focus.get(1)).toBeNull();
  });

  it('reads a window with no package, such as the notification shade, as no package of ours', () => {
    const focus = focusByDisplayIn(
      '  Display: mDisplayId=0 (organized)\n  mCurrentFocus=Window{8acafc8 u0 NotificationShade}',
    );
    expect(focus.get(0)).toBe('NotificationShade');
  });

  it('names what to run when the app is not the thing on screen', () => {
    const said = notInFront('com.tedsimonian.trellis', 'R3CY30KP2RA');
    expect(said).toContain('nothing was photographed');
    expect(said).toContain("somebody's private life");
    expect(said).toContain('mCurrentFocus');
  });
});

describe('the shapes a phone can be folded into', () => {
  it('reads them in the order the phone lists them, which is the order they are tried in', () => {
    expect(statesIn(STATES)).toStrictEqual([
      { identifier: 0, name: 'CLOSED' },
      { identifier: 1, name: 'TENT' },
      { identifier: 2, name: 'HALF_OPENED' },
      { identifier: 3, name: 'OPENED' },
    ]);
  });

  it('finds none on a handset that does not fold', () => {
    expect(statesIn('Unknown command: device_state')).toStrictEqual([]);
  });
});

describe('what a run records about a picture', () => {
  it('measures the picture rather than believing what the phone said its panel was', () => {
    const [inner] = displaysIn(UNFOLDED);
    const record = frameRecord({
      serial: 'R3CY30KP2RA',
      model: 'SM-F956N',
      display: inner ?? {
        logicalId: 0,
        physicalId: '',
        active: true,
        densityDpi: 1,
        pixels: { width: 1, height: 1 },
      },
      png: png(1856, 2160),
      drawnFor: { width: DEVICE_WIDTH, height: DEVICE_HEIGHT },
    });
    expect(record.pixels).toStrictEqual({ width: 1856, height: 2160 });
    // 420dpi over Android's own 160dpi baseline.
    expect(record.pixelsPerDp).toBe(2.625);
    expect(record.dp).toStrictEqual({ width: 707, height: 823 });
    expect(record.drawnFor).toStrictEqual({ width: DEVICE_WIDTH, height: DEVICE_HEIGHT });
  });

  it('says outright when the screen is wider than any phone layout is drawn for', () => {
    const [inner, cover] = displaysIn(UNFOLDED);
    const of = (display: NonNullable<typeof inner>, size: readonly [number, number]) =>
      frameRecord({
        serial: 'R3CY30KP2RA',
        model: 'SM-F956N',
        display,
        png: png(size[0], size[1]),
        drawnFor: { width: DEVICE_WIDTH, height: DEVICE_HEIGHT },
      });
    expect(of(inner!, [1856, 2160]).widerThanAPhone).toBe(true);
    expect(of(cover!, [968, 2376]).widerThanAPhone).toBe(false);
  });

  it('refuses bytes that are not a picture rather than filing them as one', () => {
    expect(() => pngSize(Buffer.from('error: could not capture'))).toThrow(/not a PNG/u);
  });
});

/** `dumpsys trust` on the same handset, locked, trimmed to the line that is read. */
const LOCKED =
  ' User "Owner" (id=0, flags=0x4c13) (current): trustState=UNTRUSTED, trustManaged=0, deviceLocked=1, isActiveUnlockRunning=0, strongAuthRequired=0x0';

/**
 * The same line unlocked.
 *
 * The one figure that moves, changed by hand from the line above rather than
 * captured, because the phone was locked every time this was read and a
 * fabricated whole line would have been guessing at the shape as well as at the
 * value.
 */
const UNLOCKED = LOCKED.replace('deviceLocked=1', 'deviceLocked=0');

describe('whether the phone is behind its lock screen', () => {
  it('reads the current user, which is the one being driven', () => {
    expect(lockedIn(LOCKED)).toBe(true);
    expect(lockedIn(UNLOCKED)).toBe(false);
  });

  it('does not take another user on the handset for the current one', () => {
    const other = ' User "Work" (id=10, flags=0x0): trustState=UNTRUSTED, deviceLocked=1';
    expect(lockedIn([other, UNLOCKED].join('\n'))).toBe(false);
  });

  it('reads nothing at all as unlocked, because a wrong refusal stops a working run', () => {
    expect(lockedIn('')).toBe(false);
  });
});

describe('a phone that is locked', () => {
  it('asks for the whole run rather than for a moment, and says it will not do it itself', () => {
    const said = phoneLocked('R3CY30KP2RA');
    expect(said).toContain('R3CY30KP2RA');
    expect(said).toContain('nothing was photographed');
    expect(said).toContain('leave it unlocked for the whole run');
    expect(said).toContain('never unlocks a phone for you');
  });
});

describe('a run with no phone to drive', () => {
  it('says what to do rather than what went wrong', () => {
    expect(NO_PHONE).toContain('Wake it');
    expect(NO_PHONE).toContain('adb devices');
  });

  it('names the devices it can see when there is more than one', () => {
    const said = tooManyPhones(['emulator-5554', 'R3CY30KP2RA']);
    expect(said).toContain('2 devices');
    expect(said).toContain('emulator-5554, R3CY30KP2RA');
    expect(said).toContain('--serial');
  });
});
