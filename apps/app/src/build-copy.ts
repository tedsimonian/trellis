/**
 * What a screen says about which copy of the app is drawing it.
 *
 * The words for `build-identity.ts`, kept beside the reader they speak for
 * rather than in the You tab's own copy: which version is installed is a fact
 * about the build and not about the gardener's account, and the Account
 * screen's block has always been a second drawing of the one
 * `component-sign-out.html` states rather than a row of that tab's list.
 *
 * **The Account screen states a version and no ordinal.** The captain asked for
 * it on 3 September 2026: "The your build should be your version and just show
 * the version of the build Instead of build 47 or build whatever number". A
 * version code is the number expo.dev files a build under, so it answers a
 * maintainer's question and not a gardener's, and the commit under it was a
 * second machine's word for the same thing. The version is the one figure a
 * gardener can read off the screen and say back to us over the phone.
 *
 * `THIS_BUILD`, `buildLine` and `commitLine` stay in `you/copy.ts` and are not
 * superseded: the crash screen still names both figures, because that surface
 * exists for a maintainer reading a stack trace and the commit is exactly what
 * such a reader needs.
 *
 * Every sentence here is an extension to the design system, which draws no such
 * block at all; `component-sign-out.html` leaves the Account screen open to
 * growing and this is one of the things it grew. See
 * `docs/design-requests/2026-09-03-what-the-account-screen-states.md`.
 */

/**
 * The legend over the version, which says what the figure under it is.
 *
 * The same block the address stands in: a legend and the figure under it. It
 * read `This build` until 3 September 2026, over a build ordinal.
 */
export const THIS_VERSION = 'This version';

/**
 * What the block states where no copy names a version at all.
 *
 * The web bundle the visual harness draws, and nothing a gardener ever holds.
 * Stated rather than left blank for the reason `NO_ADDRESS` in `you/copy.ts`
 * is: a line that simply goes empty reads as a screen that failed to load.
 */
export const NO_VERSION = 'no version on this copy';

/**
 * Which version of the app is drawing the screen.
 *
 * The version and nothing beside it, because the legend above it has already
 * said what the figure is and a word in front of it would say it twice.
 *
 * @param version - The installed copy's own version string, or null.
 * @returns The figure under the legend.
 */
export function versionLine(version: string | null): string {
  return version ?? NO_VERSION;
}
