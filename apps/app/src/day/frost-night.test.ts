import assert from 'node:assert/strict';
import { env } from 'node:process';
import { test } from 'node:test';

import {
  addDays,
  calendarDay,
  defaultUnitPreferences,
  parseIsoDate,
  type CalendarDay,
  type TaskCandidate,
} from '@trellis/domain';

import { deviceDateOf, instantOn, type DeviceInstant } from '../model/calendar';
import type { Season } from '../model/season';
import { jobsOn } from './day';

const MONDAY = calendarDay('2026-10-05');

const TUESDAY = calendarDay('2026-10-06');

const units = defaultUnitPreferences('US');

interface FrostOnScreen {
  readonly zone: string;
  readonly phoneClock: string;
  readonly night: CalendarDay;
  readonly phrase: string;
}

const EAST_AND_WEST_OF_UTC: readonly FrostOnScreen[] = [
  {
    zone: 'Asia/Seoul',
    phoneClock: '2026-10-05T22:00:00+09:00',
    night: TUESDAY,
    phrase: 'on Tuesday night',
  },
  {
    zone: 'Australia/Sydney',
    phoneClock: '2026-10-05T22:00:00+11:00',
    night: TUESDAY,
    phrase: 'on Tuesday night',
  },
  {
    zone: 'America/New_York',
    phoneClock: '2026-10-05T20:30:00-04:00',
    night: TUESDAY,
    phrase: 'on Tuesday night',
  },
  {
    zone: 'America/New_York',
    phoneClock: '2026-10-05T00:30:00-04:00',
    night: MONDAY,
    phrase: 'tonight',
  },
];

function frostCardFor(night: CalendarDay): TaskCandidate {
  return {
    id: `frost:${night}`,
    garden_space_id: 'bed',
    planting_id: 'basil',
    subject_task_id: null,
    family: 'frost.protect',
    rule_id: 'frost.protect.cover',
    template_id: 'frost.protect.cover',
    slot_values: {
      container_label: 'back raised bed',
      plant_name: 'basil',
      planting_ids: 'basil',
      frost_night: 'as the engine wrote it',
      frost_probability_percent: 100,
      temperature_min: -2,
    },
    urgency: 5,
    weather_dependent: true,
    window_start: parseIsoDate(MONDAY),
    window_end: addDays(parseIsoDate(night), 1),
    justification: {
      crop_fields: [],
      crop_version: 1,
      weather_rows: [],
      observations: [],
      precondition: 'frost is likely that night',
    },
  };
}

function seasonReleasing(card: TaskCandidate): Season {
  return {
    spaces: [],
    days: [{ date: MONDAY, released: [card], withdrawn: [] }],
  } as unknown as Season;
}

for (const frost of EAST_AND_WEST_OF_UTC) {
  void test(`a frost card read in ${frost.zone} at ${frost.phoneClock} says ${frost.phrase}`, () => {
    env['TZ'] = frost.zone;
    const clock = new Date(frost.phoneClock) as DeviceInstant;
    const today = deviceDateOf(clock);
    assert.equal(today, MONDAY);
    const [card] = jobsOn({
      season: seasonReleasing(frostCardFor(frost.night)),
      date: today,
      today,
      at: instantOn(today, clock),
      units,
      log: [],
    });
    assert.equal(card?.card_body.split(',')[0], `Frost is likely ${frost.phrase}`);
  });
}
