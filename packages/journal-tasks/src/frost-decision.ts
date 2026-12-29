import { type CalendarDay, type ForecastDay, nightWasAnswered } from '@trellis/domain';

export type FrostPlace = 'same_place' | 'another_place' | 'frost_free';

export type FrostPlants = 'some_out' | 'none_out';

export interface FrostJobToJudge {
  readonly night: CalendarDay;
  readonly today: CalendarDay;
  readonly answeredDone: boolean;
  readonly place: FrostPlace;
  readonly plants: FrostPlants;
  readonly forecastForTheNight: ForecastDay | undefined;
}

export type KeepReason =
  'done' | 'it_is_the_night' | 'the_forecast_is_silent' | 'frost_is_still_possible';

export type DropReason =
  | 'the_place_has_no_frost'
  | 'the_place_changed'
  | 'the_night_has_passed'
  | 'the_plants_are_not_out'
  | 'the_night_is_clear';

export type FrostDecision =
  | { readonly verdict: 'keep'; readonly because: KeepReason }
  | { readonly verdict: 'drop'; readonly because: DropReason };

function keep(because: KeepReason): FrostDecision {
  return { verdict: 'keep', because };
}

function drop(because: DropReason): FrostDecision {
  return { verdict: 'drop', because };
}

type FrostRule = (job: FrostJobToJudge) => FrostDecision | null;

function byTheAnswer({ answeredDone }: FrostJobToJudge): FrostDecision | null {
  return answeredDone ? keep('done') : null;
}

function byThePlace({ place }: FrostJobToJudge): FrostDecision | null {
  if (place === 'frost_free') return drop('the_place_has_no_frost');
  return place === 'another_place' ? drop('the_place_changed') : null;
}

function byTheNight({ night, today }: FrostJobToJudge): FrostDecision | null {
  if (night < today) return drop('the_night_has_passed');
  return night === today ? keep('it_is_the_night') : null;
}

function byThePlants({ plants }: FrostJobToJudge): FrostDecision | null {
  return plants === 'none_out' ? drop('the_plants_are_not_out') : null;
}

const RULES_BEFORE_THE_FORECAST: readonly FrostRule[] = [
  byTheAnswer,
  byThePlace,
  byTheNight,
  byThePlants,
];

/**
 * Reads the newest forecast for a night still ahead, evening to next morning. A night with no row,
 * or one the hourly temperatures did not settle, is silence and never a thaw, whatever the day's own
 * low says. Any chance of frost above none keeps the job.
 */
function byTheForecast({ forecastForTheNight }: FrostJobToJudge): FrostDecision {
  if (forecastForTheNight === undefined || !nightWasAnswered(forecastForTheNight)) {
    return keep('the_forecast_is_silent');
  }
  return forecastForTheNight.night_ahead.frost_band === 'none'
    ? drop('the_night_is_clear')
    : keep('frost_is_still_possible');
}

/**
 * Decides whether a frost job the gardener was told about stays. The first rule that speaks wins:
 * done work is never taken back, a job from another place or in a place with no frost goes, and on
 * the night itself nothing about the plants or the forecast withdraws it.
 */
export function decideFrostJob(job: FrostJobToJudge): FrostDecision {
  for (const rule of RULES_BEFORE_THE_FORECAST) {
    const decision = rule(job);
    if (decision !== null) return decision;
  }
  return byTheForecast(job);
}
