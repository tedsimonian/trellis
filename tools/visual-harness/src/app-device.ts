import { execFileSync, spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';

import { captureFileName, type Theme } from './device.js';
import type { AppSurface } from './surfaces.js';

/**
 * The app side, the other way: the captain's own phone over Wi-Fi.
 *
 * Slower than the browser and it needs the phone awake, attached and on the
 * development build, but it is the only route that photographs what a gardener
 * actually sees. Where the browser proves layout and colour, this proves the
 * real renderer, the real fonts, the real safe area and the real density.
 *
 * It cannot drive the app. Android's screen capture is a camera, not a
 * keyboard, so the surface has to be the one already on the phone and the
 * palette has to be the one the phone is already in. That is why every capture
 * here names the surface it was told it was looking at rather than navigating
 * to it.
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
 * A lossless capture of a high density phone screen is a few megabytes. Bounded
 * because this reads a stream the harness did not produce.
 */
const MAX_CAPTURE_BYTES = 32_000_000;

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
 * Photographs whatever is on the phone's screen right now.
 *
 * `exec-out` rather than `shell`, because `shell` translates line endings and
 * corrupts the PNG on the way through.
 *
 * @param surface - What the caller says is on screen, which names the file.
 * @param theme - The palette the phone is in, which names the file.
 * @param outputDirectory - Where the picture goes.
 * @returns The file that was written.
 * @throws {Error} When no phone is attached.
 */
export function captureAppDevice(
  surface: AppSurface,
  theme: Theme,
  outputDirectory: string,
): string {
  const devices = attachedDevices();
  if (devices.length === 0) {
    throw new Error(
      'No phone is attached. Wake it, check it is on this network, and run `adb devices` to confirm it has authorised this machine.',
    );
  }

  const png = execFileSync('adb', ['exec-out', 'screencap', '-p'], {
    timeout: ADB_TIMEOUT_MS,
    maxBuffer: MAX_CAPTURE_BYTES,
  });
  const file = join(outputDirectory, captureFileName(surface.name, theme, 'app'));
  writeFileSync(file, png);
  process.stdout.write(`  ${file}\n`);
  return file;
}
