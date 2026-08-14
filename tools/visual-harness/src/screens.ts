import { deviceSide, type DeviceSide } from './device.js';
import type { DeviceState, PhoneDisplay } from './adb.js';

/**
 * Which of a phone's screens a run photographs, and how it reaches each one.
 *
 * **Both of them, now, and that is a product decision rather than a harness
 * one.** The captain settled on 14 August 2026 that Trellis is responsive
 * across the whole range of screen widths rather than being capped at the
 * 412dp the design system draws. A handset whose two screens are 707dp and
 * 369dp is then two layouts to review and not one, so a route that could
 * photograph only whichever screen happened to be lit would be blind to half
 * the product on the captain's own phone.
 *
 * A phone cannot be folded over `adb`. It can be told to behave as though it
 * had been, which is what `cmd device_state` is, and that is the whole trick
 * this file is built on.
 *
 * The rule is here rather than in the route because it is a decision: which
 * screens there are, which folded state reaches each one, and what to say about
 * a screen that cannot be reached at all. The route supplies the phone.
 */

/** One of the phone's screens, and the shape the phone has to be in to reach it. */
export interface Screen {
  /** The panel itself. */
  readonly display: PhoneDisplay;
  /**
   * The folded state that makes the phone drive it, or null where the phone has
   * one screen and there is nothing to choose.
   */
  readonly state: DeviceState | null;
  /** The label its pictures are filed under. */
  readonly side: DeviceSide;
  /** Its width in density-independent pixels, which is what that label carries. */
  readonly widthDp: number;
}

/** Android's own baseline, restated here so a width can be derived from a panel. */
const ANDROID_BASELINE_DPI = 160;

/**
 * How wide a panel is, in the unit the design system states every figure in.
 *
 * @param display - The panel.
 * @returns Its width in density-independent pixels.
 */
export function widthDpOf(display: PhoneDisplay): number {
  return Math.round(display.pixels.width / (display.densityDpi / ANDROID_BASELINE_DPI));
}

/**
 * One screen, from a panel and the state that reaches it.
 *
 * @param display - The panel.
 * @param state - The folded state that reaches it, or null.
 * @returns The screen.
 */
function screenOf(display: PhoneDisplay, state: DeviceState | null): Screen {
  const widthDp = widthDpOf(display);
  return { display, state, side: deviceSide(widthDp), widthDp };
}

/**
 * Every screen a run will photograph, and how it reaches each one.
 *
 * The states are tried in the order the phone lists them and the search stops
 * the moment every panel has been claimed, which is what keeps a fold's later
 * states out of it: `CLOSED` and `OPENED` come first and reach both panels, so
 * the concurrent states, which cancel themselves when the requester is not in
 * front, are never entered.
 *
 * A panel no state reached is left out rather than guessed at, and the caller
 * is told which. Photographing a screen the phone is not driving is not
 * possible, and filing a picture of the other screen under its name would be
 * the failure this whole route exists to prevent.
 *
 * @param panels - Every screen the phone has.
 * @param states - Every folded state it supports, in the order it listed them.
 * @param inUseAfter - Puts the phone into a state and answers which panel it is
 *   then driving. The edge, injected, so this rule can be tested with no phone.
 * @returns The screens it can reach, and the panels it cannot.
 */
export async function screensOf(
  panels: readonly PhoneDisplay[],
  states: readonly DeviceState[],
  inUseAfter: (state: DeviceState) => Promise<PhoneDisplay>,
): Promise<{ readonly reached: readonly Screen[]; readonly missed: readonly PhoneDisplay[] }> {
  const [only] = panels;
  if (panels.length === 1 && only !== undefined) {
    return { reached: [screenOf(only, null)], missed: [] };
  }

  const claimed = new Map<string, Screen>();
  for (const state of states) {
    if (claimed.size === panels.length) break;
    const driving = await inUseAfter(state);
    const panel = panels.find((each) => each.physicalId === driving.physicalId) ?? driving;
    if (!claimed.has(panel.physicalId)) claimed.set(panel.physicalId, screenOf(panel, state));
  }

  return {
    reached: [...claimed.values()],
    missed: panels.filter((panel) => !claimed.has(panel.physicalId)),
  };
}

/**
 * What to say about a screen no folded state reached.
 *
 * @param missed - The panels that were not reached.
 * @returns The sentence, or null when every screen was reached.
 */
export function missedScreens(missed: readonly PhoneDisplay[]): string | null {
  if (missed.length === 0) return null;
  const named = missed
    .map((panel) => `${String(widthDpOf(panel))}dp (${panel.physicalId})`)
    .join(', ');
  return `No folded state put the phone onto ${named}, so nothing was photographed on it. Run \`adb shell cmd device_state print-states\` to see what the phone offers, and fold it by hand if it offers nothing that reaches that screen.`;
}
