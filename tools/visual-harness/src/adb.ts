import { execFileSync, spawn } from 'node:child_process';

/**
 * The phone, as everything this harness asks of it.
 *
 * `adb` is the only channel to a real handset that needs nothing installed on
 * the phone beyond developer mode, and it is what the device route has always
 * photographed through. This module is the edge: it starts the server, finds
 * the phone, works out which screen the app is on and takes the picture. The
 * decisions live in `flow.ts`, which has no process in it, and the parsing here
 * is kept in exported pure functions for the same reason.
 *
 * **A phone can have more than one screen, and the captain's has two.** A
 * Galaxy Z Fold 6 reports two internal displays, and `screencap` warns and then
 * picks one for you when it is not told which. So nothing here photographs "the
 * screen": every capture names the display it is of, and the display is the one
 * the app is actually focused on rather than whichever the phone listed first.
 */

/**
 * How long any one `adb` call may take, in milliseconds.
 *
 * A phone over Wi-Fi is slow but not unbounded, and a phone that has gone to
 * sleep answers nothing at all.
 */
const ADB_TIMEOUT_MS = 60_000;

/**
 * How large a screen capture may be, in bytes.
 *
 * A lossless capture of a high density phone screen is a few megabytes, and the
 * inner screen of a fold is 1856 by 2160. Bounded because this reads a stream
 * the harness did not produce.
 */
const MAX_CAPTURE_BYTES = 32_000_000;

/**
 * How much of a `dumpsys` answer is read, in bytes.
 *
 * `dumpsys display` and `dumpsys window` both run to hundreds of kilobytes and
 * neither is written by this harness. Everything read out of them is near the
 * top, so this is generous rather than tight.
 */
const MAX_DUMPSYS_BYTES = 4_000_000;

/**
 * The density at which one density-independent pixel is one physical pixel.
 *
 * Android's own baseline, `DisplayMetrics.DENSITY_DEFAULT`. Every screen
 * reports its size in physical pixels and its density in dots per inch, and
 * this is the number that turns the pair into the unit the design system states
 * every figure in.
 */
const ANDROID_BASELINE_DPI = 160;

/**
 * The width below which Android calls a window compact, in dp.
 *
 * Android's own window size class boundary, and the class every phone layout in
 * this app is drawn for. A screen wider than this is a tablet as far as a
 * layout is concerned, whatever the hardware folds into, which is why a run
 * says so out loud rather than filing the picture quietly.
 */
export const ANDROID_COMPACT_WIDTH_MAX_DP = 600;

/**
 * What to do when `adb devices` lists nothing.
 *
 * A sentence that says what to do rather than what went wrong, because the
 * cause is almost always the phone rather than the harness.
 */
export const NO_PHONE =
  'No phone is attached. Wake it, check it is on this network, and run `adb devices` to confirm it has authorised this machine.';

/**
 * What to do when `adb devices` lists several.
 *
 * @param serials - Every device it listed.
 * @returns The sentence to fail with.
 */
export function tooManyPhones(serials: readonly string[]): string {
  return `adb can see ${String(serials.length)} devices: ${serials.join(', ')}. A run photographs one phone, so detach the others or name the one you want with --serial.`;
}

/**
 * Starts the adb server, detached, if it is not already running.
 *
 * On this machine adb only stays up when its server is started detached from
 * the shell that asked for it: started in the foreground it exits with the
 * command, and started with `adb start-server` it is killed with the session.
 * `-a server nodaemon` in its own session is the form that survives.
 */
function ensureAdbServer(): void {
  const child = spawn('adb', ['-a', 'server', 'nodaemon'], {
    detached: true,
    stdio: 'ignore',
  });
  child.unref();
}

/**
 * Runs one `adb` command against one phone and hands back what it printed.
 *
 * @param serial - The phone to run it against.
 * @param args - The command and its arguments.
 * @returns Its output, with the trailing newline taken off.
 */
function adbText(serial: string, args: readonly string[]): string {
  return execFileSync('adb', ['-s', serial, ...args], {
    encoding: 'utf8',
    timeout: ADB_TIMEOUT_MS,
    maxBuffer: MAX_DUMPSYS_BYTES,
  }).trim();
}

/**
 * Every device adb can currently see.
 *
 * @returns The device serials, which is empty when the phone is asleep, off the
 *   network, or has not authorised this machine.
 */
export function attachedDevices(): readonly string[] {
  ensureAdbServer();
  const output = execFileSync('adb', ['devices'], {
    encoding: 'utf8',
    timeout: ADB_TIMEOUT_MS,
  });
  return output
    .split('\n')
    .slice(1)
    .map((line) => line.trim())
    .filter((line) => line.endsWith('\tdevice'))
    .map((line) => line.split('\t')[0] ?? '');
}

/**
 * The named phone, out of the ones adb can see.
 *
 * @param serials - Every device adb listed.
 * @param wanted - The serial the command line named.
 * @returns That serial.
 * @throws {Error} When adb cannot see it.
 */
function oneOf(serials: readonly string[], wanted: string): string {
  if (serials.includes(wanted)) return wanted;
  const seen = serials.length === 0 ? 'nothing at all' : serials.join(', ');
  throw new Error(`adb cannot see ${wanted}. It can see ${seen}.`);
}

/**
 * The one phone a run drives.
 *
 * One rather than any, because a run that drove whichever device adb happened
 * to list first would name its picture after a surface it reached on somebody
 * else's handset.
 *
 * @param wanted - The serial the command line named, if it named one.
 * @returns The serial to drive.
 * @throws {Error} When there is no phone, several phones, or the named one is
 *   not among them.
 */
export function theOnePhone(wanted: string | undefined): string {
  const serials = attachedDevices();
  if (wanted !== undefined) return oneOf(serials, wanted);
  const [only] = serials;
  if (only === undefined) throw new Error(NO_PHONE);
  if (serials.length > 1) throw new Error(tooManyPhones(serials));
  return only;
}

/** A rectangle, in whichever unit the thing holding it is measured in. */
export interface Size {
  readonly width: number;
  readonly height: number;
}

/** One of the phone's screens. */
export interface PhoneDisplay {
  /** What the window manager calls it, which is what `dumpsys window` groups by. */
  readonly logicalId: number;
  /**
   * What the compositor calls it, which is the only id `screencap` takes.
   *
   * `screencap -d` is documented against `dumpsys SurfaceFlinger --display-id`
   * and rejects a logical id, so the two ids are both carried rather than one
   * being derived from the other.
   */
  readonly physicalId: string;
  /** Whether the phone is currently driving this screen. A fold changes it. */
  readonly active: boolean;
  /** Its density, in dots per inch. */
  readonly densityDpi: number;
  /** The panel, in physical pixels. */
  readonly pixels: Size;
}

/**
 * One of the shapes the phone itself can be folded into.
 *
 * A handset with one screen has none of these. A fold has several, and which
 * one it is in decides which panel it is driving, which is the only way a
 * harness can photograph both screens: a phone cannot be folded over `adb`, but
 * it can be told to behave as though it had been.
 */
export interface DeviceState {
  /** What `cmd device_state state` takes. */
  readonly identifier: number;
  /** What the phone calls it, such as `CLOSED` or `OPENED`. */
  readonly name: string;
}

/**
 * Every folded state the phone supports, out of what `cmd device_state
 * print-states` printed.
 *
 * @param printStates - What the command printed.
 * @returns The states, in the order the phone listed them. Empty on a handset
 *   that does not fold, and on an Android too old to have the command.
 */
export function statesIn(printStates: string): readonly DeviceState[] {
  return [...printStates.matchAll(/DeviceState\{identifier=(\d+), name='([^']+)'/gu)].map(
    ([, identifier, name]) => ({ identifier: Number(identifier), name: name ?? '' }),
  );
}

/**
 * Every folded state this phone supports.
 *
 * @param serial - The phone.
 * @returns The states, or none where the phone does not fold.
 */
export function deviceStates(serial: string): readonly DeviceState[] {
  return statesIn(adbText(serial, ['shell', 'cmd', 'device_state', 'print-states']));
}

/**
 * Folds the phone, as far as its window manager is concerned.
 *
 * **Always paired with `releaseDeviceState`.** An override outlives the process
 * that set it, so a run that failed part way through would leave the captain's
 * phone believing it was shut.
 *
 * @param serial - The phone.
 * @param state - The state to hold it in.
 */
export function forceDeviceState(serial: string, state: DeviceState): void {
  adbText(serial, ['shell', 'cmd', 'device_state', 'state', String(state.identifier)]);
}

/**
 * Hands the folded state back to the phone's own hinge.
 *
 * @param serial - The phone.
 */
export function releaseDeviceState(serial: string): void {
  adbText(serial, ['shell', 'cmd', 'device_state', 'state', 'reset']);
}

/** Pulls one field out of a `DisplayViewport{...}` record. */
function field(record: string, name: string): string | null {
  return new RegExp(`${name}=([^,}]+)`, 'u').exec(record)?.[1]?.trim() ?? null;
}

/**
 * One screen out of one `DisplayViewport` record.
 *
 * @param record - The text between one `DisplayViewport{` and its close.
 * @returns The screen, or null when the record is missing something.
 */
function displayFrom(record: string): PhoneDisplay | null {
  const numbers = ['displayId', 'densityDpi', 'deviceWidth', 'deviceHeight'].map((name) =>
    Number(field(record, name)),
  );
  const [logicalId, densityDpi, width, height] = numbers;
  const unique = /uniqueId='local:(\d+)'/u.exec(record)?.[1];
  if (unique === undefined || numbers.some((value) => !Number.isFinite(value))) return null;
  return {
    logicalId: logicalId ?? 0,
    physicalId: unique,
    active: field(record, 'isActive') === 'true',
    densityDpi: densityDpi ?? 0,
    pixels: { width: width ?? 0, height: height ?? 0 },
  };
}

/**
 * Every screen the phone has, out of what `dumpsys display` printed.
 *
 * `mViewports` is the one line that carries the logical id, the physical id,
 * the density and the panel size together, which is why it is read rather than
 * the `DisplayDeviceInfo` blocks further down: those hold the same figures
 * spread over several kilobytes of refresh rates.
 *
 * @param dumpsysDisplay - What `dumpsys display` printed.
 * @returns The screens, in the order the phone listed them.
 * @throws {Error} When the line is not there to read.
 */
export function displaysIn(dumpsysDisplay: string): readonly PhoneDisplay[] {
  const viewports = /mViewports=\[(.*)\]/u.exec(dumpsysDisplay)?.[1];
  const found = (viewports ?? '')
    .split('DisplayViewport{')
    .slice(1)
    .map(displayFrom)
    .filter((display): display is PhoneDisplay => display !== null);
  if (found.length === 0) {
    throw new Error(
      'The phone listed no screens. `adb shell dumpsys display` should print an `mViewports=[...]` line, and this one did not.',
    );
  }
  return found;
}

/** The package a focused window belongs to, out of one `mCurrentFocus=` value. */
function packageIn(focus: string): string | null {
  const window = /Window\{\S+ \S+ ([^}]+)\}/u.exec(focus)?.[1];
  return window === undefined ? null : (window.split('/')[0] ?? null);
}

/**
 * Which package is focused on each screen, out of what `dumpsys window` printed.
 *
 * The window manager prints one section per screen, headed `Display:
 * mDisplayId=`, and each section states its own `mCurrentFocus`. A screen the
 * phone is not driving reads `null`, and so does a screen whose focus has gone.
 *
 * @param dumpsysWindow - What `dumpsys window` printed.
 * @returns The focused package against each screen's logical id.
 */
export function focusByDisplayIn(dumpsysWindow: string): ReadonlyMap<number, string | null> {
  const focus = new Map<number, string | null>();
  let current: number | null = null;
  for (const line of dumpsysWindow.split('\n')) {
    const display = /^\s*Display: mDisplayId=(\d+)/u.exec(line)?.[1];
    if (display !== undefined) current = Number(display);
    const focused = /^\s*mCurrentFocus=(.*)$/u.exec(line)?.[1];
    if (focused !== undefined && current !== null) focus.set(current, packageIn(focused));
  }
  return focus;
}

/**
 * Every screen the phone has.
 *
 * @param serial - The phone.
 * @returns Its screens.
 */
export function displays(serial: string): readonly PhoneDisplay[] {
  return displaysIn(adbText(serial, ['shell', 'dumpsys', 'display']));
}

/**
 * Wakes the screen, which is the least a run can do and still see anything.
 *
 * A phone left alone dozes, and a dozing handset reports every panel inactive
 * and photographs black, so a run that did not do this would fail on a phone
 * that was working perfectly. It is a wake and nothing more: the lock screen is
 * what a locked phone shows afterwards, `lockedIn` below is what reads that,
 * and no part of this harness enters a credential or dismisses a secure
 * keyguard.
 *
 * @param serial - The phone.
 */
export function wakeScreen(serial: string): void {
  adbText(serial, ['shell', 'input', 'keyevent', 'KEYCODE_WAKEUP']);
}

/**
 * Whether the phone is behind its own lock screen.
 *
 * `dumpsys trust` states it per user, and the current user is the one this run
 * is driving. `deviceLocked=1` is the whole reading.
 *
 * @param dumpsysTrust - What `adb shell dumpsys trust` printed.
 * @returns Whether it is locked.
 */
export function lockedIn(dumpsysTrust: string): boolean {
  const current = dumpsysTrust
    .split('\n')
    .find((line) => line.includes('(current)') && line.includes('deviceLocked='));
  return current?.includes('deviceLocked=1') ?? false;
}

/**
 * Whether the phone is locked right now.
 *
 * @param serial - The phone.
 * @returns Whether it is locked.
 */
export function deviceLocked(serial: string): boolean {
  return lockedIn(adbText(serial, ['shell', 'dumpsys', 'trust']));
}

/**
 * What to say when the phone is locked, which is the one thing a run cannot fix.
 *
 * Unlocking somebody else's phone is not a step a harness gets to take, and a
 * secure keyguard is exactly the boundary that stops a machine reading a life.
 * So this asks rather than works around it, and it asks for the whole run
 * rather than for a moment, because the screen dozes again on its own timeout.
 *
 * @param serial - The phone, so the sentence names the handset it means.
 * @returns The sentence.
 */
export function phoneLocked(serial: string): string {
  return `${serial} is locked, so nothing was photographed. Unlock it by hand and leave it unlocked for the whole run, which means turning the screen timeout up or keeping the phone awake while it works. This never unlocks a phone for you: a lock screen is the line between a machine and somebody's life, and it stays where the captain put it.`;
}

/**
 * The screen the phone is driving right now.
 *
 * **A logical display id is not a screen.** On a fold the window manager always
 * calls the panel in use display 0 and the other one display 1, and which
 * physical panel that is swaps when the phone folds. Measured on the captain's
 * handset, 14 August 2026. So a screen is identified here by its physical id
 * and never by the number the window manager happens to be calling it.
 *
 * @param serial - The phone.
 * @returns The panel it is driving.
 * @throws {Error} When the phone says it is driving none.
 */
export function panelInUse(serial: string): PhoneDisplay {
  const active = displays(serial).find((display) => display.active);
  if (active === undefined) {
    throw new Error('The phone says it is driving none of its screens. Wake it and try again.');
  }
  return active;
}

/**
 * The screen a package is currently in front on, and nothing when it is not.
 *
 * **This is the gate that stops the harness photographing somebody's private
 * life.** A blind full-screen capture takes a picture of whatever is open, and
 * when the phone was first measured for this route that was WhatsApp. So no
 * capture happens unless the app is the focused window, and the same reading
 * decides which of the two screens to photograph: the one the app is on.
 *
 * @param serial - The phone.
 * @param packageName - The application identifier to look for.
 * @returns The screen it is in front on, or null.
 */
export function screenInFront(serial: string, packageName: string): PhoneDisplay | null {
  const focus = focusByDisplayIn(adbText(serial, ['shell', 'dumpsys', 'window']));
  const onTop = displays(serial).find((display) => focus.get(display.logicalId) === packageName);
  return onTop ?? null;
}

/**
 * What to say when the app is not the thing on screen.
 *
 * @param packageName - What was looked for.
 * @param serial - The phone.
 * @returns The sentence to fail with.
 */
export function notInFront(packageName: string, serial: string): string {
  return `${packageName} is not the window in front on ${serial}, so nothing was photographed. A capture of a phone that is showing something else is a picture of somebody's private life, so this never guesses. Unlock the phone, check the app is installed and opens, and run \`adb -s ${serial} shell dumpsys window | grep mCurrentFocus\` to see what is in front instead.`;
}

/**
 * Photographs one of the phone's screens.
 *
 * `exec-out` rather than `shell`, because `shell` translates line endings and
 * corrupts the PNG on the way through. The display is named every time: a phone
 * with two screens warns and then picks one when it is not told which, and the
 * one it picks is not the one the app is on.
 *
 * @param serial - The phone.
 * @param display - The screen to photograph.
 * @returns The PNG, at that screen's own density.
 */
export function screencap(serial: string, display: PhoneDisplay): Buffer {
  return execFileSync(
    'adb',
    ['-s', serial, 'exec-out', 'screencap', '-p', '-d', display.physicalId],
    { timeout: ADB_TIMEOUT_MS, maxBuffer: MAX_CAPTURE_BYTES },
  );
}

/**
 * What the phone calls itself, for the record a run writes beside its pictures.
 *
 * @param serial - The phone.
 * @returns Its model name, or its serial when the property is empty.
 */
export function phoneModel(serial: string): string {
  return adbText(serial, ['shell', 'getprop', 'ro.product.model']) || serial;
}

/** Where a PNG states its own size, and how wide each of the two figures is. */
const PNG_IHDR_OFFSET = 16;
const PNG_DIMENSION_BYTES = 4;

/**
 * How big a capture actually is, read off the capture itself.
 *
 * Measured rather than assumed. The phone states a panel size and the harness
 * could have used it, but an overridden display size, a rotation or a screen
 * the compositor scales would all make that figure a claim about the handset
 * rather than about this picture. A PNG states its own width and height in the
 * first chunk of the file, so the record beside a picture describes the picture.
 *
 * @param png - The capture.
 * @returns Its size in image pixels.
 * @throws {Error} When the bytes are not a PNG.
 */
export function pngSize(png: Buffer): Size {
  if (
    png.length < PNG_IHDR_OFFSET + PNG_DIMENSION_BYTES * 2 ||
    png.toString('ascii', 12, 16) !== 'IHDR'
  ) {
    throw new Error(
      'The phone answered `screencap -p` with something that is not a PNG. Run it by hand to see what it said.',
    );
  }
  return {
    width: png.readUInt32BE(PNG_IHDR_OFFSET),
    height: png.readUInt32BE(PNG_IHDR_OFFSET + PNG_DIMENSION_BYTES),
  };
}

/**
 * What a run says about the picture it just took, beside the picture.
 *
 * Written rather than left implicit, because a phone capture is in that
 * screen's own unit and that unit is nobody else's. See the note on
 * `DEVICE_SCALE` in `device.ts` for why the picture is not resampled into the
 * frame the other two sides are drawn in.
 */
export interface FrameRecord {
  /** Which handset it was. */
  readonly serial: string;
  /** What that handset calls itself. */
  readonly model: string;
  /** Which of its screens, as `screencap` names them. */
  readonly display: PhoneDisplay;
  /** The picture's own size, read off the picture. */
  readonly pixels: Size;
  /** How many image pixels one density-independent pixel measures. */
  readonly pixelsPerDp: number;
  /** The same picture in the unit the design system states every figure in. */
  readonly dp: Size;
  /** The frame the other two sides are drawn in, which this one is not. */
  readonly drawnFor: Size;
  /** Whether this screen is wider than any phone layout is drawn for. */
  readonly widerThanAPhone: boolean;
}

/**
 * The record for one capture.
 *
 * @param context.serial - The phone.
 * @param context.model - What it calls itself.
 * @param context.display - The screen it was taken on.
 * @param context.png - The capture itself.
 * @param context.drawnFor - The frame the other two sides are drawn in.
 * @returns Everything a comparison needs to know about this picture's unit.
 */
export function frameRecord({
  serial,
  model,
  display,
  png,
  drawnFor,
}: {
  readonly serial: string;
  readonly model: string;
  readonly display: PhoneDisplay;
  readonly png: Buffer;
  readonly drawnFor: Size;
}): FrameRecord {
  const pixels = pngSize(png);
  const pixelsPerDp = display.densityDpi / ANDROID_BASELINE_DPI;
  const dp = {
    width: Math.round(pixels.width / pixelsPerDp),
    height: Math.round(pixels.height / pixelsPerDp),
  };
  return {
    serial,
    model,
    display,
    pixels,
    pixelsPerDp,
    dp,
    drawnFor,
    widerThanAPhone: dp.width > ANDROID_COMPACT_WIDTH_MAX_DP,
  };
}
