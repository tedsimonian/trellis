/**
 * Whether the daily-message row leads anywhere, which is the one part of this
 * work the design system does not settle.
 *
 * `component-surfaces.html` draws the row and states what it says.
 * `scenario-notifications.html` writes all three channels, every sentence they
 * carry, and the permission the app asks for after the first completed job. Put
 * together, that is a product whose daily message is a fact rather than a
 * setting: no card draws a control that switches it off, no card draws a control
 * that moves its hour, and the scenario writes no copy at all for a gardener who
 * has turned it off.
 *
 * The database has held both columns since `0012`, and the server now reads
 * them, so the answer exists and is honoured. What is missing is the surface for
 * giving it, and that gap is with the captain rather than closed here.
 *
 * The screen is built and this is the one place it is reached from. Three ways
 * it can go, and only the first is a change to this file:
 *
 * - Take the screen as drawn, which is the two controls in the vocabulary the
 *   system already publishes: the single-choice control for the state, and the
 *   same control over the hours quiet hours leave open. Flip the constant.
 * - Draw the two controls in the design system, which may put them somewhere
 *   else entirely, such as on the Account screen beside the address the message
 *   goes to. `screens/daily-message-screen.tsx` is then rewritten to the card.
 * - Leave it, and accept that the daily message cannot be switched off from the
 *   phone at all. `set_digest_preference` in `0016` would then have no caller.
 *
 * See `docs/design-requests/2026-08-13-notifications.md`, which stages all of
 * it, and `apps/app/src/garden/add-entry.ts`, which holds the same shape of
 * question for adding a space.
 */

/**
 * Whether the row that states the daily message opens the screen behind it.
 *
 * False until the captain answers, which is the state the design system is
 * actually in rather than a guess dressed as a default: the system draws the row
 * as a statement and draws neither control behind it.
 *
 * The row's chevron follows the same answer, because the chevron says a row is a
 * way through and a mark promising a destination the app will not open is a
 * control that does not behave. See `ui/pick-row.tsx`, which draws the mark from
 * the handler rather than from a prop, so this is one decision and not two.
 */
const DAILY_MESSAGE_SCREEN = false;

/**
 * Whether the daily-message row is a way through.
 *
 * @returns True where the row opens the screen behind it.
 */
export function opensDailyMessage(): boolean {
  return DAILY_MESSAGE_SCREEN;
}
