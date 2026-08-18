/**
 * Whether the daily-message row leads anywhere.
 *
 * **It does, and this constant is what is left of the question.**
 * `screens-daily-message.html` draws the screen behind the row in full, in four
 * phone drawings and three row states, and it settles the row's own mark in the
 * same breath: "The mark follows the destination: it is drawn where the screen
 * exists and taken off where it does not, so restoring the chevron on this row
 * and opening this screen are one change rather than two."
 *
 * **This comment described the design system as it stood on 13 August 2026
 * until 18 August**, and by then it was five days out of date. The card landed
 * on 15 August, nobody came back to the comment, a walkthrough read it as the
 * current state of the system, and a captain's decision of 17 August was spent
 * on a question that had already been answered. The lesson is written here
 * rather than in a report: a comment that stands in for a design system is a
 * claim about somebody else's work, and it goes stale without anything failing.
 *
 * The database has held both columns since `0012` and `set_digest_preference`
 * in `0016` is the write path; `you/reach-account.ts` is the one caller.
 *
 * `docs/design-requests/2026-08-13-notifications.md` is the request that asked
 * the question, and its section 1 records which of the three ways it went.
 */

/**
 * Whether the row that states the daily message opens the screen behind it.
 *
 * True since 2026-08-18, which is when the screen was rebuilt to the card.
 *
 * It stays a constant rather than being deleted, because it is also the row's
 * chevron: `ui/pick-row.tsx` draws the mark from the handler rather than from a
 * prop, so one answer decides both and the two can never disagree. The day a
 * surface has to be held back again, this is the shape that does it.
 */
const DAILY_MESSAGE_SCREEN = true;

/**
 * Whether the daily-message row is a way through.
 *
 * @returns True where the row opens the screen behind it.
 */
export function opensDailyMessage(): boolean {
  return DAILY_MESSAGE_SCREEN;
}
