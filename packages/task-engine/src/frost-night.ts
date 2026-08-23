import { weekdayName } from '@trellis/domain';

/**
 * How the frost interrupt names the night the frost falls on.
 *
 * The one place the frost's own night becomes words, and since 23 August 2026
 * the push is the only thing that says one. The card names no night: its words
 * are frozen at promotion and it is offered up to three nights ahead, so any
 * phrase on it is read on a later day than the one it meant. A push is composed
 * at send time and sent at once, so it can name a night truthfully.
 *
 * It sits here rather than in `apps/engine` because it was extracted from
 * `frostTitle` on 22 August 2026 to stop the card and the push naming one night
 * two things, and it stays extracted now the card names none: which shape a
 * night takes is arithmetic on the forecast rather than a sentence, and one
 * place to decide it is still one place. `eslint.config.mjs` names this file in
 * the folk-measure and hardcoded-unit gates for the same reason it names
 * `templates.ts` and `verbs.ts`, because the product speaks from it.
 */

/** The night the pass itself is standing on, which the product calls tonight. */
const TONIGHT = 0;

/**
 * The phrase the frost interrupt uses for the night it is about.
 *
 * **A phrase that can outlive the moment it was written has to be absolute.**
 * That is what put the card out of this function's reach: a slot is filled when
 * the candidate is generated and `synthesise` freezes the sentence at
 * promotion, so a relative phrase there is read on whatever later day the card
 * is still standing. Nothing stored says a night any more. A push is written
 * and sent in the same pass, so "tonight" is safe on it, and every further
 * night is named by its weekday. Read that before adding a third shape, because
 * it is what a third shape breaks.
 *
 * A "tomorrow night" branch is what it cost the first time, while the card
 * still named a night. The multi-night window landed beside it, so a card
 * raised the day before the frost was still open on the night itself:
 * `rejectForDuplicate` refuses the fresh "tonight" candidate as overlapping and
 * `coversDay` keeps the earlier card, and the gardener read "Cover the tomato
 * tomorrow night" on the night of the frost with a push above it saying tonight.
 *
 * Only the "tonight" shape is reachable today, because
 * `INTERRUPT_ON_THE_NIGHT` sends the interrupt on the frosty night and no
 * earlier. The weekday shape is kept rather than collapsed, because that gate
 * is a policy about when to wake somebody and this is the vocabulary for
 * saying which night: folding one into the other would mean rewriting the
 * phrase the day the policy widens again.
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
