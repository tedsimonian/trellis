import { type CalendarDay, differenceInDays, parseIsoDate } from '@trellis/domain';

import type { StoredGarden } from '../stored-garden.js';
import {
  type Cover,
  type Covers,
  coversAskedBy,
  coversOf,
  doneRows,
  frostRows,
  rowsOnThePage,
  saidNotDoneOn,
} from './covers.js';
import {
  canAskSomethingNew,
  FROSTY_WORDS,
  type HeardOfANight,
  heardOf,
  type Reading,
  SILENT_WORDS,
} from './readings.js';

export const BREACH_WORDS = {
  'silence-read-as-clear': 'a cover left the page when the forecast said nothing about its night',
  'small-chance-read-as-clear': 'a cover left the page on a small chance of frost',
  'cover-lost-while-frost-is-forecast': 'a cover left the page while frost was still forecast',
  'cover-lost-on-its-own-night': 'a cover left the page on the day of its own night',
  'not-done-never-asked-again':
    'a cover marked not done did not come back the next day, or on the day of its own night',
  'clear-cover-stayed': 'a cover stayed on the page after its night came clear',
  'cover-outlived-its-night': 'a cover stayed on the page after its night had passed',
  'dropped-without-its-reason':
    'a cover left the page for a clear night and no row says why, so nothing holds it off',
  'brought-back-without-frost': 'a cover came onto the page with no frost forecast for its night',
  'done-cover-asked-again': 'a cover marked done was asked for again',
  'done-cover-changed': 'the row of a cover marked done was changed or taken back',
  'done-on-a-withdrawn-card-ignored':
    'done was marked on a card already taken back, and its cover stayed on another card',
  'asked-twice-in-a-day': 'a cover marked not done came back the same day, before its own night',
  'asked-twice-after-a-clear-spell':
    'a cover marked not done came back the same day because its night came clear and then froze again',
  'asked-twice-at-once': 'two jobs on one page ask for the same cover',
  'frost-never-told': 'the forecast says frost and a plant outside has no cover on the page',
  'known-frost-not-told-on-its-night':
    'the last forecast to answer said frost tonight and a plant outside has no cover on the page',
  'frost-tonight-not-told-without-a-climate':
    'frost is known for tonight, but the climate read failed and a plant outside has no cover',
  'card-names-a-plant-that-left':
    'a card that other plants still need also names a plant that is gone or indoors',
  'asked-where-no-frost-reaches': 'a cover was asked for a plant or a place no frost reaches',
} as const;

export type Breach = keyof typeof BREACH_WORDS;

const NIGHTS_AHEAD_TOLD_BY_WORD: Readonly<Partial<Record<HeardOfANight, number>>> = {
  elevated: 3,
  frosty: 2,
};

export interface FrostReach {
  readonly tenderPlantsOutside: ReadonlySet<string>;
  readonly placeHasFrost: boolean;
}

export interface Ledger {
  readonly owed: Covers;
  readonly lastSaidFrost: ReadonlySet<CalendarDay>;
}

export interface PageCheck {
  readonly today: CalendarDay;
  readonly nights: readonly CalendarDay[];
  readonly reading: Reading;
  readonly reach: FrostReach;
  readonly before: StoredGarden;
  readonly after: StoredGarden;
  readonly ledger: Ledger;
}

interface Judged {
  readonly ledger: Ledger;
  readonly breaches: readonly Breach[];
}

function isWantedAt(reach: FrostReach, { plant }: Cover): boolean {
  return reach.placeHasFrost && reach.tenderPlantsOutside.has(plant);
}

function cameClear({ reading, today }: PageCheck, { night }: Cover): boolean {
  return night > today && heardOf(reading, night) === 'clear';
}

/** Lists the covers the page still owes the gardener once this forecast has been heard. */
function stillOwed(check: PageCheck): Covers {
  return new Map(
    [...check.ledger.owed].filter(
      ([, cover]) =>
        cover.night >= check.today &&
        !cameClear(check, cover) &&
        (cover.night === check.today || isWantedAt(check.reach, cover)),
    ),
  );
}

function saidNotDoneBefore(garden: StoredGarden): Covers {
  return coversOf(
    frostRows(garden).filter((row) => row.outcome !== null && row.outcome !== 'done'),
  );
}

function whyLost(check: PageCheck, [key, { night }]: readonly [string, Cover]): Breach {
  if (saidNotDoneBefore(check.before).has(key)) return 'not-done-never-asked-again';
  if (night === check.today) return 'cover-lost-on-its-own-night';
  const heard = heardOf(check.reading, night);
  if (SILENT_WORDS.has(heard)) return 'silence-read-as-clear';
  return heard === 'watch' ? 'small-chance-read-as-clear' : 'cover-lost-while-frost-is-forecast';
}

function lostCovers(check: PageCheck, owed: Covers, onThePage: Covers): readonly Breach[] {
  const resting = coversOf(saidNotDoneOn(check.before, check.today));
  return [...owed]
    .filter(([key, cover]) => isWantedAt(check.reach, cover) && !onThePage.has(key))
    .filter(([key, cover]) => cover.night === check.today || !resting.has(key))
    .map((cover) => whyLost(check, cover));
}

function sharesACardWithAPlantOutside(check: PageCheck, cover: Cover): boolean {
  return rowsOnThePage(check.after, check.today)
    .map(coversAskedBy)
    .some(
      (card) =>
        card.some(({ plant }) => plant === cover.plant) &&
        card.some((other) => isWantedAt(check.reach, other)),
    );
}

/** Forgives a cover in a place that turned frost free when no climate was read to say so. */
function whyOutOfReach(check: PageCheck, cover: Cover): Breach | null {
  const { reach, reading } = check;
  if (isWantedAt(reach, cover)) return null;
  if (sharesACardWithAPlantOutside(check, cover)) return 'card-names-a-plant-that-left';
  const placeIsUnknown = !reading.climateWasRead && reach.tenderPlantsOutside.has(cover.plant);
  return placeIsUnknown ? null : 'asked-where-no-frost-reaches';
}

function whyNotWanted(check: PageCheck, cover: Cover): Breach | null {
  if (cover.night < check.today) return 'cover-outlived-its-night';
  if (cameClear(check, cover)) return 'clear-cover-stayed';
  if (!isWantedAt(check.reach, cover)) return whyOutOfReach(check, cover);
  return FROSTY_WORDS.has(heardOf(check.reading, cover.night))
    ? null
    : 'brought-back-without-frost';
}

function unwantedCovers(check: PageCheck, owed: Covers, onThePage: Covers): readonly Breach[] {
  const done = coversOf(doneRows(check.before));
  return [...onThePage]
    .filter(([key]) => !owed.has(key) && !done.has(key))
    .flatMap(([, cover]) => whyNotWanted(check, cover) ?? []);
}

function askedAfterDone({ before }: PageCheck, onThePage: Covers): readonly Breach[] {
  const done = doneRows(before);
  const doneOnAStandingCard = coversOf(done.filter((row) => row.withdrawn_reason === null));
  return [...coversOf(done).keys()]
    .filter((key) => onThePage.has(key))
    .map((key) =>
      doneOnAStandingCard.has(key) ? 'done-cover-asked-again' : 'done-on-a-withdrawn-card-ignored',
    );
}

function askedAfterNotDone({ before, today }: PageCheck, onThePage: Covers): readonly Breach[] {
  const cameClearToday = withdrawnOn(before, today);
  return [...coversOf(saidNotDoneOn(before, today))]
    .filter(([key, { night }]) => night > today && onThePage.has(key))
    .map(([key]) =>
      cameClearToday.has(key) ? 'asked-twice-after-a-clear-spell' : 'asked-twice-in-a-day',
    );
}

function askedTwiceAtOnce({ after, today }: PageCheck, onThePage: Covers): readonly Breach[] {
  const asked = rowsOnThePage(after, today).flatMap(coversAskedBy);
  return asked.length > onThePage.size ? ['asked-twice-at-once'] : [];
}

function changedDoneRows({ before, after }: PageCheck): readonly Breach[] {
  const kept = new Set(after.tasks);
  return doneRows(before).some((row) => !kept.has(row)) ? ['done-cover-changed'] : [];
}

function withdrawnOn(garden: StoredGarden, today: CalendarDay): Covers {
  return coversOf(
    frostRows(garden).filter((row) => row.local_date === today && row.withdrawn_reason !== null),
  );
}

function unexplainedDrops(check: PageCheck): readonly Breach[] {
  const { after, ledger, today } = check;
  const explained = withdrawnOn(after, today);
  return [...ledger.owed]
    .filter(([key, cover]) => cameClear(check, cover) && !explained.has(key))
    .map(() => 'dropped-without-its-reason');
}

function isToldToday({ today, reading }: PageCheck, night: CalendarDay): boolean {
  const furthest = NIGHTS_AHEAD_TOLD_BY_WORD[heardOf(reading, night)];
  const ahead = differenceInDays(parseIsoDate(today), parseIsoDate(night));
  return furthest !== undefined && ahead >= 0 && ahead <= furthest;
}

function hasNoAnswerYet(check: PageCheck, night: CalendarDay, plant: string): boolean {
  const { after, today } = check;
  const settled = [
    ...rowsOnThePage(after, today),
    ...doneRows(after),
    ...(night > today ? saidNotDoneOn(after, today) : []),
  ];
  return !settled
    .flatMap(coversAskedBy)
    .some((cover) => cover.night === night && cover.plant === plant);
}

/** Looks only at the soonest frosty night in reach, because the page tells one night at a time. */
function untoldFrost(check: PageCheck): readonly Breach[] {
  const { nights, reach, reading, today, ledger } = check;
  const plants = reach.placeHasFrost ? [...reach.tenderPlantsOutside] : [];
  const isUntold = (night: CalendarDay) =>
    plants.some((plant) => hasNoAnswerYet(check, night, plant));
  if (canAskSomethingNew(reading)) {
    const soonest = nights.find((night) => isToldToday(check, night));
    if (soonest !== undefined && isUntold(soonest)) return ['frost-never-told'];
  }
  if (!ledger.lastSaidFrost.has(today) || !isUntold(today)) return [];
  return heardOf(reading, today) !== 'the_read_failed' && !reading.climateWasRead
    ? ['frost-tonight-not-told-without-a-climate']
    : ['known-frost-not-told-on-its-night'];
}

/** Keeps the nights whose last forecast to answer said frost, through any silence since. */
function lastSaidFrostAfter({ ledger, nights, reading }: PageCheck): Ledger['lastSaidFrost'] {
  return new Set(
    nights.filter((night) => {
      const heard = heardOf(reading, night);
      return SILENT_WORDS.has(heard) ? ledger.lastSaidFrost.has(night) : FROSTY_WORDS.has(heard);
    }),
  );
}

/**
 * Judges one page against the promise, from the rows a gardener would see and never from the
 * planner's own reasons, so a planner that is wrong about why cannot talk the check round.
 */
export function judgePage(asked: PageCheck): Judged {
  const check = { ...asked, ledger: { ...asked.ledger, lastSaidFrost: lastSaidFrostAfter(asked) } };
  const owed = stillOwed(check);
  const onThePage = coversOf(rowsOnThePage(check.after, check.today));
  return {
    ledger: { ...check.ledger, owed: new Map([...owed, ...onThePage]) },
    breaches: [
      ...lostCovers(check, owed, onThePage),
      ...unwantedCovers(check, owed, onThePage),
      ...askedAfterDone(check, onThePage),
      ...askedAfterNotDone(check, onThePage),
      ...askedTwiceAtOnce(check, onThePage),
      ...changedDoneRows(check),
      ...unexplainedDrops(check),
      ...untoldFrost(check),
    ],
  };
}

/**
 * Judges a page that was planned before an answer landed and stored after it. The answer makes the
 * page due again within the hour, so only what that next page cannot put right is a breach.
 */
export function judgePageOvertakenByAnAnswer(asked: PageCheck): Judged {
  const { ledger } = judgePage(asked);
  const explained = withdrawnOn(asked.after, asked.today);
  const unsettled = [...asked.ledger.owed].filter(([key]) => !explained.has(key));
  return {
    ledger: { ...ledger, owed: new Map([...unsettled, ...ledger.owed]) },
    breaches: changedDoneRows(asked),
  };
}

export function ledgerAfterDone(ledger: Ledger, done: readonly Cover[]): Ledger {
  const finished = new Set(done.map(({ night, plant, work }) => `${night}|${plant}|${work}`));
  return { ...ledger, owed: new Map([...ledger.owed].filter(([key]) => !finished.has(key))) };
}
