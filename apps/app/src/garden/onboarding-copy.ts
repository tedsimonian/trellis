import {
  formatMeasurement,
  planterAcrossCm,
  type ContainerType,
  type Exposure,
  type PlanterSize,
  type TimeUnit,
  type UnitPreferences,
} from '@trellis/domain';

import { sentenceCase } from '../model/words';
import type { WireReplanAdded } from '../generated/seeded-season';

import { SUN_BOUNDARY, type GrowLightAnswer, type SunHoursAnswer } from '../model/answers';
import type { CatalogueFilter, CropStatus, GrowingCondition } from './verdicts';

export function stepCount(step: number, total: number): string {
  return `${String(step)} of ${String(total)}`;
}

export const WHERE_IS_YOUR_GARDEN = 'Where is your garden?';

export const WHY_PLACE = 'I use it to find your frost dates.';

export const WRONG_PLACE = 'Wrong place? Change it';

export const WHERE_DO_YOU_LIVE = 'Where do you live?';

export const WHY_LOCATION = 'Your location tells me your frost dates and what grows well near you.';

export const LOCATION_PROMISE =
  'I check it once, when you tap the button. I never track where you go.';

export const USE_MY_LOCATION = 'Use my location';

export const TYPE_A_POSTCODE = 'Type your town or ZIP code';

export const FINDING_YOU = 'Finding you…';

export const WHICH_TOWN = 'Which town are you in?';

export const WHICH_TOWN_BODY = 'Your town or ZIP code is enough to find your frost dates.';

export const TOWN_FIELD_LABEL = 'Town or ZIP code';

export const FIND_THIS_PLACE = 'Search';

export const LOOKING = 'Searching…';

export const NO_SUCH_PLACE = "Couldn't find that place. Try a nearby town.";

export const COULD_NOT_LOOK = "Couldn't search right now. Check your connection and try again.";

export const PLACE_NOT_COVERED =
  "Trellis doesn't cover this place yet. It plans for gardens in the northern hemisphere with a frost season.";

export const COULD_NOT_PLACE_YOU = "Couldn't find your location";

export const COULD_NOT_PLANT_YOUR_GARDEN = "Couldn't save your garden";

export const COULD_NOT_ADD_THIS_SPACE = "Couldn't add this space";

export const COULD_NOT_PLANT_THAT = "Couldn't add that plant";

export const COULD_NOT_FINISH = 'Nothing is lost. Check your connection and try again.';

export const LOCATION_REFUSED =
  'No problem. Type your town instead. Your frost dates will be the same.';

export const LOCATION_FAILED = "Couldn't get your location. Type your town instead.";

export const NO_PLACE_HEADING = 'I need your location first';

export const NO_PLACE_SENTENCE =
  'Your frost dates depend on where you live. Add your town to continue.';

export const TELL_ME_THE_TOWN = 'Add your town';

export const NOT_ENOUGH_YET_HEADING = 'I need one more answer';

export const NOT_ENOUGH_YET_SENTENCE =
  'Go back a step and finish the questions about this space. Then I can suggest plants.';

export function frostDatesLine(lastFrost: string, firstFrost: string): string {
  return `Last spring frost: about ${lastFrost}. First fall frost: about ${firstFrost}.`;
}

export function seasonLengthLine(days: number): string {
  return `That gives you ${String(days)} growing days.`;
}

export const NEXT = 'Next';
export const DONE = 'Done';

export const WHERE_IT_GROWS = 'Where will it grow?';

export const START_WITH_ONE = 'Pick one for now. You can add more spaces later.';

export const WHAT_TO_GROW = 'What do you want to grow?';

export const PURPOSE_LABEL = {
  food: 'Food',
  flowers: 'Flowers',
  both: 'Both',
} as const;

export const OUTDOORS = 'Outdoors';
export const INDOORS = 'Indoors';
export const GREENHOUSE = 'Greenhouse';

export const WHAT_IT_GROWS_IN = 'What will it grow in?';

export const WHAT_IT_SITS_IN = 'A pot, tub or tray, or a bed in the ground.';

export const WHAT_IS_IT_MOST_LIKE = 'What type is it?';

export const HOW_MANY = 'How many';
export const HOW_BIG_IS_IT = 'How big is it?';
export const ACROSS_THE_TOP = 'Across the top. A rough guess is fine.';

export const SOIL_DEPTH = 'Soil depth';

export const SKIP_THIS_FOR_NOW = 'Skip';

export const QUESTION_LABEL = [
  'what and how many',
  'how big',
  'how much sun',
  'what is beside it',
  'what is above it',
  'what is in it',
] as const;

export const IS_THERE_SOIL_IN_IT_ALREADY = 'Is there soil in it already?';

export const IF_IT_NEEDS_FILLING = "If it needs filling, I'll add that as a task before you sow.";

export const ALREADY_FILLED_LABEL = {
  yes: "Yes, it's ready to plant",
  no: 'No, I need to fill it',
} as const;

export const IS_ANYTHING_GROWING_IN_IT = 'Is anything growing in it?';

export const IF_SOMETHING_IS_GROWING = "If so, tell me what, and I won't ask you to sow it.";

export const ALREADY_GROWING_LABEL = {
  yes: 'Yes, something is in it',
  no: "No, it's empty",
} as const;

export const WHAT_IS_GROWING_IN_IT = "What's growing in it?";

export const NAME_WHAT_IS_ALREADY_THERE = "Pick each plant that's already growing.";

export const IT_IS_GROWING_HERE = 'Growing here';

export const ALREADY_NAMED = 'Added';

export const IT_IS_NOT_IN_HERE = 'Not here';

export const NEAR_ENOUGH_IS_FINE = 'A rough guess is fine.';

export const ANYTHING_TALL_BESIDE_IT = 'Is anything tall right next to it?';
export const ANYTHING_TALL_BODY =
  'A fence, a wall or a hedge on the sunny side takes hours off the day.';

export const ANYTHING_OVER_THE_TOP = 'Is anything above it?';
export const ANYTHING_OVER_BODY = 'Look straight up from where the plants will be.';

export const CHANGE_SOMETHING = 'Edit answers';

export const MY_GARDEN = 'My garden';

export const WHAT_WILL_THEY_GROW_IN = 'What will they grow in?';

export const FILLED_IN_FROM_YOUR_PICKS =
  'I picked these to suit your plants. Tap one to change it.';

export const DONE_WITH_IT = 'Done';

export const WHAT_IS_IT = 'What is it?';

export const HOW_BIG_IS_EACH_ONE = 'How big is each one?';

export const NAME_ROW_LABEL = 'Name';

export const KIND_CHOICE_LABEL = {
  container: 'Planters',
  plot: 'A bed',
} as const;

export function containerRowTitle(count: number, noun: string, size: PlanterSize | null): string {
  const counted = `${String(count)} ${noun}`;
  return size === null ? counted : `${counted} · ${PLANTER_SIZE_NAME[size]}`;
}

export function containerRowDetail(
  deep: string | null,
  plants: readonly { readonly name: string; readonly count: number }[],
): string {
  const grown = plants.map((plant) => `${sentenceCase(plant.name)} ${String(plant.count)}`);
  return [...(deep === null ? [] : [deep]), grown.join(', ')].join(' · ');
}

export function deepLine(depth: string): string {
  return `${depth} deep`;
}

export function planterAcrossNote(size: PlanterSize, units: UnitPreferences): string {
  return `${PLANTER_SIZE_NAME[size]} is about ${formatMeasurement(
    { value: planterAcrossCm(size), unit: 'cm' },
    units,
  )} across.`;
}

export function aboutDeep(depth: string): string {
  return `about ${depth} deep`;
}

export const CONTAINER_ROW_LABEL = {
  kind: 'What it is',
  type: 'Most like',
  planterSize: 'How big',
  depthBandId: 'Soil depth',
  lengthBandId: 'Length',
  widthBandId: 'Width',
  alreadyFilled: 'Soil in it already',
} as const;

export const SOME_WILL_STRUGGLE_NOW = "Some plants won't do well in this";

export const SOME_WILL_STRUGGLE_BODY =
  'Change the container above, or go back and pick different plants.';

export const GO_BACK_TO_THE_PLANTS = 'Change plants';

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

export const TIME_YOU_HAVE = 'Your time';

export const TIME_BODY = 'I use this to decide how many tasks you get each week.';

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

export const SHORTLIST_BODY: AroundTheTown = {
  before: 'Plants for ',
  after: '. Add the ones you want.',
};

export const ANY_TIME_SHORTLIST_BODY: Readonly<Record<'indoor' | 'greenhouse', AroundTheTown>> = {
  indoor: {
    before: 'Plants for ',
    after: '. Indoors, you can start them any time. Add the ones you want.',
  },
  greenhouse: {
    before: 'Plants for ',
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
export const SPAN_END_LEGEND = 'First fall frost';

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

export const PLANT_NOTHING_YET = 'Add at least one plant to continue';

export const PLANT_NONE_OF_THESE = 'Pick a plant that fits this space';

export const PLANTING_YOUR_GARDEN = 'Saving…';

export const SEE_EVERYTHING_ELSE = 'See all plants';

export const NO_ROOM_ANYWHERE = 'No room left here. You can plant here anyway.';

export function pickedAnd(count: number, action: string): string {
  return count === 0 ? action : `${String(count)} picked · ${action}`;
}

export const NOTHING_SUITS_YET = 'No suggestions yet';

export const NOTHING_SUITS_BODY =
  'Nothing fits this space yet. You can still pick from all plants.';

export const NOTHING_LEFT_TO_SOW = 'Nothing left to sow this year.';

export const NO_FLOWERS_FIT = 'No flowers fit this space';

export const NO_FLOWERS_FIT_BODY = 'Food crops do.';

export const NO_FOOD_FITS = 'No food crops fit this space';

export const NO_FOOD_FITS_BODY = 'Flowers do.';

export const TOO_LATE_FOR_FLOWERS = 'Too late to sow flowers this year';

export const TOO_LATE_FOR_FLOWERS_BODY = 'Food crops still fit.';

export const TOO_LATE_FOR_FOOD = 'Too late to sow food crops this year';

export const TOO_LATE_FOR_FOOD_BODY = 'Flowers still fit.';

export const CHANGE_YOUR_ANSWER = 'Go back to change your answer.';

export const NOT_ENOUGH_SUN_FOR_ANY = 'Not much sun here';

export const NOT_ENOUGH_SUN_FOR_ANY_BODY =
  'Every plant I know needs more sun than this space gets. You can still pick any plant.';

export const NOT_ENOUGH_LIGHT_FOR_ANY = 'Not enough light here';

export const NOT_ENOUGH_LIGHT_FOR_ANY_BODY =
  'Every plant I know needs a grow light to grow well indoors. You can still pick any plant.';

export const HERBS_FOR_A_WINDOW = 'Herbs may struggle here';

export const HERBS_FOR_A_WINDOW_BODY =
  'A window gives them less light than a grow light. They may struggle, but you can still pick them.';

export function nothingLeftToSowBody(frost: string): string {
  return `It's late in the year. Nothing sown today would be ready before your first frost, around ${frost}. You can still pick any plant.`;
}

export const FITS_YOUR_SEASON = 'Good fit';
export const WILL_STRUGGLE_HERE = 'May struggle';

export function groupHeading(label: string, count: number): string {
  return `${label} · ${String(count)}`;
}

export const CANNOT_PLAN_THIS_ONE = "I can't plan this plant";

export const SEARCH_PLANTS = 'Search plants';

export const SEARCH_PLANTS_PLACEHOLDER = 'Type a plant name';

export const FILTER_LABEL: Readonly<Record<CatalogueFilter, string>> = {
  everything: 'All',
  fits_here: 'Good fit',
  will_struggle: 'May struggle',
  cannot_grow_here: "Won't grow here",
};

export const STATUS_LABEL: Readonly<Record<CropStatus, string>> = {
  fits_here: '',
  will_struggle: 'May struggle',
  cannot_grow_here: "Won't grow here",
};

const CANNOT_PLAN_YET = "Can't plan this yet";

export function verdictLine(
  status: CropStatus,
  problem: string | null,
  lacksSowingDates = false,
): string {
  const label = lacksSowingDates ? CANNOT_PLAN_YET : STATUS_LABEL[status];
  return problem === null || label === '' ? label : `${label} · ${problem}`;
}

export const CONDITION_LABEL: Readonly<Record<Exclude<GrowingCondition, 'space_type'>, string>> = {
  season_length: 'Time before frost',
  starting_route: 'How you start it',
  container_kind: 'Planter or bed',
  rooting_depth: 'Soil depth',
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
  return `No plants match "${search.trim()}".`;
}

const DAYS_IN_A_WEEK = 7;

export function maturityClause(low: number, high: number, fromTransplant: boolean): string {
  const after = fromTransplant ? 'transplanting' : 'sowing';
  if (low === high && low % DAYS_IN_A_WEEK === 0) {
    const weeks = low / DAYS_IN_A_WEEK;
    return `Ready to pick ${String(weeks)} ${weeks === 1 ? 'week' : 'weeks'} after ${after}`;
  }
  const figure = low === high ? String(low) : `${String(low)}–${String(high)}`;
  return `Ready to pick ${figure} days after ${after}`;
}

export const DISTINGUISHING_CLAUSE = {
  hardy: 'it can handle a cold night',

  sunniest: 'it needs bright light',

  succession: "there's still time to sow a second batch",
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
  return `Not suggested because the ${taken} is a similar plant.`;
}

export function plantListReason(
  maturity: string,
  leftOff: string,
  sownWhen: string | null,
): string {
  const reason = `${maturity}. ${leftOff}`;
  return sownWhen === null ? reason : `${reason} ${sownWhen}`;
}

export function notChosenLine(chosen: 'food' | 'flowers'): string {
  return `Not suggested: you chose ${chosen}.`;
}

export function shortlistFullLine(size: number): string {
  return `Not suggested. Your time fits ${String(size)} plants, and those ${String(size)} suit you better.`;
}

export function runsPastSeasonLine(needs: number, has: number): string {
  return `Season too short. It needs ${String(needs)} warm days, and you have ${String(has)} before the first frost.`;
}

export function tooLateThisYearLine(needs: number, left: number): string {
  return `Too late to start this year. It needs ${String(needs)} days from sowing, and you have ${String(left)} before the first frost.`;
}

export function noSowingLeftLine(shutDaysAgo: number): string {
  return `Too late to sow. The last day was ${String(shutDaysAgo)} days ago.`;
}

export function tooShallowForItLine(needs: string, has: string): string {
  return `Not deep enough. It needs ${needs} of soil, and this one has ${has}.`;
}

export function barelyTooShallowLine(needs: string): string {
  return `Not deep enough. It needs ${needs} of soil, and this one is just short of that.`;
}

export function notEnoughSunLine(needs: number, has: number): string {
  return `Not enough sun. It needs ${String(needs)} hours a day, and this spot gets about ${String(has)}.`;
}

export function wrongContainerLine(kind: string): string {
  return `Can't grow in ${kind}.`;
}

export function wrongFillLine(kind: string): string {
  return `Wrong soil. It won't grow in the soil you said is in ${kind}.`;
}

export function needsAGrowLightLine(): string {
  return 'Needs a grow light. A window alone may not give it enough light.';
}

export function notIndoorsLine(): string {
  return "Needs to grow outside. It won't get enough light indoors.";
}

export function sownOutdoorsOnlyLine(): string {
  return "Needs to be sown outdoors. It can't be started from seed in this space.";
}

export function neverReachesTheGroundLine(): string {
  return "I can't plan this plant. It must start indoors and move outside, and I don't have reliable advice for that step.";
}

export function underCoverWindowShutLine(shutDaysAgo: number): string {
  return `Too late to start indoors. The last day was ${String(shutDaysAgo)} days ago.`;
}

export function noSowingToStandBehindLine(): string {
  return "I don't have reliable sowing dates for it.";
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
  not_sure: 'Not sure',
};

export const DO_YOU_HAVE_A_GROW_LIGHT = 'Do you have a grow light?';

export const WHAT_A_GROW_LIGHT_IS =
  'A lamp made for growing plants. Most plants need one to grow well indoors.';

export const GROW_LIGHT_LABEL: Readonly<Record<GrowLightAnswer, string>> = {
  yes: 'Yes, I have one',
  no: "No, I don't",
};

export const BESIDE_LABEL = {
  open: "Nothing, it's open on all sides",
  one_side: 'Something on one side',
  two_or_more: 'Something on two or more sides',
  not_sure: 'Not sure',
} as const;

export const ABOVE_LABEL = {
  open_sky: 'Open sky',
  tree: 'Under a tree',
  roof: 'Under a roof or balcony',
  one_end: 'Partly, at one end',
} as const;

export const GREENHOUSE_STRUCTURE_QUESTION = 'What kind of greenhouse is it?';
export const GREENHOUSE_STRUCTURE_BODY =
  'This changes how warm it gets by day and how much heat it keeps at night.';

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
  freestanding_glass: 'Glass, freestanding',
  freestanding_polycarbonate: 'Plastic panels, freestanding',
  polytunnel: 'A hoop house',
  lean_to: 'Built against a house wall',
  cold_frame: 'A cold frame with a lid',
  window_greenhouse: 'A mini greenhouse on a windowsill',
} as const;

export const SHADED_FROM_OUTSIDE = 'Is anything shading it from outside?';
export const SHADED_FROM_OUTSIDE_BODY =
  'A wall, a fence or a tree outside the glass takes hours off the day inside it.';

export const SPACE_NOUN = 'space';

export function askWhatYouCall(noun: string): string {
  return `Name this ${noun}`;
}

export const WHAT_DO_YOU_CALL_THIS_SPACE = askWhatYouCall(SPACE_NOUN);

export const NAME_SHOWS_IN_YOUR_GARDEN = 'You will see this name in your garden.';

export const ADD_THIS_SPACE = 'Add this space';

export const ADDING_THIS_SPACE = 'Adding…';

export const PLANTING_IT = 'Adding…';

export function planMovedLine(moved: number, added: WireReplanAdded): string {
  const tasks = moved === 1 ? '1 task' : `${String(moved)} tasks`;
  const thing = added.count === 1 ? ADDED_NOUN[added.noun] : `${ADDED_NOUN[added.noun]}s`;
  return `I moved ${tasks} to make room for your new ${thing}. Your weekly time covers your whole garden.`;
}

const ADDED_NOUN: Readonly<Record<WireReplanAdded['noun'], string>> = {
  space: 'space',
  plant: 'plant',
};

export function howShouldIStartIt(plant: string): string {
  return `How do you want to start the ${plant}?`;
}

export const HOW_TO_START_EACH_PLANT = 'How to start each plant';

export const CHOSEN_FOR_YOU =
  "I picked the easiest way. Tap a plant to change it, or if it's already growing.";

export const TAP_THE_WAY_YOU_WANT = 'Tap the way you want to start it.';

export const STARTING_ROUTE_LABEL = {
  where_it_grows: 'Sow seeds where it will grow',
  under_cover: 'Start seeds indoors in a tray',
  bought_plants: 'Buy a young plant',
} as const;

export const IT_IS_ALREADY_GROWING = 'It is already growing';

export const HOW_FAR_ALONG = 'How far along is it?';

export const HOW_FAR_ALONG_SHORT = 'How far along?';

export function alreadyGrowingAt(along: string): string {
  return `Already growing · ${along}`;
}

export const HOW_FAR_ALONG_EACH = 'How far along is each one?';

export const TELL_ME_HOW_FAR_ALONG = "I'll plan from where each one is now.";

export const ALONG_LABEL = {
  small: 'Small plant',
  flowering: 'Flowering',
  fruiting: 'Fruiting',
  ready: 'Ready to pick',
} as const;

export function thatStartsItSooner(inATray: boolean, on: string, instead: string): string {
  const way = inATray ? 'Starting in a tray' : 'Sowing where it will grow';
  return `${way} lets you begin on ${on} instead of ${instead}.`;
}

export const BOTH_START_ON_THE_SAME_DAY =
  'Sowing where it will grow starts on the same day, with less work.';

export const THE_ONLY_WAY_FROM_SEED = 'This is the only way to grow it from seed here.';

export function noSowingLeftAfter(on: string): string {
  return `It's too late to sow it this year. The last day was ${on}.`;
}

export const NO_SOWING_LEFT_AT_ALL = "It's too late to sow it here this year.";

export const THE_GROUND_IS_NOT_WARM_ENOUGH_YET = 'The soil is too cold to sow it today.';

export const NO_RECORD_FOR_THAT_CROP_HEADING = 'Plant details missing';
export const NO_RECORD_FOR_THAT_CROP_SENTENCE =
  "I can't find the details for one of your plants. Remove it, or try again after an app update.";

const NOTHING_YET = 'Nothing yet';

export function gardenSoFar(parts: readonly string[]): string {
  return parts.length === 0 ? NOTHING_YET : parts.join(' · ');
}

export const PLANTER_SIZE_NAME: Readonly<Record<PlanterSize, string>> = {
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
};

export function planterSizeLabel(size: PlanterSize, units: UnitPreferences): string {
  return `${PLANTER_SIZE_NAME[size]}, about ${formatMeasurement(
    { value: planterAcrossCm(size), unit: 'cm' },
    units,
  )} across`;
}

export function orBigger(size: string): string {
  return `${size} planter or bigger`;
}
