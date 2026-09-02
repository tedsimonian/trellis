import { tokens } from '@trellis/design-tokens';

/**
 * How much room a status kicker has, and how many characters that is.
 *
 * The kicker is the one line on a task card that has nothing to give: it sits
 * above the job's own name, and a kicker that wrapped would push that name down
 * the card. `ui/block.tsx` says the same thing from the other end, which is why
 * `layout.containerMin` exists at all.
 *
 * So the cap is not a number somebody chose. It is what the narrowest container
 * the product ever draws leaves the words, divided by how wide a character of
 * the `label` step actually is. Every figure below is read off the tokens or off
 * a measurement, and `kicker-length.test.ts` is the gate that holds the product
 * to the answer.
 *
 * It lives beside the two tests that read it rather than inside either, for the
 * reason `layout/widths.test-helper.ts` gives: two copies of one figure
 * eventually stop agreeing. Nothing at run time reads it, because a kicker is a
 * fixed sentence rather than free text; the cap is what stops a new sentence
 * being written too long.
 */

/**
 * What the task card spends across the width, each term named where it is drawn.
 *
 * `ui/task-card.tsx` draws the status rule as `border.heavy` down the left edge
 * and the boundary as `border.hairline` round the rest, so the two borders are
 * not the same weight and the left one is the wider. Inside them the card insets
 * `space.md` each side. `ui/status-line.tsx` then puts a glyph of `icon.size.sm`
 * before the words with `space.xs` between them.
 *
 * A card asking a question draws `border.meaningful` on all four edges instead,
 * which is 4dp across rather than 5, so the ordinary card is the narrower of the
 * two and is what this counts.
 *
 * The design system's own drawing agrees term for term: `ds-shared.css` sets
 * `.card` to `padding: 12px 16px 16px` with a 4px left rule over a 1px border,
 * and `.statusline` to a 20px glyph on an 8px gap. Two of its cards say 24dp of
 * inset each side in prose, which neither the stylesheet nor this app draws;
 * see the gate.
 */
const CARD_SPEND_ACROSS =
  tokens.border.heavy +
  tokens.border.hairline +
  tokens.space.md * 2 +
  tokens.icon.size.sm +
  tokens.space.xs;

/**
 * How wide the kicker's words are drawn at the narrowest container there is, in dp.
 *
 * `layout.containerMin` is the floor a container never draws under, at any
 * window width, which is what makes it the figure the cap has to answer to: a
 * 360dp phone leaves the words 20dp more than this, and a split-screen or
 * freeform window narrower than 340dp leaves them exactly this.
 *
 * Confirmed at 235.00dp in a replica of the card's own box on 19 August 2026,
 * which is what this arithmetic says it is. The same replica draws 255.00 at
 * the 360dp width floor and 307.00 on the 412dp reference phone.
 */
export const KICKER_WORDS_BOX = tokens.layout.containerMin - CARD_SPEND_ACROSS;

/**
 * How wide one character of the `label` step is, at its densest, in dp.
 *
 * The step is 13/16, weight 700, 0.8 tracking and upper case, and its characters
 * are not one width: over the 142 sentences the product can put over a card the
 * rate runs from 7.51 to 8.6617dp, and the mean is 7.75. The cap takes the
 * densest of them rather than the mean, because a cap that only holds for an
 * average sentence is not a cap.
 *
 * 8.6617 is `Nothing written down` at 173.23dp over 20 characters, measured in
 * headless Chrome on 19 August 2026 against the Roboto file the visual harness
 * pins in `tools/visual-harness/assets/fonts`. That is the face an Android
 * handset draws a text step with, and pinning it is what stops the measurement
 * depending on what this machine has installed.
 */
const DENSEST_LABEL_ADVANCE_DP = 8.6617;

/**
 * The most characters a status kicker may carry.
 *
 * Derived rather than declared: it is the largest count whose densest form still
 * holds one row in `KICKER_WORDS_BOX`. At 27 that is 233.87dp of 235.00; at 28
 * it is 242.53 and the words take a second row, which the card replica confirms
 * with a real sentence.
 *
 * The design system published `renderRule.kickerMaxChars` at 31 until token
 * version 4.0.1 on 31 August 2026, which was more than the box holds, and it
 * publishes 27 now: the same figure, derived the same way, in the real face at
 * the narrowest width a container is drawn at rather than fitted at the 412dp
 * reference phone. So the token and this derivation agree. The token is still
 * read as a ceiling this has to sit under rather than as the figure to meet,
 * because this is the half that moves first if the container floor or the face
 * changes. See the gate.
 */
export const KICKER_MAX_CHARS = Math.floor(KICKER_WORDS_BOX / DENSEST_LABEL_ADVANCE_DP);

/**
 * The widest sentence the product can put over a task card, and what it measures.
 *
 * Measured with the rest of the sweep, on the same pinned face. It is named as
 * well as measured so that a change to the copy fails the count gate before this
 * figure can go stale.
 */
export const WIDEST_KICKER = { phrase: 'Any time within seven weeks', dp: 218.28 } as const;
