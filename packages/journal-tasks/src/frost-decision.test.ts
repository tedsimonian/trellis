import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay } from '@trellis/domain';

import { decideFrostJob, type FrostJobToJudge } from './frost-decision.js';
import { forecastFrom, type Night } from './sample-journal.js';

const TODAY = calendarDay('2027-05-30');

const TOMORROW = calendarDay('2027-05-31');

const YESTERDAY = calendarDay('2027-05-29');

function rowFor(night: Night) {
  return forecastFrom(TODAY, { [TOMORROW]: night }).days.on(TOMORROW);
}

const SHOWN_JOB: FrostJobToJudge = {
  night: TOMORROW,
  today: TODAY,
  answeredDone: false,
  place: 'same_place',
  plants: 'some_out',
  forecastForTheNight: rowFor('frosty'),
};

function decided(change: Partial<FrostJobToJudge>): string {
  const { verdict, because } = decideFrostJob({ ...SHOWN_JOB, ...change });
  return `${verdict}: ${because}`;
}

void test('only a forecast that says the night is clear takes a waiting cover away', () => {
  const byNight = (night: Night) => decided({ forecastForTheNight: rowFor(night) });

  assert.equal(byNight('frosty'), 'keep: frost_is_still_possible');
  assert.equal(byNight('watch'), 'keep: frost_is_still_possible');
  assert.equal(byNight('no_row'), 'keep: the_forecast_is_silent');
  assert.equal(byNight('no_answer'), 'keep: the_forecast_is_silent');
  assert.equal(byNight('clear'), 'drop: the_night_is_clear');
});

void test('a cover is never taken away on the night it is for', () => {
  const tonight = { night: TODAY, forecastForTheNight: rowFor('clear') };

  assert.equal(decided(tonight), 'keep: it_is_the_night');
  assert.equal(decided({ ...tonight, plants: 'none_out' }), 'keep: it_is_the_night');
});

void test('a finished cover stays finished whatever else changes', () => {
  assert.equal(
    decided({
      answeredDone: true,
      night: YESTERDAY,
      place: 'frost_free',
      plants: 'none_out',
      forecastForTheNight: rowFor('clear'),
    }),
    'keep: done',
  );
});

void test('a cover goes when the night, the place or the plants no longer need it', () => {
  assert.equal(decided({ night: YESTERDAY }), 'drop: the_night_has_passed');
  assert.equal(decided({ plants: 'none_out' }), 'drop: the_plants_are_not_out');
  assert.equal(decided({ place: 'another_place' }), 'drop: the_place_changed');
  assert.equal(decided({ place: 'frost_free' }), 'drop: the_place_has_no_frost');
});
