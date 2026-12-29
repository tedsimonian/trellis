import { type CalendarDay, type ForecastDay, frostWasAnswered } from '@trellis/domain';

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

function dropForThePlace(place: FrostPlace): FrostDecision | null {
  if (place === 'frost_free') return drop('the_place_has_no_frost');
  return place === 'another_place' ? drop('the_place_changed') : null;
}

function byTheNight(night: CalendarDay, today: CalendarDay): FrostDecision | null {
  if (night < today) return drop('the_night_has_passed');
  return night === today ? keep('it_is_the_night') : null;
}

/**
 * Reads the newest forecast for a night still ahead. A night with no row, or a row that does not
 * answer frost, is silence and never a thaw. Any chance of frost above none keeps the job.
 */
function byTheForecast(forecastForTheNight: ForecastDay | undefined): FrostDecision {
  if (forecastForTheNight === undefined || !frostWasAnswered(forecastForTheNight)) {
    return keep('the_forecast_is_silent');
  }
  return forecastForTheNight.frost_band === 'none'
    ? drop('the_night_is_clear')
    : keep('frost_is_still_possible');
}

/**
 * Decides whether a frost job the gardener was told about stays. The first rule that speaks wins:
 * done work is never taken back, a job from another place or in a place with no frost goes, and on
 * the night itself nothing about the plants or the forecast withdraws it.
 */
export function decideFrostJob(job: FrostJobToJudge): FrostDecision {
  if (job.answeredDone) return keep('done');
  return (
    dropForThePlace(job.place) ??
    byTheNight(job.night, job.today) ??
    (job.plants === 'none_out' ? drop('the_plants_are_not_out') : null) ??
    byTheForecast(job.forecastForTheNight)
  );
}
