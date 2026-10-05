import type { ContainerType, Exposure, TimeUnit } from '@trellis/domain';

import { countWordCapitalised } from '../day/copy';
import { andList, sentenceCase } from '../model/words';
import type { WireReplanAdded } from '../generated/seeded-season';

import {
  SUN_BOUNDARY,
  type GrowLightAnswer,
  type MaterialAnswer,
  type SunHoursAnswer,
  type WindowAnswer,
} from '../model/answers';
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

export const NO_SUCH_PLACE = "Couldn't find that place. Try the nearest town.";

export const COULD_NOT_LOOK = "Couldn't reach the map. Check your connection and try again.";

export const PLACE_NOT_COVERED =
  'Trellis does not cover this place yet. It plans for gardens in the northern hemisphere with a frost season.';

export const COULD_NOT_PLACE_YOU = "Couldn't find where you are";

export const COULD_NOT_PLANT_YOUR_GARDEN = "Couldn't save your garden";

export const COULD_NOT_ADD_THIS_SPACE = "Couldn't add this space";

export const COULD_NOT_PLANT_THAT = "Couldn't add that plant";

export const COULD_NOT_FINISH = 'Nothing is lost. Check your connection and try again.';

export const LOCATION_REFUSED =
  'No location, then. Tell me the town instead and you lose nothing: the frost dates come out the same either way.';

export const LOCATION_FAILED = "Couldn't get your location. Enter your town instead.";

export const NO_PLACE_HEADING = 'I do not know where you are yet';

export const NO_PLACE_SENTENCE =
  'Your frost dates come from where you live, and I have not got a place to read them off. Tell me the town and nothing else changes.';

export const TELL_ME_THE_TOWN = 'Tell me the town';

export const NOT_ENOUGH_YET_HEADING = "I can't narrow this down yet";

export const NOT_ENOUGH_YET_SENTENCE =
  'I am missing something about the bed itself, so anything I offered would be a guess. Go back a step and I will ask again.';

export const FOUND_YOU = 'Found you';

export function frostDatesLine(lastFrost: string, firstFrost: string): string {
  return `Your last frost is ${lastFrost} and your first is ${firstFrost}.`;
}

export function seasonLengthLine(days: number): string {
  return `That is ${String(days)} days of growing season.`;
}

export const WRONG_CITY = 'Wrong city? Choose another';

export const NEXT = 'Next';
export const DONE = 'Done';

export const WHERE_IT_GROWS = 'Where it grows';

export const START_WITH_ONE = 'You can add more later. Start with one.';

export const OUTDOORS = 'Outdoors';
export const INDOORS = 'Indoors';
export const GREENHOUSE = 'Greenhouse';

export function questionCount(question: number, total: number): string {
  return `${String(question)} of ${String(total)}`;
}

export const WHAT_IT_GROWS_IN = 'What it grows in';

export const WHAT_IT_SITS_IN = 'Anything the plant sits in, or ground it goes into.';

export const WHAT_IS_IT_MOST_LIKE = 'What is it most like?';

export const WHAT_IS_IT_MADE_OF = 'What is it made of?';

export const NO_NEED_TO_BE_SURE =
  'If they are not all the same, say what most of them are. Say nothing if you would rather not.';

export const HOW_MANY = 'How many';

export const SOIL_DEPTH = 'Soil depth';

export const SKIP_THIS_FOR_NOW = 'Skip this for now';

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

export const MY_GARDEN = 'My garden';

export const WHERE_YOUR_PLANTS_WILL_GROW = 'Where your plants will grow';

export const FILLED_IN_FROM_YOUR_PICKS =
  'Filled in from the plants you picked. Tap what they grow in to change it or say more.';

export const WHAT_THEY_GROW_IN = 'What they grow in';

export const SAY_MORE_ABOUT_IT = 'Change it or say more';

export const DONE_WITH_IT = 'Done with this one';

export function plantTotalHeading(name: string, total: number): string {
  return `${sentenceCase(name)} · ${String(total)} ${total === 1 ? 'plant' : 'plants'}`;
}

export function plantPlaceLine(
  count: number,
  noun: string,
  oneInEach: boolean,
  sharedWith: readonly string[],
): string {
  const each = oneInEach ? ', one in each' : '';
  const shared = sharedWith.length === 0 ? '' : `, shared with ${andList(sharedWith)}`;
  return `${String(count)} in the ${noun}${each}${shared}`;
}

export function aboutDeep(depth: string): string {
  return `about ${depth} deep`;
}

export function containerSentence(count: number, noun: string, said: readonly string[]): string {
  return `${[containerPhrase(count, noun), ...said].join(', ')}.`;
}

export const CONTAINER_ROW_LABEL = {
  kind: 'What it is',
  type: 'Most like',
  material: 'Made of',
  depthBandId: 'Depth',
  lengthBandId: 'Length',
  widthBandId: 'Width',
  alreadyFilled: 'Soil in it already',
} as const;

export const KEEP_WHAT_IS_THERE = 'Close and keep what is there';

export const SOME_WILL_STRUGGLE_NOW = 'Some of these will struggle in that';

export const SOME_WILL_STRUGGLE_BODY =
  'Describe the container first. Change it above, or go back and change the plants.';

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

export const TIME_BODY = 'I use this to set how many tasks you get each week.';

export const TIME_NOTE = 'Ten minutes a week is enough to grow something.';

export const PLANTS = 'Plants';

export const GOOD_TO_PLANT_NOW = 'Good to plant now';

export function goodToPlantFrom(month: string | null): string {
  return month === null ? 'Good to plant here' : `Good to plant from ${month}`;
}

export const ALL_PLANTS_BODY = 'Everything I know about. Add the ones you want.';

export interface AroundTheTown {
  readonly before: string;
  readonly after: string;
}

export function shortlistBody(month: string | null): AroundTheTown {
  const starting = month === null ? '' : `, starting in ${month}`;
  return { before: 'Suggested plants for ', after: `${starting}. Add the ones you want.` };
}

export const ANY_TIME_SHORTLIST_BODY: Readonly<Record<'indoor' | 'greenhouse', AroundTheTown>> = {
  indoor: {
    before: 'Suggested plants for ',
    after: '. Indoors, you can start them any time. Add the ones you want.',
  },
  greenhouse: {
    before: 'Suggested plants for ',
    after: '. In a heated greenhouse, you can start them any time. Add the ones you want.',
  },
};

export const PLAN_FOR_SPRING = 'Plan for spring';

export function planForSpringBody(month: string | null): AroundTheTown {
  const starting = month === null ? '' : `, starting in ${month}`;
  return {
    before: 'The growing season in ',
    after: ` is over for this year. I'll plan for spring${starting}. Add the plants you want.`,
  };
}

export const SPAN_CAPTION = 'When it grows';
export const SPAN_START_LEGEND = 'Last spring frost';
export const SPAN_END_LEGEND = 'First autumn frost';

export function addPlantLabel(name: string): string {
  return `Add ${name}`;
}

export function removePlantLabel(name: string): string {
  return `Remove ${name}`;
}

export function plantLabel(count: number): string {
  return count === 1 ? 'Add plant' : 'Add plants';
}

export const START_GROWING = 'Start growing';

export const PLANT_NOTHING_YET = 'Add at least one to carry on';

export const PLANT_NONE_OF_THESE = 'Add one this bed can hold';

export const PLANTING_YOUR_GARDEN = 'Planting it...';

export const SEE_EVERYTHING_ELSE = 'See all plants';

export const NO_ROOM_ANYWHERE = 'No room left here. You can plant here anyway.';

export function pickedAnd(count: number, action: string): string {
  return count === 0 ? action : `${String(count)} picked · ${action}`;
}

export const NOTHING_SUITS_YET = 'Nothing to suggest yet';

export const NOTHING_SUITS_BODY = 'Based on this garden, I have nothing to recommend yet.';

export const NOTHING_LEFT_TO_SOW = 'Nothing left to sow this year.';

export const NOT_ENOUGH_SUN_FOR_ANY = 'Not enough sun here';

export const NOT_ENOUGH_SUN_FOR_ANY_BODY =
  'Every plant I know wants more sun than you said this space gets. Every plant is still open to you.';

export const NOT_ENOUGH_LIGHT_FOR_ANY = 'Not enough light here';

export const NOT_ENOUGH_LIGHT_FOR_ANY_BODY =
  'Every plant I know needs a grow light to grow well indoors. Every plant is still open to you.';

export function nothingLeftToSowBody(frost: string): string {
  return `Sown today, nothing that suits this bed would be ready before your first frost around ${frost}. Every plant is still open to you.`;
}

export const FITS_YOUR_SEASON = 'Fits your season';
export const WILL_STRUGGLE_HERE = 'Will struggle here';

export function groupHeading(label: string, count: number): string {
  return `${label} · ${String(count)}`;
}

export const CANNOT_PLAN_THIS_ONE = "I can't plan this one";

export const SEARCH_PLANTS = 'Search plants';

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

export function verdictLine(status: CropStatus, problem: string | null): string {
  return problem === null ? STATUS_LABEL[status] : `${STATUS_LABEL[status]} · ${problem}`;
}

export const CONDITION_LABEL: Readonly<Record<Exclude<GrowingCondition, 'space_type'>, string>> = {
  season_length: 'Time before frost',
  starting_route: 'How you start it',
  container_kind: 'Planter or bed',
  rooting_depth: 'Depth for roots',
  growing_medium: 'Soil',
  sunlight: 'Sun',
  sowing_window: 'Time to sow',
};

export const EXPOSURE_LABEL: Readonly<Record<Exposure, string>> = {
  outdoor: OUTDOORS,
  indoor: INDOORS,
  greenhouse: GREENHOUSE,
};

const INDOOR_LIGHT_LABEL = 'Light';

export function conditionLabel(condition: GrowingCondition, exposure: Exposure): string {
  if (condition === 'space_type') return EXPOSURE_LABEL[exposure];
  if (condition === 'sunlight' && exposure === 'indoor') return INDOOR_LIGHT_LABEL;
  return CONDITION_LABEL[condition];
}

export function nothingMatchedLine(search: string): string {
  return `No plant here is called ${search.trim()}. Clear the search to see them all again.`;
}

const DAYS_IN_A_WEEK = 7;

export function maturityClause(low: number, high: number, fromTransplant: boolean): string {
  if (low === high && low % DAYS_IN_A_WEEK === 0) {
    const weeks = String(low / DAYS_IN_A_WEEK);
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
  return `Left off because your week has room for ${String(size)}, and this one came after them.`;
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
  return `Wrong soil. It doesn't grow in what you said is in ${kind}.`;
}

export function needsAGrowLightLine(): string {
  return "Needs a grow light. Window light alone isn't enough for it indoors.";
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
  container: 'Planters, like pots, tubs or trays',
  plot: 'Beds, in the ground or raised',
} as const;

export const CONTAINER_TYPE_LABEL: Readonly<Record<ContainerType, string>> = {
  pot: 'A pot',
  tub: 'A tub',
  tray: 'A tray',
  grow_bag: 'A grow bag',
  ground: 'Open ground',
  raised_bed: 'A raised bed',
};

export const CONTAINER_TYPE_NOUN: Readonly<
  Record<ContainerType, { readonly one: string; readonly many: string }>
> = {
  pot: { one: 'pot', many: 'pots' },
  tub: { one: 'tub', many: 'tubs' },
  tray: { one: 'tray', many: 'trays' },
  grow_bag: { one: 'grow bag', many: 'grow bags' },
  ground: { one: 'patch of open ground', many: 'patches of open ground' },
  raised_bed: { one: 'raised bed', many: 'raised beds' },
};

export function usuallyThisDeep(type: string, from: string, to: string): string {
  return `${type} is usually ${from} ${BAND_JOINER} ${to} deep.`;
}

export const MATERIAL_LABEL: Readonly<Record<MaterialAnswer, string>> = {
  terracotta: 'Terracotta or clay',
  plastic: 'Plastic',
  wood: 'Wood',
  fabric: 'Fabric',
  metal: 'Metal',
  not_said: 'I would rather not say',
};

export const CONTAINER_PLURAL = {
  container: 'planters',
  plot: 'beds',
} as const;

export const EITHER_KIND = { one: 'container', many: 'containers' } as const;

export const CONTAINER_SINGULAR = {
  container: 'planter',
  plot: 'bed',
} as const;

export const UNDER = 'Under';

export const LONGER_THAN = 'Longer than';

export const WIDER_THAN = 'Wider than';

export const DEEPER_THAN = 'Deeper than';

export const BAND_JOINER = 'to';

export const HOURS_OF_SUN_ON_A_SUNNY_DAY =
  'How many hours of direct sun does it get on a sunny day? A guess is fine.';

export const SUN_HOURS_LABEL: Readonly<Record<SunHoursAnswer, string>> = {
  under_4h: `Less than ${String(SUN_BOUNDARY.few)} hours`,
  '4h_to_6h': `${String(SUN_BOUNDARY.few)} to ${String(SUN_BOUNDARY.most)} hours`,
  '6h_to_8h': `${String(SUN_BOUNDARY.most)} to ${String(SUN_BOUNDARY.all)} hours`,
  over_8h: `${String(SUN_BOUNDARY.all)} hours or more`,
  not_sure: "I don't know",
};

export const WHICH_WAY_THE_WINDOW_FACES = 'Which way does the window face?';

export const THE_WINDOW_IT_SITS_BY = 'The window the plants will sit by. A guess is fine.';

export const WINDOW_LABEL: Readonly<Record<WindowAnswer, string>> = {
  north: 'North',
  east: 'East',
  south: 'South',
  west: 'West',
  no_window: "There's no window",
  not_sure: "I don't know",
};

export const DO_YOU_HAVE_A_GROW_LIGHT = 'Do you have a grow light?';

export const WHAT_A_GROW_LIGHT_IS =
  'A lamp made for growing plants. Most plants need one to grow well indoors.';

export const GROW_LIGHT_LABEL: Readonly<Record<GrowLightAnswer, string>> = {
  yes: 'Yes, I have one',
  no: "No, I don't",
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

export const GREENHOUSE_HEATED_QUESTION = 'Is it heated?';
export const GREENHOUSE_HEATED_BODY =
  "If a heater keeps the frost out, I'll plan it like indoors, any time of year. If not, I'll give it about 2 more weeks at each end of the outdoor season.";

export const GREENHOUSE_HEATED_LABEL = {
  yes: "Yes, it's heated",
  no: "No, it isn't heated",
} as const;

export const THERMOMETER_QUESTION = 'Is there a thermometer in it?';
export const THERMOMETER_BODY =
  "If you can read one, I'll tell you the temperatures your plants want. If not, I won't give you numbers you can't check.";

export const THERMOMETER_LABEL = {
  yes: 'Yes, there is',
  no: "No, there isn't",
} as const;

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

export const WHY_NOTIFICATIONS = "I'll tell you when frost is coming and when a task is due.";

export const ADD_THIS_SPACE = 'Add this space';

export const ADDING_THIS_SPACE = 'Adding it...';

export const PLANTING_IT = 'Planting it...';

export function planMovedLine(moved: number, added: WireReplanAdded): string {
  const jobs = moved === 1 ? '1 job' : `${String(moved)} jobs`;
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

export const HOW_TO_START_EACH_PLANT = 'How to start each plant';

export const CHOSEN_FOR_YOU = 'I have chosen the way I would. Tap another to change it.';

export const TAP_THE_WAY_YOU_WANT = 'Tap the way you want to start it.';

export const STARTING_ROUTE_LABEL = {
  where_it_grows: 'Grow from seed',
  under_cover: 'Grow from seed in a tray',
  bought_plants: 'Buy a young plant',
} as const;

export const IT_IS_ALREADY_GROWING = 'It is already growing';

export const HOW_FAR_ALONG = 'How far along is it?';

export const HOW_FAR_ALONG_EACH = 'How far along is each one?';

export const TELL_ME_HOW_FAR_ALONG = 'I will plan from where each one is now.';

export const ALONG_LABEL = {
  small: 'Small plant',
  flowering: 'Flowering',
  fruiting: 'Fruiting',
  ready: 'Ready to pick',
} as const;

export function thatStartsItSooner(inATray: boolean, on: string, instead: string): string {
  const way = inATray ? 'A tray' : 'Sowing where it grows';
  return `${way} starts it on ${on}, not ${instead}.`;
}

export const BOTH_START_ON_THE_SAME_DAY =
  'Sowing where it grows starts the same day as a tray, with less work.';

export const THE_ONLY_WAY_FROM_SEED = 'This is the only way to grow it from seed here.';

export function noSowingLeftAfter(on: string): string {
  return `It is too late to sow it this year. The last day was ${on}.`;
}

export const NO_SOWING_LEFT_AT_ALL = 'It is too late to sow it here this year.';

export const THE_GROUND_IS_NOT_WARM_ENOUGH_YET = 'The soil is too cold to sow it today.';

export const NO_RECORD_FOR_THAT_CROP_HEADING = 'I have lost track of that crop';
export const NO_RECORD_FOR_THAT_CROP_SENTENCE =
  "I don't have a record for one of the plants on your list, so I can't say how to start it.";
