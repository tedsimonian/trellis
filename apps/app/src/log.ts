/**
 * The one place this app writes a line for somebody who is not the gardener.
 *
 * The design system names this destination twice, on `component-states.html`
 * and again on `scenario-add-space.html`, in the same sentence: "No code on the
 * surface; the code goes to the log." What a gardener is told is a card in
 * their own words, and the reason behind it never appears on that card. This is
 * where the reason goes instead.
 *
 * **One function and one line, rather than a reporting service.** Nothing
 * collects a failure off a handset: there is no crash reporter and no table the
 * phone is allowed to write. So the line is put where a person can already read
 * one, which is `adb logcat` on a handset, the Metro console on a development
 * build, and the browser console in the visual harness. A reporter that sends a
 * failure somewhere is a slice of its own, and it starts here whenever it is
 * wanted.
 *
 * **`apps/app/src/analytics/` is not that reporter and must never become it.**
 * It measures the product, meaning which screen was reached and whether a flow
 * finished, against a name that belongs to an installation rather than to
 * anybody; its whole vocabulary is closed in the type system and it can carry no
 * free text at all, so a reason cannot travel through it even by accident. Every
 * reason it has of its own is written here instead.
 *
 * **A line is for a maintainer, so it is never gardener prose.** It carries no
 * measurement, no folk measure and none of the three words `voice-rules.html`
 * bans, because it is never read on a screen; it also carries nothing the
 * gardener typed, because a name they chose for a bed is theirs rather than
 * this log's.
 */

/**
 * How every line begins, so that one search finds all of them.
 *
 * A device log carries every app on the phone, and the app's own name is the
 * only thing that separates this from the rest of it.
 */
const LOG_TAG = 'trellis';

/**
 * Records one thing that did not happen.
 *
 * `console.warn` rather than `console.error`: nothing crashed, the flow the
 * caller was in finished, and a stack trace would describe the reporting rather
 * than the failure.
 *
 * @param act - What did not happen, in a fixed phrase the caller owns.
 * @param reason - Why it did not, in the words of whatever refused it.
 */
export function logFailure(act: string, reason: string): void {
  console.warn(`${LOG_TAG}: ${act}: ${reason}`);
}
