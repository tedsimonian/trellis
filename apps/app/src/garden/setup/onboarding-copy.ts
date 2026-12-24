import {
  formatMeasurement,
  planterAcrossCm,
  type ContainerForm,
  DAYS_PER_WEEK,
  type Exposure,
  type PlanterSize,
  type TimeUnit,
  type UnitPreferences,
  weeklyJobAllowance,
} from '@trellis/domain';

import type { StartingRoute } from '@trellis/task-engine';

import { andList, sentenceCase } from '../../model/words';
import type { WireReplanAdded } from '../../model/wire-season';

import {
  SUN_BOUNDARY,
  type CoveredAnswer,
  type GrowLightAnswer,
  type SunHoursAnswer,
} from '../../model/onboarding-answers';
import type { CatalogueFilter, CropStatus, GrowingCondition } from '../shortlist/verdicts';

export function stepCount(step: number, total: number): string {
  return `${String(step)} of ${String(total)}`;
}

export const APP_NAME = 'Trellis';

export const WELCOME_PROMISE = 'I tell you what to do in your garden each day.';

export const WHERE_IS_YOUR_GARDEN = 'Where is your garden?';

export const WHY_PLACE = 'I use it to find your frost dates.';

export const WRONG_PLACE = 'Wrong place? Change it';

export const LOCATION_PROMISE =
  'I check it once, when you tap the button. I never track where you go.';

export const USE_MY_LOCATION = 'Use my location';

export const FINDING_YOU = 'Finding you…';

export const FINDING_YOUR_FROST_DATES =
  'Finding your frost dates. The first time can take up to a minute.';

export const TOWN_FIELD_LABEL = 'Town or ZIP code';

const TRY_A_ZIP_CODE = 'Try a ZIP code.';

const TRY_THE_TOWN_NAME = 'Try the town name instead.';

export function tryAnotherSearch(text: string): string {
  return /\d/.test(text) ? TRY_THE_TOWN_NAME : TRY_A_ZIP_CODE;
}

export function noTownCalled(town: string): string {
  return `No town called "${town}"`;
}

export const COULD_NOT_LOOK = "Couldn't search right now. Check your connection and try again.";

export const TAP_YOUR_TOWN_AGAIN = 'Check your connection and tap your town again.';

export const TAP_USE_MY_LOCATION_AGAIN = `Check your connection and tap ${USE_MY_LOCATION} again.`;

export const COULD_NOT_GET_FROST_DATES = "Couldn't get your frost dates";

export const PLACE_NOT_COVERED = 'Try a town north of the equator.';

export const NORTHERN_HALF_ONLY = 'Trellis only covers the northern half of the world for now.';

export const FROST_SEASON_ONLY = 'No frost here';

export const NO_FROST_HERE = "I plan around frost, so I can't plan a garden here yet.";

export const COULD_NOT_PLACE_YOU = "Couldn't find your location";

export const COULD_NOT_PLANT_YOUR_GARDEN = "Couldn't save your garden";

export const COULD_NOT_ADD_THIS_SPACE = "Couldn't add this space";

export const COULD_NOT_PLANT_THAT = "Couldn't add that plant";

export const COULD_NOT_FINISH = 'Nothing is lost. Check your connection and try again.';

export const TYPE_YOUR_TOWN_INSTEAD = 'Type your town instead';

export const LOCATION_REFUSED = 'Your frost dates will be the same.';

export const CLEAR_TOWN = 'Clear town';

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

export const HOW_MANY_CONTAINERS = 'How many?';

export const HOW_MUCH_SUN = 'How much sun does it get?';
export const HOW_BIG_IS_IT = 'How big is it?';
export const ACROSS_THE_TOP = 'Across the top. A rough guess is fine.';

export const HOW_LONG_IS_IT = 'How long is it?';
export const HOW_WIDE_IS_IT = 'How wide is it?';
export const HOW_DEEP_IS_THE_SOIL = 'How deep is the soil?';

export const SKIP_THIS_FOR_NOW = 'Skip';

export const QUESTION_LABEL = [
  'what and how many',
  'how big',
  'how much sun',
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
export const SKIP_ANY_YOU_DONT_KNOW = "A rough guess is fine. Skip any you don't know.";
export const ACROSS_THE_TOP_ROW = 'Across the top';

export const CHANGE_SOMETHING = 'Edit answers';

export const WHAT_WILL_THEY_GROW_IN = 'What will they grow in?';

export const FILLED_IN_FROM_YOUR_PICKS =
  'I picked these to suit your plants. Tap one to change it.';

export const DONE_WITH_IT = 'Done';

export const WHAT_IS_IT = 'What is it?';

export const HOW_BIG_IS_EACH_ONE = 'How big is each one?';

export const NAME_ROW_LABEL = 'Name';

export const KIND_CHOICE_LABEL = {
  container: 'Planters',
  plot: 'Beds',
} as const;

const DOT_SEPARATOR = '\u00A0· ';

export function containerRowTitle(count: number, noun: string, size: PlanterSize | null): string {
  const counted = `${String(count)} ${noun}`;
  return size === null ? counted : `${counted}${DOT_SEPARATOR}${PLANTER_SIZE_NAME[size]}`;
}

const ADD_ITS_SIZE_TO_COUNT = 'Add its size so I can count plants';

interface CountedPlant {
  readonly name: string;
  readonly count: number;
}

function roomFor(plants: readonly CountedPlant[]): string {
  const room = plants.map((plant) => `${String(plant.count)} ${plant.name.toLowerCase()}`);
  const total = plants.reduce((sum, plant) => sum + plant.count, 0);
  return `Room for ${andList(room)} ${total === 1 ? 'plant' : 'plants'}`;
}

export function containerRowDetail(
  deep: string | null,
  plants: readonly { readonly name: string; readonly count: number | null }[],
): string {
  const counted = plants.flatMap((plant) =>
    plant.count === null ? [] : [{ name: plant.name, count: plant.count }],
  );
  const unsized = counted.length < plants.length;
  const grown = unsized
    ? plants.map((plant) => sentenceCase(plant.name)).join(', ')
    : roomFor(counted);
  return [
    ...(deep === null ? [] : [deep]),
    grown,
    ...(unsized ? [ADD_ITS_SIZE_TO_COUNT] : []),
  ].join(DOT_SEPARATOR);
}

export function planterAcrossNote(size: PlanterSize, units: UnitPreferences): string {
  return `${PLANTER_SIZE_NAME[size]} is about ${formatMeasurement(
    { value: planterAcrossCm(size), unit: 'cm' },
    units,
  )} across.`;
}

export function ofSoil(depth: string): string {
  return `${depth} of soil`;
}

export function aboutDeep(depth: string): string {
  return `about ${depth} deep`;
}

export const CONTAINER_ROW_LABEL = {
  kind: 'What it is',
  type: 'Type',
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

export const HOW_MUCH_TIME_DO_YOU_HAVE = 'How much time do you have?';

export const TIME_BODY = 'I use this to decide how many bigger jobs you get each week.';

export function timeNote(minutesAWeek: number): string {
  const tasks = weeklyJobAllowance(minutesAWeek);
  return `About ${String(tasks)} bigger ${tasks === 1 ? 'job' : 'jobs'} a week, plus watering, hardening off, sowing and weather warnings`;
}

export const GOOD_TO_GROW_HERE = 'Good to grow here';

const START_PHRASE: Readonly<Record<StartingRoute, string>> = {
  where_it_grows: 'Sow outside',
  under_cover: 'Start indoors',
  bought_plants: 'Plant out',
};

const GREENHOUSE_START_PHRASE: Readonly<Record<StartingRoute, string>> = {
  where_it_grows: 'Sow in the greenhouse',
  under_cover: 'Sow in the greenhouse',
  bought_plants: 'Plant in the greenhouse',
};

export const START_ANY_TIME = 'Start any time';

export function startLine(how: StartingRoute, from: string | null, exposure: Exposure): string {
  const phrase = (exposure === 'greenhouse' ? GREENHOUSE_START_PHRASE : START_PHRASE)[how];
  return from === null ? `${phrase} now` : `${phrase} from ${from}`;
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

export const PICK_A_PLANT = 'Pick a plant';

export const PLANT_NONE_OF_THESE = 'Pick a plant that fits this space';

export const PLANTING_YOUR_GARDEN = 'Saving…';

export const SEE_EVERYTHING_ELSE = 'See all plants';

export const PICK_THREE_FOR_ME = 'Pick 3 for me';

export const NO_ROOM_ANYWHERE = 'No room left here. You can plant here anyway.';

export function pickedAnd(count: number, action: string): string {
  return count === 0 ? action : `${String(count)} picked · ${action}`;
}

export const NOTHING_SUITS_YET = 'No suggestions yet';

export const NOTHING_SUITS_BODY =
  'Nothing fits this space yet. You can still pick from all plants.';

export const ALL_ALREADY_HERE_BODY = 'Everything that suits this space is already in it.';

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

export const CLOSEST_FOR_SHADE = 'These may struggle, but they come closest.';

export const NOT_ENOUGH_SUN_FOR_ANY_BODY =
  'Every plant I know needs more sun than this space gets. You can still pick any plant.';

export const NOT_ENOUGH_LIGHT_FOR_ANY = 'Not enough light here';

export const NOT_ENOUGH_LIGHT_FOR_ANY_BODY =
  'Every plant I know needs a grow light to grow well indoors. You can still pick any plant.';

export const HERBS_FOR_A_WINDOW = 'Herbs may struggle here';

export const MAY_STRUGGLE_WITHOUT_A_LIGHT = 'These may struggle without a grow light';

export const HERBS_FOR_A_WINDOW_BODY =
  'A window gives them less light than a grow light. They may struggle, but you can still pick them.';

export function nothingLeftToSowBody(frost: string): string {
  return `It's late in the year. Nothing sown today would be ready before your first frost, around ${frost}. You can still pick any plant.`;
}

export const FITS_YOUR_SEASON = 'Good fit';
export const WILL_STRUGGLE_HERE = 'May struggle';
const BUY_A_YOUNG_PLANT = 'Buy a young plant';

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

const STATUS_LABEL: Readonly<Record<CropStatus, string>> = {
  fits_here: '',
  will_struggle: 'May struggle',
  cannot_grow_here: "Won't grow here",
};

const CANNOT_PLAN_YET = "Can't plan this yet";

export function verdictLine(
  status: CropStatus,
  problem: string | null,
  lacksSowingDates = false,
  buysPlants = false,
): string {
  if (buysPlants && status === 'fits_here') return BUY_A_YOUNG_PLANT;
  const label = lacksSowingDates ? CANNOT_PLAN_YET : STATUS_LABEL[status];
  return problem === null || label === '' ? label : `${label} · ${problem}`;
}

const CONDITION_LABEL: Readonly<Record<Exclude<GrowingCondition, 'space_type'>, string>> = {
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

export function maturityClause(lead: string, low: number, high: number, setOut: boolean): string {
  const after = setOut ? 'transplanting' : 'sowing';
  if (low === high && low % DAYS_PER_WEEK === 0) {
    const weeks = low / DAYS_PER_WEEK;
    return `${lead} ${String(weeks)} ${weeks === 1 ? 'week' : 'weeks'} after ${after}`;
  }
  const figure = low === high ? String(low) : `${String(low)}–${String(high)}`;
  return `${lead} ${figure} days after ${after}`;
}

export const DISTINGUISHING_CLAUSE = {
  hardy: 'it can handle a cold night',

  sunniest: 'it needs bright light',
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
  return `Not suggested. The list already has a flower: ${taken}.`;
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
  return `Not suggested. Your time fits ${String(size)} kinds of plant, and those ${String(size)} suit you better.`;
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

export function soilWarmsTooLateLine(warmsOn: string): string {
  return `Too late to sow. The soil here doesn't warm up until about ${warmsOn}.`;
}

export const SOIL_NEVER_WARMS_LINE = "Can't sow it here. The soil never gets warm enough.";

export function tooShallowForItLine(needs: string, has: string): string {
  return `Not deep enough. It needs ${needs} of soil, and this one has ${has}.`;
}

export function barelyTooShallowLine(needs: string): string {
  return `Not deep enough. It needs ${needs} of soil, and this one is just short of that.`;
}

export function notEnoughSunLine(needs: number, has: number): string {
  return `Not enough sun. It needs ${String(needs)} hours a day, and this spot gets about ${String(has)}.`;
}

export function plantNeedsSunLine(name: string, needs: number): string {
  return `${name} needs ${String(needs)}+ hours of sun.`;
}

export function plantNeedsAGrowLightLine(name: string): string {
  return `${name} needs a grow light.`;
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

export const CONTAINER_TYPE_LABEL: Readonly<Record<ContainerForm, string>> = {
  pot: 'A pot',
  tub: 'A tub',
  tray: 'A tray',
  grow_bag: 'A grow bag',
  ground: 'Open ground',
  raised_bed: 'A raised bed',
};

export const CONTAINER_TYPE_NOUN: Readonly<
  Record<ContainerForm, { readonly one: string; readonly many: string }>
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
  "How many hours of direct sun does it get on a sunny day? Count what's left after walls, fences and trees. A guess is fine.";

export const HOURS_OF_SUN_ON_THE_GLASS =
  'How many hours of direct sun reach the glass on a sunny day? A guess is fine.';

export const SUN_HOURS_LABEL: Readonly<Record<SunHoursAnswer, string>> = {
  under_4h: `Less than ${String(SUN_BOUNDARY.few)} hours`,
  '4h_to_6h': `${String(SUN_BOUNDARY.few)} to ${String(SUN_BOUNDARY.most)} hours`,
  '6h_to_8h': `${String(SUN_BOUNDARY.most)} to ${String(SUN_BOUNDARY.all)} hours`,
  over_8h: `${String(SUN_BOUNDARY.all)} or more hours`,
  not_sure: 'Not sure',
};

export const DO_YOU_HAVE_A_GROW_LIGHT = 'Do you have a grow light?';

export const WHAT_A_GROW_LIGHT_IS =
  'A lamp made for growing plants. Most plants need one to grow well indoors.';

export const GROW_LIGHT_LABEL: Readonly<Record<GrowLightAnswer, string>> = {
  yes: 'Yes, I have one',
  no: "No, I don't",
};

export const IS_IT_COVERED = 'Does a roof or balcony cover it?';
export const IF_IT_IS_COVERED = "If it does, I won't count rain as watering.";

export const COVERED_LABEL: Readonly<Record<CoveredAnswer, string>> = {
  yes: 'Yes, it does',
  no: "No, it doesn't",
};

export const GREENHOUSE_HEATED_QUESTION = 'Does a heater keep frost out?';
export const GREENHOUSE_HEATED_BODY =
  'Then I plan it for any time of year. If not, I add about 2 weeks at each end of the outdoor season.';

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

export const SPACE_NOUN = 'space';

export function askWhatYouCall(noun: string): string {
  return `Name this ${noun}`;
}

export const WHAT_DO_YOU_CALL_THIS_SPACE = askWhatYouCall(SPACE_NOUN);

export const ADD_THIS_SPACE = 'Add this space';

export const ADDING_THIS_SPACE = 'Adding…';

export const PLANTING_IT = 'Adding…';

export function planMovedLine(moved: number, added: WireReplanAdded): string {
  const tasks = moved === 1 ? '1 task' : `${String(moved)} tasks`;
  if (added.noun === 'city') return `I moved ${tasks} because you changed your city.`;
  const thing = added.count === 1 ? ADDED_NOUN[added.noun] : `${ADDED_NOUN[added.noun]}s`;
  return `I moved ${tasks} to make room for your new ${thing}. Your weekly time covers your whole garden.`;
}

const ADDED_NOUN: Readonly<Record<WireReplanAdded['noun'], string>> = {
  space: 'space',
  plant: 'plant',
  city: 'city',
};

export function howShouldIStartIt(plant: string): string {
  return `How do you want to start the ${plant}?`;
}

export const HOW_WILL_YOU_START_EACH_PLANT = 'How will you start each plant?';

export function howWillYouStart(plant: string): string {
  return `How will you start ${plant}?`;
}

const ONLY_WAY_STATEMENT: Readonly<Record<StartingRoute, (plant: string) => string>> = {
  where_it_grows: (plant) => `Sow the ${plant} where it will grow`,
  under_cover: (plant) => `Start the ${plant} in a tray`,
  bought_plants: (plant) => `Buy young ${plant} plants`,
};

export function theOnlyWayToStart(
  route: StartingRoute,
  plant: string,
  piece: string | null,
): string {
  if (route === 'bought_plants' && piece !== null) {
    return `Plant the ${plant} ${piece}`;
  }
  return ONLY_WAY_STATEMENT[route](plant);
}

export function sowFromLine(on: string, tooColdToday: boolean): string {
  return tooColdToday ? `Sow from ${on}. It's too cold today.` : `Sow from ${on}.`;
}

export const CHOSEN_FOR_YOU =
  "I picked a way that works here. Tap a plant to change it, or to say it's already growing.";

export const TAP_THE_WAY_YOU_WANT = 'Tap the way you want to start it.';

export const STARTING_ROUTE_LABEL = {
  where_it_grows: 'Sow seeds where it will grow',
  under_cover: 'Start seeds indoors in a tray',
  bought_plants: BUY_A_YOUNG_PLANT,
} as const;

export const IT_IS_ALREADY_GROWING = "It's already growing";

export const HOW_FAR_ALONG_SHORT = 'How far along?';

export function alreadyGrowingAt(along: string): string {
  return `Already growing · ${along}`;
}

export const HOW_FAR_ALONG_EACH = 'How far along is each one?';

export const TELL_ME_HOW_FAR_ALONG = "I'll plan from where each one is now.";

export const READY_TO_PICK = 'Ready to pick';
export const READY_TO_BLOOM = 'Blooms';

export function thatStartsItSooner(inATray: boolean, on: string, instead: string): string {
  const way = inATray ? 'Starting in a tray' : 'Sowing where it will grow';
  return `${way} lets you begin on ${on} instead of ${instead}.`;
}

export const BOTH_START_ON_THE_SAME_DAY =
  'Sowing where it will grow starts on the same day, with less work.';

export const THE_ONLY_WAY_FROM_SEED = 'Only one way to start it from seed works here.';

export const PLANTED_FROM_PIECES = 'This crop starts from planting pieces.';

export function noSowingLeftAfter(on: string): string {
  return `It's too late to sow it this year. The last day was ${on}.`;
}

export const NO_SOWING_LEFT_AT_ALL = "It's too late to sow it here this year.";

export const THE_GROUND_IS_NOT_WARM_ENOUGH_YET = "It's too cold to sow today.";

export const NO_RECORD_FOR_THAT_CROP_HEADING = 'Plant details missing';
export const NO_RECORD_FOR_THAT_CROP_SENTENCE =
  "I can't find the details for one of your plants. Remove it, or try again after an app update.";

const NOTHING_YET = 'Nothing yet';

export const ADD_AN_ANSWER = 'Add';

export function gardenSoFar(parts: readonly string[]): string {
  return parts.length === 0 ? NOTHING_YET : parts.join(DOT_SEPARATOR);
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
