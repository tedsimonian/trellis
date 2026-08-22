import { weekdayName } from '@trellis/domain';

/**
 * How a frost task names the night the frost falls on.
 *
 * The one place the frost's own night becomes words. Until 22 August 2026 the
 * frost templates said "tonight" unconditionally, while `coverFirstFrostyNight`
 * offers a card up to two nights ahead on the high band and three on the
 * elevated one, so a cold snap arriving on Thursday produced a card on Tuesday
 * morning telling the gardener to cover the plants that evening.
 *
 * It sits apart from the template catalogue because it is a decision rather
 * than a sentence: which shape a night takes is arithmetic on the forecast, and
 * a template slot may not branch. `eslint.config.mjs` names this file in the
 * folk-measure and hardcoded-unit gates for the same reason it names
 * `templates.ts` and `verbs.ts`, because the product speaks from it.
 */

/** The night the pass itself is standing on, which the product calls tonight. */
const TONIGHT = 0;

/**
 * The phrase a frost task uses for the night it is about.
 *
 * **A phrase that can outlive the day it was written on has to be absolute.**
 * The slot is filled when the candidate is generated and `synthesise` freezes
 * the sentence into `tasks.headline` at promotion, so a relative phrase is read
 * on whatever later day the card is still standing. "tonight" is the one
 * relative shape the product may use, and it is safe for one reason only: a
 * frost window closes at `FROST_COVER_BY_HOUR` on the frosty night, so a card
 * saying it cannot survive its own evening. Every further night is named by its
 * weekday. Read that before adding a third shape, because it is what a third
 * shape breaks the next time somebody lengthens a window.
 *
 * A "tomorrow night" branch is what it cost the first time. The multi-night
 * window landed beside it, so a card raised the day before the frost was still
 * open on the night itself: `rejectForDuplicate` refuses the fresh "tonight"
 * candidate as overlapping and `coversDay` keeps the earlier card, and the
 * gardener read "Cover the tomato tomorrow night" on the night of the frost
 * with a push above it saying tonight.
 *
 * A weekday is unambiguous here because `FROST_BAND_LOOKAHEAD_DAYS` never looks
 * more than three nights ahead for a band the product protects against, so no
 * two nights in reach share a weekday.
 *
 * The phrase carries its own preposition, because "tonight" and "on Thursday
 * night" take different ones and a template may not choose between them.
 *
 * @param nightsAway - Whole calendar days from the pass to the frosty night.
 * @param night - That night, on the UTC day boundary the forecast is keyed on.
 * @returns The phrase, which reads as written after "Frost is likely".
 */
export function frostNightPhrase(nightsAway: number, night: Date): string {
  if (nightsAway <= TONIGHT) return 'tonight';
  return `on ${weekdayName(night)} night`;
}
