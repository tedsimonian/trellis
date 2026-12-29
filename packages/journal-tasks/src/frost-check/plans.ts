import {
  GARDEN_MOVED,
  nightsFrom,
  PLACE_TURNS_FROST_FREE,
  plantRemoved,
  plantTakenIndoors,
  sceneWith,
} from './gardens.js';
import { everyForecast, withOtherReadsFailing } from './readings.js';
import type { WalkPlan } from './walk.js';

const SPRING_NIGHT = '2027-06-01';
const NIGHT_AFTER = '2027-06-02';
const AUTUMN_NIGHT = '2027-10-06';
const ADDED_IN_SPRING = '2027-05-20';
const ADDED_IN_SUMMER = '2027-06-05';

const CORN_IN_THE_BED = {
  id: 'corn',
  plant: 'sweetcorn',
  in: 'bed',
  added: ADDED_IN_SPRING,
} as const;

const DONE_OR_NOT = ['done', 'not-today'] as const;

const EVERY_ANSWER = ['done', 'declined', 'not-today', 'not-yet'] as const;

const oneNight = nightsFrom(SPRING_NIGHT);
const twoNights = nightsFrom(SPRING_NIGHT, NIGHT_AFTER);
const autumnNight = nightsFrom(AUTUMN_NIGHT);

const ONE_PLANT_ONE_NIGHT = {
  scene: sceneWith([CORN_IN_THE_BED]),
  nights: oneNight,
  to: NIGHT_AFTER,
  readings: everyForecast(oneNight),
} as const;

export const QUICK_PLAN: WalkPlan = {
  ...ONE_PLANT_ONE_NIGHT,
  name: 'quick',
  from: '2027-05-31',
  answers: EVERY_ANSWER,
  checksADay: 1,
  answersADay: 1,
  knownGaps: ['done-on-a-withdrawn-card-ignored'],
};

export const WALK_PLANS: readonly WalkPlan[] = [
  {
    ...ONE_PLANT_ONE_NIGHT,
    name: 'every-answer',
    from: '2027-05-29',
    answers: EVERY_ANSWER,
    checksADay: 1,
    answersADay: 1,
    knownGaps: ['known-frost-not-told-on-its-night', 'done-on-a-withdrawn-card-ignored'],
  },
  {
    ...ONE_PLANT_ONE_NIGHT,
    name: 'two-checks-a-day',
    from: '2027-05-30',
    answers: DONE_OR_NOT,
    checksADay: 2,
    answersADay: 1,
    knownGaps: [
      'asked-twice-after-a-clear-spell',
      'done-on-a-withdrawn-card-ignored',
      'done-cover-asked-again',
    ],
  },
  {
    ...ONE_PLANT_ONE_NIGHT,
    name: 'busy-days',
    from: '2027-05-31',
    answers: DONE_OR_NOT,
    checksADay: 3,
    answersADay: 2,
    knownGaps: ['asked-twice-after-a-clear-spell', 'done-on-a-withdrawn-card-ignored'],
  },
  {
    ...ONE_PLANT_ONE_NIGHT,
    name: 'answers-land-mid-check',
    from: '2027-05-31',
    answers: DONE_OR_NOT,
    checksADay: 2,
    answersADay: 1,
    answersLandMidCheck: true,
    knownGaps: ['done-on-a-withdrawn-card-ignored'],
  },
  {
    name: 'two-nights',
    scene: sceneWith([CORN_IN_THE_BED]),
    nights: twoNights,
    from: '2027-05-31',
    to: '2027-06-03',
    readings: everyForecast(twoNights),
    answers: DONE_OR_NOT,
    checksADay: 1,
    answersADay: 1,
    knownGaps: ['frost-never-told', 'known-frost-not-told-on-its-night'],
  },
  {
    name: 'two-pots-on-one-card',
    scene: sceneWith([
      { id: 'corn', plant: 'sweetcorn', in: 'pot', added: ADDED_IN_SPRING },
      { id: 'bean', plant: 'bush-bean', in: 'pot', added: ADDED_IN_SPRING },
    ]),
    nights: oneNight,
    from: '2027-05-30',
    to: NIGHT_AFTER,
    readings: everyForecast(oneNight),
    answers: DONE_OR_NOT,
    checksADay: 1,
    answersADay: 1,
    changes: [plantRemoved('bean'), plantTakenIndoors('corn')],
    knownGaps: ['card-names-a-plant-that-left'],
  },
  {
    name: 'last-picking',
    scene: sceneWith([{ id: 'bean', plant: 'bush-bean', in: 'bed', added: ADDED_IN_SUMMER }]),
    nights: autumnNight,
    from: '2027-10-04',
    to: '2027-10-07',
    readings: everyForecast(autumnNight),
    answers: DONE_OR_NOT,
    checksADay: 1,
    answersADay: 1,
    knownGaps: [],
  },
  {
    name: 'changes-and-failed-reads',
    scene: sceneWith([
      CORN_IN_THE_BED,
      { id: 'sill bean', plant: 'bush-bean', in: 'sill', added: ADDED_IN_SPRING },
    ]),
    nights: oneNight,
    from: '2027-05-30',
    to: NIGHT_AFTER,
    readings: withOtherReadsFailing(everyForecast(oneNight)),
    answers: DONE_OR_NOT,
    checksADay: 1,
    answersADay: 1,
    changes: [
      plantRemoved('corn'),
      plantTakenIndoors('corn'),
      GARDEN_MOVED,
      PLACE_TURNS_FROST_FREE,
    ],
    knownGaps: [
      'frost-tonight-not-told-without-a-climate',
      'known-frost-not-told-on-its-night',
      'done-on-a-withdrawn-card-ignored',
      'done-cover-asked-again',
    ],
  },
];
