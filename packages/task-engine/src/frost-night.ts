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
 * than a sentence: which of three shapes a night takes is arithmetic on the
 * forecast, and a template slot may not branch. `eslint.config.mjs` names this
 * file in the folk-measure and hardcoded-unit gates for the same reason it
 * names `templates.ts` and `verbs.ts`, because the product speaks from it.
 */

/** The night the pass itself is standing on, which the product calls tonight. */
const TONIGHT = 0;

/** The night after it, which is the last one a weekday would be odd about. */
const TOMORROW_NIGHT = 1;

/**
 * The phrase a frost task uses for the night it is about.
 *
 * Three shapes and no fourth. A weekday said about tonight or tomorrow night
 * reads as a different, further day, which is the same objection the status
 * line card makes to naming a weekday inside a day of a deadline. Past that a
 * weekday is the plainest thing a night can be called, and it is unambiguous
 * here because `FROST_BAND_LOOKAHEAD_DAYS` never looks more than three nights
 * ahead for a band the product protects against, so no two nights in reach
 * share a weekday.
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
  if (nightsAway === TOMORROW_NIGHT) return 'tomorrow night';
  return `on ${weekdayName(night)} night`;
}
