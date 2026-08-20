import type { ReadinessMark } from '@trellis/domain';

/**
 * Moving the have-or-need mark on, which is the whole of what a tap on the
 * container spec card decides.
 *
 * The mark itself lives on the planting, in `supply_marks`, keyed on the supply
 * it is about. It was kept in a store of its own on this device until 20 August
 * 2026, keyed on the plant alone, and that was the shape of the defect: the
 * engine reads a mark per plant *and per supply* off the planting and never saw
 * any of these, so a supply the gardener had marked off was indistinguishable
 * from one nobody had touched and the job asking for it came back the next day.
 * There is one store now, it is the garden, and `day/season.ts` is the write.
 */

/**
 * The next mark in the cycle a tap moves through.
 *
 * Two taps and no more, because there are only two answers the gardener has:
 * they own it or they do not. `not_said` is where every planting starts and is
 * never somewhere a tap can return to, since saying "I have not said" is not
 * something anybody means to do.
 *
 * @param mark - What the card says now.
 * @returns What it says after a tap.
 */
export function nextMark(mark: ReadinessMark): ReadinessMark {
  return mark === 'have_it' ? 'need_it' : 'have_it';
}
