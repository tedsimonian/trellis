import type { TimeUnit } from '@trellis/domain';

import { capitalised, countWordCapitalised } from '../day/copy';
import { countWord } from '../model/words';
import type { WireReplanAdded } from '../generated/seeded-season';

import { SUN_BOUNDARY, type MaterialAnswer, type SunHoursAnswer } from '../model/answers';
import type { CatalogueFilter, CropStatus, GrowingCondition } from './verdicts';

export function stepCount(step: number, total: number): string {
  return `${String(step)} of ${String(total)}`;
}

export const WHERE_DO_YOU_LIVE = 'Where do you live?';

export const WHY_LOCATION =
  'Your location gives me your last frost date and what actually grows near you. That is the difference between advice and a guess.';

export const LOCATION_PROMISE =
  'I read it once, when you press the button. I never track where you go.';

export const USE_MY_LOCATION = 'Use my location';

export const TYPE_A_POSTCODE = 'Type a postcode instead';

export const FINDING_YOU = 'Finding you...';

export const WHICH_TOWN = 'Which town are you in?';

export const WHICH_TOWN_BODY =
  'A town or a postcode is enough. I only need it close enough to read your frost dates off.';

export const TOWN_FIELD_LABEL = 'Town or postcode';

export const FIND_THIS_PLACE = 'Find this place';

export const LOOKING = 'Looking...';

export const NO_SUCH_PLACE = 'I could not find that one. Try the nearest town instead.';

export const COULD_NOT_LOOK = 'I could not reach the map. Try again when you have signal.';

export const COULD_NOT_PLACE_YOU = 'I could not find where you are';

export const COULD_NOT_PLANT_YOUR_GARDEN = 'I could not plant your garden';

export const COULD_NOT_ADD_THIS_SPACE = 'I could not add this space';

export const COULD_NOT_PLANT_THAT = 'I could not plant that';

export const COULD_NOT_FINISH = 'Nothing has been lost. Try again when you have signal.';

export const LOCATION_REFUSED =
  'No location, then. Tell me the town instead and you lose nothing: the frost dates come out the same either way.';

export const LOCATION_FAILED = 'I could not read your location just now. Tell me the town instead.';

export const NO_PLACE_HEADING = 'I do not know where you are yet';

export const NO_PLACE_SENTENCE =
  'Your frost dates come from where you live, and I have not got a place to read them off. Tell me the town and nothing else changes.';

export const TELL_ME_THE_TOWN = 'Tell me the town';

export const NOT_ENOUGH_YET_HEADING = 'I cannot narrow this down yet';

export const NOT_ENOUGH_YET_SENTENCE =
  'I am missing something about the bed itself, so anything I offered would be a guess. Go back a step and I will ask again.';

export const FOUND_YOU = 'Found you';

export function frostDatesLine(lastFrost: string, firstFrost: string): string {
  return `Your last frost is ${lastFrost} and your first is ${firstFrost}.`;
}

export function seasonLengthLine(days: number): string {
  return `That is ${String(days)} days of growing season.`;
}

export const WRONG_CITY = 'Wrong city? You can change it any time.';

export const NEXT = 'Next';

export const WHERE_IT_GROWS = 'Where it grows';

export const START_WITH_ONE = 'You can add more later. Start with one.';

export const OUTDOORS = 'Outdoors';
export const IN_A_GREENHOUSE = 'In a greenhouse';
export const INDOORS = 'Indoors';

export function questionCount(question: number, total: number): string {
  return `${String(question)} of ${String(total)}`;
}

export const WHAT_IT_GROWS_IN = 'What it grows in';

export const WHAT_IT_SITS_IN = 'Anything the plant sits in, or ground it goes into.';

export const WHAT_IS_IT_MADE_OF = 'What is it made of?';

export const NO_NEED_TO_BE_SURE =
  'If they are not all the same, say what most of them are. Say nothing if you would rather not.';

export const HOW_MANY = 'How many';

export const SOIL_DEPTH = 'Soil depth';

export const QUESTION_LABEL = [
  'what and how many',
  'how big',
  'how much sun',
  'what is beside it',
  'what is above it',
  'what is in it',
] as const;

export const IS_THERE_SOIL_IN_IT_ALREADY = 'Is there soil in it already?';

export const IF_IT_NEEDS_FILLING =
  'If it needs filling I will put that on your list before anything is sown.';

export const ALREADY_FILLED_LABEL = {
  yes: 'Yes, it is ready to plant',
  no: 'No, I need to fill it',
} as const;

export const IS_ANYTHING_GROWING_IN_IT = 'Is anything growing in it?';

export const IF_SOMETHING_IS_GROWING =
  'If something is, tell me what and I will plan around it rather than asking you to sow it.';

export const ALREADY_GROWING_LABEL = {
  yes: 'Yes, something is in it',
  no: 'No, it is empty',
} as const;

export const WHAT_IS_GROWING_IN_IT = 'What is growing in it';

export const NAME_WHAT_IS_ALREADY_THERE =
  'Name each one that is already there. I will plan for them as they stand.';

export const IT_IS_GROWING_HERE = 'It is growing here';

export const ALREADY_NAMED = 'Already named';

export const IT_IS_NOT_IN_HERE = 'It is not in here';

export const NEAR_ENOUGH_IS_FINE =
  'Near enough is fine. Compare it to something you already know the size of.';

export const ANYTHING_TALL_BESIDE_IT = 'Is anything tall right next to it?';
export const ANYTHING_TALL_BODY =
  'A fence, a wall or a hedge on the sunny side takes hours off the day.';

export const ANYTHING_OVER_THE_TOP = 'Is anything over the top of it?';
export const ANYTHING_OVER_BODY = 'Look straight up from where the plants will be.';

export const CHANGE_SOMETHING = 'Change something';

export function containerPhrase(count: number, kind: string): string {
  return `${countWordCapitalised(count)} ${kind}`;
}

export interface ContainerCount {
  readonly count: number;
  readonly noun: string;
}

export function containerSetPhrase(parts: readonly ContainerCount[]): string {
  const [first, ...rest] = parts;
  if (first === undefined) return '';
  const head = containerPhrase(first.count, first.noun);
  if (rest.length === 0) return head;
  return `${head} and ${rest.map((one) => `${countWord(one.count)} ${one.noun}`).join(', ')}`;
}

export function namesInAList(names: readonly string[]): string {
  const last = names.at(-1);
  if (last === undefined) return '';
  if (names.length === 1) return last;
  return `${names.slice(0, -1).join(', ')} and ${last}`;
}

export const WHAT_I_WOULD_PUT_THESE_IN = 'What I would put these in';

const WHATEVER_YOU_PLANT_IN_IT = 'Whatever you plant in it';

export function plantsInThisOne(names: readonly string[]): string {
  return names.length === 0 ? WHATEVER_YOU_PLANT_IN_IT : capitalised(namesInAList(names));
}

export function containerDepthLabel(container: string, depth: string): string {
  return `${container}, ${depth}`;
}

export const CHANGE_ANYTHING_THAT_IS_WRONG =
  'Filled in from the plants you picked. Change anything that is not right.';

export const CONTAINER_ROW_LABEL = {
  kind: 'What it is',
  material: 'Made of',
  depthBandId: 'Depth',
  lengthBandId: 'Length',
  widthBandId: 'Width',
  alreadyFilled: 'Soil in it already',
} as const;

export const NOT_SAID_YET = 'Not said';

export const KEEP_WHAT_IS_THERE = 'Close and keep what is there';

export const SOME_WILL_STRUGGLE_NOW = 'Some of these will struggle in that';

export const SOME_WILL_STRUGGLE_BODY =
  'I could not ask this until the container was described. Change the card holding it above, or go back and change the plants.';

export const GO_BACK_TO_THE_PLANTS = 'Go back to the plants';

const TIME_NOUN: Readonly<Record<TimeUnit, { readonly one: string; readonly many: string }>> = {
  minute: { one: 'minute', many: 'minutes' },
  hour: { one: 'hour', many: 'hours' },
};

export function timeNoun(amount: number, unit: TimeUnit): string {
  const noun = TIME_NOUN[unit];
  return amount === 1 ? noun.one : noun.many;
}

export function timePhrase(amount: number, unit: TimeUnit): string {
  return `${String(amount)} ${timeNoun(amount, unit)}`;
}

export const TIME_YOU_HAVE = 'Time you have';

// Here "hand" is the verb and the sentence states no dimension, so the folk-measure gate is off.
export const TIME_BODY =
  // eslint-disable-next-line no-restricted-syntax
  'This sets how many jobs I hand you in a week. It does not decide what you can grow.';

export const TIME_NOTE = 'Ten minutes a week still grows radishes. It grows fewer of them.';

export function shortlistTitle(count: number): string {
  return `${countWordCapitalised(count)} that ${count === 1 ? 'suits' : 'suit'} this bed`;
}

export function shortlistBody(zone: string, month: string | null): string {
  const picked = `Picked for zone ${zone}`;
  return `Add the ones you want. ${month === null ? picked : `${picked}, starting in ${month}`}.`;
}

export const SPAN_FILL_LEGEND = 'Time to grow';
export const SPAN_TRACK_LEGEND = 'Your season';

export function addPlantLabel(name: string): string {
  return `Add ${name}`;
}

export function removePlantLabel(name: string): string {
  return `Remove ${name}`;
}

export function plantLabel(count: number): string {
  return count === 1 ? 'Add plant' : 'Add plants';
}

export const PLANT_NOTHING_YET = 'Add at least one to carry on';

export const PLANT_NONE_OF_THESE = 'Add one this bed can hold';

export const PLANTING_YOUR_GARDEN = 'Planting it...';

export const SEE_EVERYTHING_ELSE = 'See every crop';
export const INCLUDING_THE_ONES_I_LEFT_OFF = 'Including the ones I left off.';

export const NOTHING_SUITS_YET = 'Nothing to suggest yet';

export const NOTHING_SUITS_BODY = 'Based on this garden, I have nothing to recommend yet.';

export const NOTHING_LEFT_TO_SOW = 'Nothing left to sow this year.';

export function nothingLeftToSowBody(frost: string): string {
  return `Sown today, nothing that suits this bed would be ready before your first frost around ${frost}. Every plant is still open to you.`;
}

export const FITS_YOUR_SEASON = 'Fits your season';
export const WILL_STRUGGLE_HERE = 'Will struggle here';

export const ALREADY_ADDED = 'Already added';

export function groupHeading(label: string, count: number): string {
  return `${label} · ${String(count)}`;
}

export const GROW_IT_ANYWAY = 'Grow it anyway';

export const GROW_IT = 'Grow it';

export const CANNOT_PLAN_THIS_ONE = 'I cannot plan this one';

export const EVERY_PLANT_THERE_IS = 'Every plant';

export const SEARCH_PLANTS = 'Search plants';

export const SHOW_AS_GRID = 'Grid';
export const SHOW_AS_LIST = 'List';

export const FILTER_LABEL: Readonly<Record<CatalogueFilter, string>> = {
  everything: 'All',
  fits_here: 'Fits here',
  will_struggle: 'Will struggle',
  cannot_grow_here: 'Cannot grow here',
};

export const STATUS_LABEL: Readonly<Record<CropStatus, string>> = {
  fits_here: 'Fits here',
  will_struggle: 'Will struggle',
  cannot_grow_here: 'Cannot grow here',
};

export const CONDITION_LABEL: Readonly<Record<GrowingCondition, string>> = {
  season_length: 'Season',
  space_type: 'This space',
  starting_route: 'Starting',
  container_kind: 'Container',
  rooting_depth: 'Depth',
  growing_medium: 'Fill',
  sunlight: 'Sun',
  sowing_window: 'Sowing time',
};

// A screen reader announces a row's accessible name rather than the shape drawn in it, so without
// the answer in words the rows all read alike.
export function conditionRowLabel(
  condition: GrowingCondition,
  met: 'met' | 'unmet' | 'not_said',
): string {
  const name = CONDITION_LABEL[condition];
  if (met === 'met') return `${name}: yes`;
  if (met === 'unmet') return `${name}: no`;
  return `${name}: not said`;
}

export function nothingMatchedLine(search: string): string {
  return `No plant here is called ${search.trim()}. Clear the search to see them all again.`;
}

const DAYS_IN_A_WEEK = 7;

export function maturityClause(low: number, high: number, fromTransplant: boolean): string {
  if (low === high && low % DAYS_IN_A_WEEK === 0) {
    const weeks = countWordCapitalised(low / DAYS_IN_A_WEEK);
    return fromTransplant
      ? `${weeks} weeks from planting out to the first picking`
      : `${weeks} weeks from sowing to the first picking`;
  }
  const figure = low === high ? String(low) : `${String(low)} to ${String(high)}`;
  return fromTransplant ? `${figure} days after it goes out` : `Ready in ${figure} days`;
}

export const DISTINGUISHING_CLAUSE = {
  hardy: 'it will take a cold night without minding',

  longest: 'it is the only one that needs the whole summer',

  sunniest: 'it wants the sunniest corner you have',

  succession: 'a second sowing still has time',
} as const;

export function shortlistReason(
  maturity: string,
  distinguishing: string | null,
  sownWhen: string | null,
): string {
  const reason = distinguishing === null ? `${maturity}.` : `${maturity}, and ${distinguishing}.`;
  return sownWhen === null ? reason : `${reason} ${sownWhen}`;
}

export function crowdedOutLine(taken: string): string {
  return `Not on your shortlist only because the ${taken} already covers this kind of crop.`;
}

export function plantListReason(
  maturity: string,
  leftOff: string,
  sownWhen: string | null,
): string {
  const reason = `${maturity}. ${leftOff}`;
  return sownWhen === null ? reason : `${reason} ${sownWhen}`;
}

export function shortlistFullLine(size: number): string {
  return `Left off because your week has room for ${countWord(size)}, and this one came after them.`;
}

export function runsPastSeasonLine(needs: number, has: number): string {
  return `Runs past your season. It needs ${String(needs)} days of warmth and you have ${String(has)} before the first frost.`;
}

export function tooLateThisYearLine(needs: number, left: number): string {
  return `Too late to start this year. It needs ${String(needs)} days from sowing and you have ${String(left)} before the first frost.`;
}

export function noSowingLeftLine(shutDaysAgo: number): string {
  return `Past its sowing window. It shut ${String(shutDaysAgo)} days ago and this crop has no second sowing.`;
}

export function tooShallowForItLine(needs: string, has: string): string {
  return `Not deep enough. It wants ${needs} of soil and this one is ${has}.`;
}

export function barelyTooShallowLine(needs: string): string {
  return `Not deep enough. It wants ${needs} of soil, and this one is just short of that.`;
}

export function notEnoughSunLine(needs: number, has: number): string {
  return `Not enough sun. It wants ${String(needs)} hours of sun a day and this one is reckoned at ${String(has)}.`;
}

export function wrongContainerLine(kind: string): string {
  return `Wrong container. It cannot be grown in ${kind}.`;
}

export function wrongFillLine(kind: string): string {
  return `Wrong fill. It does not grow in what you have said is in ${kind}.`;
}

export function notIndoorsLine(): string {
  return 'It needs to be outside. Nothing indoors gives it the light it wants.';
}

export function sownOutdoorsOnlyLine(): string {
  return 'Sown outdoors only. The seed goes straight into the ground where it grows, and this space is under cover.';
}

export function neverReachesTheGroundLine(): string {
  return 'No way to plant it out. It has to be started under cover and moved outside, and I have nothing I would stand behind on how to make that move.';
}

export function underCoverWindowShutLine(shutDaysAgo: number): string {
  return `Its window under cover has shut. That is the only way to start it here, and it closed ${String(shutDaysAgo)} days ago.`;
}

export function noSowingToStandBehindLine(): string {
  return 'No sowing time I would stand behind. Nothing I have read about this one is firm enough to plan a sowing from.';
}

export const CONTAINER_CHOICE_LABEL = {
  container: 'Pots, tubs or trays',
  plot: 'Ground or a raised bed',
} as const;

export const MATERIAL_LABEL: Readonly<Record<MaterialAnswer, string>> = {
  terracotta: 'Terracotta or clay',
  plastic: 'Plastic',
  wood: 'Wood',
  fabric: 'Fabric',
  metal: 'Metal',
  not_said: 'I would rather not say',
};

export const CONTAINER_PLURAL = {
  container: 'containers',
  plot: 'plots',
} as const;

export const A_CONTAINER = 'container';

export const CONTAINER_SINGULAR = {
  container: 'container',
  plot: 'plot',
} as const;

export const UNDER = 'Under';

export const LONGER_THAN = 'Longer than';

export const WIDER_THAN = 'Wider than';

export const DEEPER_THAN = 'Deeper than';

export const BAND_JOINER = 'to';

export const NEAR_ENOUGH_ON_A_BRIGHT_DAY =
  'Near enough on a bright day. If you have not watched it, say so and I will not guess.';

export const SUN_HOURS_LABEL: Readonly<Record<SunHoursAnswer, string>> = {
  under_4h: `Less than ${String(SUN_BOUNDARY.few)} hours`,
  '4h_to_6h': `${String(SUN_BOUNDARY.few)} to ${String(SUN_BOUNDARY.most)} hours`,
  '6h_to_8h': `${String(SUN_BOUNDARY.most)} to ${String(SUN_BOUNDARY.all)} hours`,
  over_8h: `${String(SUN_BOUNDARY.all)} hours or more`,
  not_sure: 'I have not watched it',
};

export const BESIDE_LABEL = {
  open: 'Nothing, it is open on all sides',
  one_side: 'Something on one side',
  two_or_more: 'Something on two or more sides',
  not_sure: 'I am not sure',
} as const;

export const ABOVE_LABEL = {
  open_sky: 'Open sky',
  tree: 'Under a tree',
  roof: 'Under a roof or balcony',
  one_end: 'Partly, at one end',
} as const;

export const BEARING_WORD = {
  north: 'north',
  east: 'east',
  south: 'south',
  west: 'west',
} as const;

export const GREENHOUSE_STRUCTURE_QUESTION = 'What kind of greenhouse is it?';
export const GREENHOUSE_STRUCTURE_BODY =
  'How it is built decides how fast it warms up and how much of that heat it keeps overnight.';

export const GREENHOUSE_STRUCTURE_LABEL = {
  freestanding_glass: 'Glass, standing on its own',
  freestanding_polycarbonate: 'Plastic sheet, standing on its own',
  polytunnel: 'A polytunnel',
  lean_to: 'Built against a house wall',
  cold_frame: 'A cold frame with a lid',
  window_greenhouse: 'A small box on a window',
} as const;

export const SHADED_FROM_OUTSIDE = 'Is anything shading it from outside?';
export const SHADED_FROM_OUTSIDE_BODY =
  'A wall, a fence or a tree outside the glass takes hours off the day inside it.';

export const SPACE_NOUN = 'space';

export function askWhatYouCall(noun: string): string {
  return `What do you call this ${noun}?`;
}

export const WHAT_DO_YOU_CALL_THIS_SPACE = askWhatYouCall(SPACE_NOUN);

export const ADD_THIS_SPACE = 'Add this space';

export const ADDING_THIS_SPACE = 'Adding it...';

export const PLANTING_IT = 'Planting it...';

export function planMovedLine(moved: number, added: WireReplanAdded): string {
  const jobs = moved === 1 ? 'one job' : `${countWord(moved)} jobs`;
  const thing = added.count === 1 ? ADDED_NOUN[added.noun] : `${ADDED_NOUN[added.noun]}s`;
  return `I have moved ${jobs} to fit your new ${thing} in. Your week is shared across the whole garden.`;
}

const ADDED_NOUN: Readonly<Record<WireReplanAdded['noun'], string>> = {
  space: 'space',
  plant: 'plant',
};

export const THIS_ONE_STAYS = 'This one stays as you set it.';

export function howShouldIStartIt(crop: string): string {
  return `How should I start the ${crop}?`;
}

export const STARTING_ROUTE_LABEL = {
  under_cover: 'Start it in a tray',
  where_it_grows: 'Sow it where it will grow',
  bought_plants: 'Buy it as a young plant',
} as const;

const STARTING_ROUTE_CLAUSE = {
  under_cover: 'start it in a tray',
  where_it_grows: 'sow it where it will grow',
  bought_plants: 'buy it as a young plant',
} as const;

export const STARTING_ROUTE_MEANING = {
  under_cover:
    'Sown in a tray somewhere sheltered, hardened off over a fortnight, then planted out.',
  where_it_grows: 'Sown straight into the bed, pot or bag it will grow in.',
  bought_plants: 'A young plant somebody else raised, brought home and planted out.',
} as const;

function iWould(clause: string): string {
  return `I would ${clause}.`;
}

export function iWouldStartIt(route: keyof typeof STARTING_ROUTE_CLAUSE): string {
  return iWould(STARTING_ROUTE_CLAUSE[route]);
}

export function thatStartsItSooner(on: string, instead: string): string {
  return `That gets it going on ${on} rather than ${instead}.`;
}

export const BOTH_START_ON_THE_SAME_DAY =
  'Both start on the same day, and this way is one job rather than three.';

export const THE_ONLY_SOWING_IT_TAKES = 'It is the only sowing this crop takes here.';

export function noSowingLeftAfter(on: string): string {
  return `There is no sowing of it left here this year; the last one closed on ${on}.`;
}

export const NO_SOWING_LEFT_AT_ALL = 'There is no sowing of it left here this year.';

export const THE_GROUND_IS_NOT_WARM_ENOUGH_YET =
  'The ground is not warm enough for it today, so I would hold the seed until it is.';

export const STARTING_ROUTE_REFUSED = {
  not_a_way_this_crop_starts: 'This is not how this crop is grown.',
  figures_are_missing: 'I do not know enough about this crop to plan it that way.',
  window_has_shut: 'The last day for it here this year has gone.',
  no_final_position_here: 'Nothing here is somewhere it could grow to full size.',
  never_reaches_the_ground: 'I have no way to get it from a tray into the ground here.',
  no_plants_to_buy: 'I cannot work out when the plants would need to be home.',
} as const;

export const WHICHEVER_YOU_PICK =
  'This is my suggestion. Whichever you pick, I will plan the whole way through it.';

export const NO_RECORD_FOR_THAT_CROP_HEADING = 'I have lost track of that crop';
export const NO_RECORD_FOR_THAT_CROP_SENTENCE =
  'I do not have a record for one of the crops on your list, so I cannot say how to start it.';
