import {
  frostWasAnswered,
  lastUsableDate,
  type Forecast,
  type ForecastDay,
  type Task,
  type TaskCandidate,
  type TaskFamily,
} from '@trellis/domain';

import { brightness } from './greenhouse.js';
import { TEMPLATES_BY_ID } from './templates.js';

/**
 * The one question every rule that takes a card away has to ask first.
 *
 * **A day the pass has no answer about keeps whatever the gardener was already
 * told about it.** Silence is not a thaw, not a broken heat run and not a dull
 * morning; it is the absence of a reading, and every rule in this package that
 * removes a card reasons from what the forecast says. Handed silence, each of
 * them reads it as the weather having changed, which is a claim the pass has no
 * grounds for and a gardener cannot recover from.
 *
 * It lives in a module of its own because it was learned one door at a time.
 * `unjustifiedWeatherTasks` asked it first, on a frost card withdrawn because
 * the national models went quiet about the night it named; then again for a heat
 * card, where the family table was being read before the row was looked up at
 * all; and then `supersededWeatherTasks` turned out to reach the same garden
 * through the other door, replacing a card about a night nobody answered for
 * with a card about the night after it. Three doors is enough to say the
 * question belongs to neither of them: it is asked of the card and the forecast
 * alone, so any rule that removes, replaces or retires a card can ask it, and a
 * fourth door has one call to make rather than a rule to reinvent.
 *
 * **The fourth door is `rejectForDuplicate`, and it asks the other half of the
 * rule**, which is `speaksForTheCandidatesDay` below. Keeping a card the pass
 * cannot judge is only half of what the gardener needs: the kept card is still
 * in the open set the duplicate check reads, and a weather card spans every day
 * of the event it names, so the card held back for a day nobody answered for
 * went on to refuse the candidate about the day that really was forecast. The
 * two halves are one rule and are written in one place for that reason.
 *
 * What it is deliberately not asked by is stated where each of those stands.
 * `frostNightHasGone` is about a night already behind the garden, `unsettledIn`
 * is about the gardener having answered, and the expiry sweep is about a window
 * that closed; none of the three is a reading of the weather, so silence about
 * the forecast says nothing either way about them.
 */

/**
 * Whether a present forecast row carries the figure one family's judgement
 * turns on.
 *
 * **A row's absence is not this question**, and asking it is never how a missing
 * day is caught: `theCardsDayWasAnswered` looks the row up first and every
 * family answers the same way when there is none. What is left here is the
 * narrower question of a row that is present and still says nothing about the
 * one figure the family reads.
 */
type AnswerOnTheDay = (day: ForecastDay) => boolean;

/**
 * Whether a present row says how much sun the day will carry.
 *
 * The greenhouse ventilation trigger turns on sunshine before it turns on any
 * temperature, and `brightness` answers `unknown` where the source published
 * none. `ventHold` already treats that as its own held reason rather than as a
 * dull day, and this is the same reading asked from the other end.
 *
 * @param day - The forecast row for the card's own day.
 * @returns True where the day carries a sunshine figure.
 */
function sunshineWasAnswered(day: ForecastDay): boolean {
  return brightness(day) !== 'unknown';
}

/**
 * The figure each family's judgement turns on, where a present row can still be
 * silent about it.
 *
 * **Keyed on the figure the card really depends on, and never on frost for
 * everything.** A rain-dependent card is not made safe by a temperature having
 * been answered, and reading one family's silence off another's figure is the
 * kind of stand-in this whole road exists to remove.
 *
 * Two families answer `frostWasAnswered`, and they are the two whose judgement
 * is a frost judgement: `frost.protect` walks the forecast for the night to
 * cover, and a night out is the one step of a hardening-off run that a frost
 * undoes. `greenhouse.vent` answers `sunshineWasAnswered`, because
 * `sunshine_fraction` is nullable and `completeReadingAt` at the weather edge
 * never required it: it takes the two temperatures and the rainfall, so a row
 * reaches the series carrying no sunshine figure at all.
 *
 * The two that answer null are `heat.protect` and `water.outdoor`, and they are
 * null because the figures they turn on are the ones `completeReadingAt` does
 * require: the daily maximum, the daily minimum and the rainfall are on every
 * row or the row is not there. Their provenance says which source answered
 * rather than whether one did, and `aggregate` is a reading this product accepts
 * rather than a silence, so nothing here reads it.
 *
 * Total over the whole vocabulary, so a family added tomorrow has to answer this
 * question rather than inheriting a default. A weather-independent family is
 * never asked, because every caller reads `weather_dependent` off the card or
 * the family first; null here is the honest answer for it either way.
 */
const FORECAST_ANSWER_BY_FAMILY: Readonly<Record<TaskFamily, AnswerOnTheDay | null>> = {
  'frost.protect': frostWasAnswered,
  harden_off: frostWasAnswered,
  'greenhouse.vent': sunshineWasAnswered,
  'heat.protect': null,
  'water.outdoor': null,
  'water.indoor': null,
  'water.greenhouse': null,
  'sow.indoor': null,
  'sow.direct': null,
  'sow.succession': null,
  pot_on: null,
  transplant: null,
  graft: null,
  thin: null,
  support: null,
  'prune.pinch': null,
  pollinate: null,
  'light.adjust': null,
  'greenhouse.condition': null,
  'greenhouse.read': null,
  harvest: null,
  acquire: null,
  'observe.confirm': null,
  end_of_life: null,
};

/**
 * Whether this pass has an answer about the day this card is about.
 *
 * **A night the pass has no answer about keeps its warning.** Silence is never
 * grounds for taking back something the gardener was already told, and that is
 * the rule this function is here to encode. A frost card is released when the
 * models put a night in a protective band; on a later morning those models can
 * go quiet about that same night while Open-Meteo's own aggregate still answers,
 * and the frost walk then proposes nothing for it, by design, because there is
 * no probability to raise a card from. Without this, the card the gardener was
 * already holding is taken away as though the frost had gone: no card, no push,
 * and a permanent diary line about a night nobody had said anything about. The
 * frost warning is this product's one interrupt and the gardener cannot get it
 * back.
 *
 * So the question is asked of the card's own day, which is `lastUsableDate`, the
 * window's own final day, read exactly as `frostNightHasGone` and `holdBehind`
 * read it.
 *
 * **The row is looked up before anything else, and a day missing from the series
 * is silence for every family without exception.** That is the general half of
 * the rule and it is deliberately not written per family: a day the aggregate
 * gave an incomplete reading for is dropped at the weather edge, so the pass
 * holds no figure of any kind about it, and a heat card taken back on that reads
 * "the weather that justified it has changed" on a morning when the weather did
 * not change. Answering the family table first let exactly that through, because
 * the families whose figures a present row always carries never reached the
 * lookup at all.
 *
 * Only once a row is really there does the family's own figure decide, through
 * `FORECAST_ANSWER_BY_FAMILY`, and a family whose figure a present row always
 * carries is answered by the row being there.
 *
 * A template the catalogue has never heard of has no family to look up and
 * therefore no figure to consult, so once its row is present it is left to the
 * judgement it already had. Answering "keep it" there would strand such a card
 * for ever, because no candidate can ever pair with a template that no longer
 * exists.
 *
 * @param task - The open task being judged.
 * @param forecast - The forecast today's pass was planned against.
 * @returns True where the pass has the answer this card's judgement needs.
 */
export function theCardsDayWasAnswered(task: Task, forecast: Forecast): boolean {
  const day = forecast.days.find((row) => row.date === lastUsableDate(task));
  if (day === undefined) return false;
  const family = TEMPLATES_BY_ID.get(task.template_id)?.family;
  const wasAnswered = family === undefined ? null : FORECAST_ANSWER_BY_FAMILY[family];
  return wasAnswered === null || wasAnswered(day);
}

/**
 * Whether an open card is entitled to answer for the day a candidate is about.
 *
 * The other half of the rule above, and the half a duplicate check needs. A card
 * whose own day the pass has no answer about is kept, which is right, and it
 * then sits in the open set every later gate reads. A weather window closes on
 * the weather rather than on a fixed run of days, so such a card overlaps a
 * candidate about a quite different day and `rejectForDuplicate` refused that
 * candidate as a repeat of it. The gardener kept the warning about the night
 * nobody answered for and was told nothing at all about the night that really
 * was forecast to freeze.
 *
 * **Two cards about two different days is the outcome wanted here.** The
 * invariant both weather writers hold forbids two cards about one event and
 * never two events, so nothing merges the pair, picks between them or retires
 * either: one warning is about a day this pass has nothing to say about and the
 * other is about a day it does, and both are true.
 *
 * **It is family general on purpose**, which is the third time this branch has
 * had to say so. `frost.protect` and `heat.protect` have the identical shape, a
 * window that runs to the event rather than to a day, and a rule written for
 * frost alone would leave heat holding the same defect. So the gate is
 * `weather_dependent`, which is the fact the card itself carries, and the figure
 * that decides is whichever one that family's judgement turns on, through
 * `theCardsDayWasAnswered`. A weather-independent card is never held back by
 * this, because a sowing window reaches months past any forecast and the
 * silence over it is the ordinary silence of a plan rather than a missing
 * reading.
 *
 * Both days are read as `lastUsableDate`, the window's own final day, exactly as
 * `frostNightIsAfter` reads the pair beside it. A card and a candidate about the
 * same day are the case the duplicate check exists for and are left to it.
 *
 * @param task - An open task the duplicate check is weighing a candidate against.
 * @param candidate - Today's candidate.
 * @param forecast - The forecast today's pass was planned against.
 * @returns True where the card may refuse the candidate for being a repeat.
 */
export function speaksForTheCandidatesDay(
  task: Task,
  candidate: TaskCandidate,
  forecast: Forecast,
): boolean {
  if (!task.weather_dependent) return true;
  if (lastUsableDate(task) === lastUsableDate(candidate)) return true;
  return theCardsDayWasAnswered(task, forecast);
}
