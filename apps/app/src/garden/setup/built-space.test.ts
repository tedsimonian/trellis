import assert from 'node:assert/strict';
import { env } from 'node:process';
import { test } from 'node:test';

import {
  calendarDay,
  defaultUnitPreferences,
  TIME_INVESTMENT_UNTIL_ASKED,
  type Location,
} from '@trellis/domain';

import { SEEDED_SEASON } from '../../generated/seeded-season';
import type { DeviceInstant } from '../../model/calendar';
import { NO_ANSWERS, type ContainerPlan } from '../../model/onboarding-answers';
import { builtSpace } from './built-space';
import type { CompletedAnswers } from './space-from-answers';

const PHONE_DAY = calendarDay('2026-10-05');

const units = defaultUnitPreferences('US');

const MINNEAPOLIS: Location = {
  label: 'Minneapolis, Minnesota',
  latitude: 44.98,
  longitude: -93.26,
  timezone: 'America/Chicago',
  country: 'US',
  source: 'manual',
};

const OUTDOOR_FULL_SUN: CompletedAnswers = {
  ...NO_ANSWERS,
  place: { location: MINNEAPOLIS, climate: SEEDED_SEASON.climate },
  exposure: 'outdoor',
  sunHours: 'over_8h',
  timeInvestment: TIME_INVESTMENT_UNTIL_ASKED,
  picks: ['radish'],
};

const RADISH_POT: ContainerPlan = {
  key: 'pot',
  slugs: ['radish'],
  kind: 'container',
  type: 'pot',
  planterSize: 'medium',
  depthBandId: null,
  lengthBandId: null,
  widthBandId: null,
  alreadyFilled: null,
  count: 1,
  name: null,
};

interface PhoneMoment {
  readonly zone: string;
  readonly phoneClock: string;
}

const EAST_AND_WEST_OF_UTC: readonly PhoneMoment[] = [
  { zone: 'Asia/Seoul', phoneClock: '2026-10-05T07:00:00+09:00' },
  { zone: 'Asia/Seoul', phoneClock: '2026-10-05T22:00:00+09:00' },
  { zone: 'Australia/Sydney', phoneClock: '2026-10-05T22:00:00+11:00' },
  { zone: 'America/New_York', phoneClock: '2026-10-05T20:30:00-04:00' },
  { zone: 'America/New_York', phoneClock: '2026-10-05T00:30:00-04:00' },
];

for (const moment of EAST_AND_WEST_OF_UTC) {
  void test(`a planting set up in ${moment.zone} at ${moment.phoneClock} starts on the phone's day`, () => {
    env['TZ'] = moment.zone;
    const space = builtSpace({
      answers: OUTDOOR_FULL_SUN,
      plans: [RADISH_POT],
      units,
      spaces: [],
      at: new Date(moment.phoneClock) as DeviceInstant,
    });
    assert.ok(space, 'the answers make a space');
    assert.deepEqual(
      space.plantings.map((planting) => planting.stage_entered_on),
      [PHONE_DAY],
    );
  });
}
