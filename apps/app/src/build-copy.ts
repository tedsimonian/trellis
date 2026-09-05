/**
 * What a screen says about which copy of the app is drawing it.
 *
 * The words for `build-identity.ts`, kept beside the reader they speak for
 * rather than in the You tab's own copy: which version is installed is a fact
 * about the build and not about the gardener's account, and the Account screen
 * states it under a heading of its own for that reason.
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
 * row at all; `component-sign-out.html` leaves the Account screen open to
 * growing and this is one of the things it grew. See
 * `docs/design-requests/2026-09-03-what-the-account-screen-states.md`.
 */

/**
 * The name of the row, which says what the answer beside it is.
 *
 * One word, as every other row on the screen is named. It was the legend over
 * a figure under it and read `This build` until 3 September 2026, then `This
 * version` until 6 September 2026, when the block became a row and the word
 * `This` stopped carrying anything: the screen a gardener is holding is the
 * only copy it can be talking about.
 */
export const VERSION = 'Version';

/**
 * What the row states where no copy names a version at all.
 *
 * The web bundle the visual harness draws, and nothing a gardener ever holds.
 * Stated rather than left blank for the reason `NO_ADDRESS` in `you/copy.ts`
 * is: a row whose answer simply goes empty reads as a screen that failed to
 * load. It read `no version on this copy` until 6 September 2026, which is a
 * sentence where the row now wants an answer.
 */
export const NO_VERSION = 'Not recorded';

/**
 * Which version of the app is drawing the screen.
 *
 * The version and nothing beside it, because the name at the other end of the
 * row has already said what the figure is and a word in front of it would say
 * it twice.
 *
 * @param version - The installed copy's own version string, or null.
 * @returns The figure under the legend.
 */
export function versionLine(version: string | null): string {
  return version ?? NO_VERSION;
}
