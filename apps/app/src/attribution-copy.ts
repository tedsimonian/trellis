/**
 * What a screen says about whose data the weather in this product is.
 *
 * The words for one credit, kept beside `build-copy.ts` rather than in the You
 * tab's own copy and for the same reason: whose measurements the forecast is
 * made of is a fact about the product rather than about the gardener's account,
 * so the Account screen states it under a heading of its own.
 *
 * **It is what is left of the notices screen, and it is left because a licence
 * asks for it.** The captain asked for the notices to go on 3 September 2026:
 * "There's a bunch of useless information in there such as notices completely
 * remove that we do not need to do that". Three of the four things that screen
 * named carry their own terms without it. Both bundled faces state the
 * copyright line, the licence and its address in their own `name` tables, which
 * is the machine-readable route the Open Font Licence names in clause 2, and
 * both files ship byte for byte inside the build. Google's mark is governed by
 * the Sign in with Google Branding Guidelines rather than by a notice, and
 * `ui/google-button.tsx` is what satisfies them, figure by figure. Open-Meteo
 * is the one the screen was the only answer to: the measurements are published
 * under CC BY 4.0 by the national weather services behind them, and that
 * licence asks for the credit wherever the work is shown. So one line stays.
 * `docs/licensing.md` holds the whole of that reading.
 *
 * **This is the only place in the product that names Open-Meteo, which is why
 * the licence is said with it here and nowhere else.** No other surface says
 * whose measurements the weather is made of, so the credit is not the fuller of
 * two namings: it is the whole of what meets the obligation. The row states the
 * source and the line under it states the terms, and neither of them can be
 * moved without the credit going with it.
 *
 * Every sentence here is an extension to the design system, which draws no such
 * line at all. See
 * `docs/design-requests/2026-09-03-what-the-account-screen-states.md`.
 */

/**
 * The name of the row, which says what the answer beside it is.
 *
 * The same row every other line on the screen is drawn as: a name, and the
 * answer at the other end of it. It was a legend over a figure until 6
 * September 2026.
 */
export const WEATHER_DATA = 'Weather data';

/** Whose measurements every weather figure in the product is made of. */
export const WEATHER_SOURCE = 'Open-Meteo';

/**
 * Where those measurements are published, and the terms they are published
 * under.
 *
 * Both, in one sentence, because the licence asks for the source and the
 * licence together and a licence named with nowhere to read the work is half a
 * credit. The address is written without its scheme, the way a person says it,
 * because nothing on this screen is a link a gardener can press.
 *
 * It stands under the row because a licence asks for it rather than because a
 * row needs explaining, which is what makes it this surface's own exception to
 * the rule that a row is a name and its answer.
 */
export const WEATHER_SOURCE_TERMS = 'open-meteo.com, under CC BY 4.0';
