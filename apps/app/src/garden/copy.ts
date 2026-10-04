import {
  formatMeasurement,
  type Exposure,
  type Measurement,
  type PlantingStatus,
  type StageKey,
  type UnitPreferences,
} from '@trellis/domain';
import type { CapacityBasis } from '@trellis/task-engine';

import { dayAndShortMonth } from '../model/calendar';
import { bearingFromDegrees } from '../model/answers';
import { BEARING_WORD } from './onboarding-copy';
import type { PlantAction } from './plant-actions';
import type { GroupState } from './stage';

export const GARDEN_HEADING = 'The garden';

export const COULD_NOT_REACH_YOUR_GARDEN = 'I could not reach your garden.';

export const YOUR_GARDEN_IS_SAFE =
  'Everything in it is still there. I will try again when you are back in range.';

export const COULD_NOT_OPEN_YOUR_GARDEN = 'I could not open your garden.';

export const YOUR_GARDEN_IS_UNTOUCHED =
  'Your garden is safe and nothing in it has changed. Something is wrong at my end, and trying again today will not put it right.';

export const COULD_NOT_OPEN_YOUR_GARDEN_JUST_NOW = 'I could not open your garden just now.';

export const YOUR_GARDEN_IS_SAFE_AND_WORTH_ASKING_AGAIN =
  'Your garden is safe and nothing in it has changed. Something is wrong at my end, and it is worth asking again.';

export const COULD_NOT_CHECK_YOUR_WEATHER = 'I could not check your weather.';

export const YOUR_GARDEN_IS_HERE_AND_THE_PLAN_IS_NOT =
  'I have your garden. I could not reach the forecast, so there is no plan over it yet. I will try again when you are back in range.';

export const TRY_YOUR_GARDEN_AGAIN = 'Try again';

export const TRYING_YOUR_GARDEN_AGAIN = 'Trying again...';

export const AT_THE_INDEX = 'Index';

export const UP_TO_GARDEN = 'Garden';

export const DISCARD_YOUR_PICKS = 'Discard your picks?';

export const PICKS_WILL_NOT_BE_KEPT = 'Leaving now means the plants you picked are not added.';

export const DISCARD_PICKS = 'Discard';

export const KEEP_PICKING = 'Keep picking';

export const TASKS = 'Tasks';

export const NOTHING_ASKING_FOR_THIS_PLANT = 'Nothing is asking for this one today.';

export const ADD_A_SPACE = 'Add a space';

export const ADD_A_PLANT = 'Add a plant';

export const SETTINGS = 'Settings';

export const SETTINGS_FOR_THIS_SPACE = 'Settings for this space';

export function whatYouCall(noun: string): string {
  return `What you call this ${noun}`;
}

export function changeWhatYouCall(noun: string): string {
  return `Change what you call this ${noun}`;
}

export const CALL_IT_THAT = 'Call it that';

export const THAT_IS_HOW_MANY = 'That is how many';

export const NOTHING_TO_CALL_IT_YET = 'There is nothing to call it yet.';

export function longerThanAName(cap: number): string {
  return `That is longer than a name. Take it to ${String(cap)} characters or fewer.`;
}

export const EDIT_NOT_SAVED_HEADING = 'I could not save a change here';

export const EDIT_NOT_SAVED_SENTENCE =
  'The account has not taken it, and I will keep trying. Nothing else you changed is waiting behind it.';

export const NO_NAME_HEADING = 'That is not in this bed any more';

export const NO_NAME_SENTENCE =
  'It went while this screen was opening, so there is nothing here to name. The bed itself and everything else in it are untouched.';

export function nameCounter(used: number, cap: number): string {
  return `${String(used)} of ${String(cap)}`;
}

export const NO_WEEK_HEADING = 'I have not asked how much time you have';

export const NO_WEEK_SENTENCE =
  'How much time your week holds is what decides how much I offer, and I will not guess at it. Everything you already have is untouched.';

export const NO_SPACE_HEADING = 'That space is not here any more';

export const NO_SPACE_SENTENCE =
  'It went while this screen was opening, so there is nothing here to change. The rest of your garden is untouched.';

export const ONE_FEWER = 'One fewer';
export const ONE_MORE = 'One more';

export const BACK_FROM_NAME = 'Back';

export const BACK_FROM_SETTINGS = 'Back';

export const BACK_FROM_RESTING = 'Back';

export const BACK_FROM_CONTAINERS = 'Back';

export const BACK_FROM_SUN = 'Back';

export const BACK_FROM_CONTAINER_ANSWER = 'Back';

export const BACK_FROM_PLANT = 'Back';

export const BACK_FROM_SETUP = 'Back';

export const NEEDS_YOU_TODAY = 'Needs you today';
export const GROWING_QUIETLY = 'Growing quietly';

export const NOTHING_DATED = 'Nothing dated';

export function gardenMeta(spaces: number, plantings: number): string {
  return `${String(spaces)} ${spaces === 1 ? 'space' : 'spaces'} · ${plantingsCounted(plantings)}`;
}

export function plantingsCounted(plantings: number): string {
  return `${String(plantings)} ${plantings === 1 ? 'planting' : 'plantings'}`;
}

export function cropsNotNamed(crops: number): string {
  return `${String(crops)} more`;
}

export function spaceAspect(degrees: number | undefined): string | null {
  const bearing = bearingFromDegrees(degrees);
  return bearing === null ? null : BEARING_WORD[bearing];
}

const CAPTION_JOINER = ' · ';

export const TALLY_JOINER = ', ';

const SUN_UNIT = 'h sun';

export function spaceMeta(
  exposure: string,
  aspect: string | null,
  sunHours: number | undefined,
): string {
  const sun = sunHours === undefined ? null : `${String(sunHours)} ${SUN_UNIT}`;
  const parts = [exposure, aspect, sun];
  return parts.filter((part) => part !== null).join(CAPTION_JOINER);
}

export const WHAT_IS_GROWING_HERE = 'What is growing here';

export const SEE_HOW_THIS_PLANT_IS_DOING = 'See how this plant is doing';

export function plantCountLabel(count: number): string {
  return `${count} ${count === 1 ? 'plant' : 'plants'}`;
}

export function plantStandsIn(spaceName: string, container: string | null): string {
  return container === null ? spaceName : [spaceName, container].join(CAPTION_JOINER);
}

export const SEE_WHAT_THIS_CONTAINER_IS = 'See what this container is';

export const COMING_UP = 'Coming up';

export const NOTHING_COMING_UP = 'Nothing is planned for this plant yet.';

export const MORE_ABOUT_THIS_PLANT = 'More about this plant';

export const THIS_PLANT = 'This plant';

export const CLOSE_THIS_MENU = 'Close this menu';

export const PLANT_ACTION_LABEL: Readonly<Record<PlantAction, string>> = {
  died: 'It died',
  'pulled-out': 'I pulled it out',
  finished: "It's finished",
  count: 'Change how many',
  stage: "It's further along",
  remove: 'Remove it',
};

export const HOW_MANY_NOW = 'How many now';

export const BACK_FROM_CHANGE_COUNT = 'Back';

export const THAT_IS_HOW_MANY_NOW = 'That is how many I have';

export const HOW_FAR_ALONG = 'How far along is it?';

export const BACK_FROM_STAGE = 'Back';

export const PICK_THE_STAGE = 'Pick the stage it has really reached. I plan its tasks from there.';

export const IT_HAS_REACHED = 'It has reached';

const STAGE_WORDS: Readonly<Partial<Record<StageKey, string>>> = {
  sown: 'Sown, nothing showing yet',
  germinated: 'First shoots showing',
  seedling: 'Seedling with true leaves',
  vegetative: 'Growing leaves and stems',
  flowering: 'Flowering',
  fruiting: 'Setting fruit',
  harvest: 'Ready to pick',
};

export function stageWords(stage: StageKey): string | null {
  return STAGE_WORDS[stage] ?? null;
}

export function plantEndedSentence(status: PlantingStatus, on: string | null): string {
  const when = on === null ? '' : ` on ${dayAndShortMonth(on)}`;
  if (status === 'failed')
    return `It did not make it${when}. I have stopped asking for tasks for it.`;
  if (status === 'removed')
    return `You pulled it out${when}. I have stopped asking for tasks for it.`;
  return `It was finished${when}. I have stopped asking for tasks for it.`;
}

export const ADD_MORE = 'Add more';

export const HOW_MANY_MORE = 'How many more';

export const BACK_FROM_ADD_MORE = 'Back';

export const THAT_IS_HOW_MANY_MORE = 'That is how many more';

const ROOM_BY_BASIS: Readonly<Record<CapacityBasis, (room: number) => string>> = {
  the_ground_at_its_spacing: (room) =>
    `Room for ${String(room)} ${room === 1 ? 'plant' : 'plants'} here, at its own spacing.`,
  the_ground_at_a_borrowed_spacing: (room) =>
    `Room for ${String(room)} ${room === 1 ? 'plant' : 'plants'} here, at the nearest spacing I have.`,
  one_for_each_container: (room) =>
    `Room for ${String(room)} ${room === 1 ? 'plant' : 'plants'} here, one in each.`,
};

const NO_ROOM_BY_BASIS: Readonly<Record<CapacityBasis, string>> = {
  the_ground_at_its_spacing: 'No room left here at its own spacing.',
  the_ground_at_a_borrowed_spacing: 'No room left here at the nearest spacing I have.',
  one_for_each_container: 'No room left here, they are already shared.',
};

function thatWouldMakeLine(total: number): string {
  return `That would make ${String(total)}.`;
}

const PLANT_HERE_ANYWAY = 'You can plant here anyway.';

export function roomHereLine(room: number, total: number, basis: CapacityBasis): string {
  return `${ROOM_BY_BASIS[basis](room)} ${thatWouldMakeLine(total)}`;
}

export function noRoomHereLine(total: number, basis: CapacityBasis): string {
  return `${NO_ROOM_BY_BASIS[basis]} ${thatWouldMakeLine(total)} ${PLANT_HERE_ANYWAY}`;
}

export function crowdedHereLine(room: number, total: number, basis: CapacityBasis): string {
  return `${roomHereLine(room, total, basis)} ${PLANT_HERE_ANYWAY}`;
}

const NO_ROOM_LEFT = 0;

export function roomOnTheRowLine(count: number, basis: CapacityBasis): string {
  if (count > NO_ROOM_LEFT) return ROOM_BY_BASIS[basis](count);
  return `${NO_ROOM_BY_BASIS[basis]} ${PLANT_HERE_ANYWAY}`;
}

export function noCountForTheKindLine(cropName: string): string {
  return `${cropName} does not go in a container like this one, so I cannot say how many more will fit.`;
}

export function noCountForTheDepthLine(cropName: string): string {
  return `This one is not deep enough for ${cropName}, so I cannot say how many more will fit.`;
}

export function indexSummary(asking: number, quiet: number): string | null {
  if (asking === 0) return null;
  const spaces = asking === 1 ? 'space wants' : 'spaces want';
  const rest = quiet === 1 ? 'other one is fine' : `other ${String(quiet)} are fine`;
  return `${String(asking)} ${spaces} something this week. The ${rest} and I will move them up when they are not.`;
}

export const FIND_A_SPACE = 'Find a space';

export const NOTHING_BY_THAT_NAME = 'Nothing here is called that';
export const NOTHING_BY_THAT_NAME_SENTENCE =
  'Every space you have is still here. Clear the field and they are all back.';

export function foundSummary(shown: number, all: number): string {
  return `Showing ${String(shown)} of your ${String(all)} spaces.`;
}

export const LATE = 'Late';

export function nextOn(day: string): string {
  return `Next ${day}`;
}

export const WHAT_EACH_NEEDS = 'What each one needs to grow in';

export const HAVE_IT = 'Have it';
export const NEED_IT = 'Need it';
export const NOT_SAID = 'Not said';

export const GROWS_IN = 'Grows in';
export const FILL = 'Fill';
export const SPACING = 'Spacing';

export const SHOW_WHAT_IT_NEEDS = 'What it needs';

export const HIDE_WHAT_IT_NEEDS = 'Hide';

export const HIDE_THE_REASON = 'Hide the reason';

export const NOTHING_CURATED = 'Not known for this crop.';

export function putOnTheListLabel(outstanding: number): string | null {
  if (outstanding <= 0) return null;
  const things = outstanding === 1 ? 'the one I need' : `the ${String(outstanding)} I need`;
  return `Put ${things} on the list`;
}

export const MARK_THEM_OFF = 'You can mark them off as you get hold of them.';

export const NOTHING_OUTSTANDING = 'Everything these plants need is already here.';

export const LETS_GO_TO_SETUP = "Let's go to setup";

export const STILL_TO_SET_UP = 'Setting this bed up is not finished.';

const TO_PLANT = 'to plant';

function tallyPlanned(cropName: string): string {
  return `${cropName} ${TO_PLANT}`;
}

const FINISHED = 'finished';

const NO_HARVEST = 'no harvest';

const PAST_ITS_SOWING_WINDOW = 'Past its sowing window';

const PAST_ITS_SOWING_WINDOW_CLAUSE = PAST_ITS_SOWING_WINDOW.toLowerCase();

const SPENT = 'Spent';

const SPENT_CLAUSE = SPENT.toLowerCase();

const INSTEAD_OF_A_COUNT: Readonly<Record<GroupState, string | null>> = {
  planned: null,
  sown: null,
  growing: null,
  finished: FINISHED,
  failed: NO_HARVEST,
  shut: PAST_ITS_SOWING_WINDOW_CLAUSE,
  spent: SPENT_CLAUSE,
};

export function plantRowLabel(cropName: string, state: GroupState): string {
  const ending = INSTEAD_OF_A_COUNT[state];
  if (ending !== null) return `${cropName}, ${ending}`;
  if (state === 'planned') return tallyPlanned(cropName);
  return state === 'sown' ? `${cropName} sown` : cropName;
}

export function batchRowLabel(label: string, sownOn: string | undefined, ordinal: number): string {
  if (sownOn === undefined) return `${label}, batch ${String(ordinal)}`;
  return `${label}, sown ${dayAndShortMonth(sownOn)}`;
}

export const NOTHING_PLANTED = 'Nothing is in it yet';

export const NOTHING_PLANTED_SENTENCE =
  'The bed is here before anything is in it. The first thing you plant goes here.';

export function containerFloors(
  depth: Measurement | null,
  volume: Measurement | null,
  units: UnitPreferences,
): string | null {
  const parts: string[] = [];
  if (depth !== null) parts.push(`at least ${formatMeasurement(depth, units)} deep`);
  if (volume !== null) parts.push(`holding ${formatMeasurement(volume, units)}`);
  return parts.length === 0 ? null : parts.join(', ');
}

export function spacingLine(from: Measurement, to: Measurement, units: UnitPreferences): string {
  const low = formatMeasurement(from, units);
  const high = formatMeasurement(to, units);
  return low === high ? `${low} between plants.` : `${low} to ${high} between plants.`;
}

export function orList(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} or ${String(items.at(-1))}`;
}

export const ENVIRONMENT = 'Environment';
export const CONTENTS = 'Contents';

export const SUN = 'Sun';
export const CITY = 'City';
export const COVER = 'Cover';
export const FACING = 'Facing';

export const NOT_SURE = 'Not sure';

export const CONTAINERS = 'Containers';
export const SETUP = 'Setup';

export const THERMOMETER = 'Thermometer';

const COVER_WORD = {
  outdoor: 'Under the open sky',
  greenhouse: 'Under glass',
  indoor: 'Indoors, on a sill',
} as const;

export function coverRowLabel(exposure: Exposure): string {
  return COVER_WORD[exposure];
}

export const VENTS = 'Vents';

export const FITTED = 'Fitted';

export const NOT_FITTED = 'Not fitted';

export const RESTING_AND_REMOVING = 'Resting and removing';

export const THINGS_GROW_AND_FENCES_GO_UP =
  'Things grow and fences go up. Tell me when they do and I will plan around it.';

export const RESTING = 'Resting';

export const YES = 'Yes';
export const NO = 'No';

export function restingSinceLine(since: string): string {
  return `Resting since ${dayAndShortMonth(since)}. Nothing here is on your list.`;
}

export function restedWhileAwayLine(since: string): string {
  return `I rested this bed on ${dayAndShortMonth(since)}, while you were away. Nothing here is on your list.`;
}

export const START_PLANNING_AGAIN = 'Start planning for this bed again';

export const AM_I_PLANNING_FOR_THIS_BED = 'Am I planning for this bed?';

export const REST_IT_AND_I_WILL_STOP =
  'Rest it and I will stop handing you work for it. Everything in it stays where it is, and the week goes to your other beds.';

export const YES_KEEP_IT_ON_MY_LIST = 'Yes, keep it on my list';

export const NO_LET_IT_REST = 'No, let it rest';

export const YOU_CAN_START_AGAIN =
  'You can start again whenever you like, and I will pick up from wherever the plants have got to.';

export function nothingHasHappenedLine(spaceName: string): string {
  return `Nothing has happened in the ${spaceName} for a month. Shall I rest it?`;
}

export function shallIRestLine(spaceName: string): string {
  return `Shall I rest the ${spaceName}?`;
}

export function jobsHandedOverLine(jobs: number, since: string): string {
  const noun = jobs === 1 ? 'job' : 'jobs';
  const answered = jobs === 1 ? 'it has' : 'them has';
  return `I have handed you ${String(jobs)} ${noun} for it since ${dayAndShortMonth(since)} and none of ${answered} been answered.`;
}

export const ONLY_YOU_KNOW_WHICH =
  'That is what a bed being rested on purpose looks like, and it is what a bed that slipped your mind looks like. Only you know which.';

export const YES_LET_IT_REST = 'Yes, let it rest';

export const NO_I_AM_STILL_TENDING = 'No, I am still tending it';

export const RESTING_CHANGES_NOTHING =
  'Resting it changes nothing in the bed. Everything in it stays where it is, and you can start again whenever you like.';

export const BACK_FROM_CONTAINER_RESTING = 'Back';

export const AM_I_PLANNING_FOR_THESE = 'Am I planning for these?';

export const REST_THESE_AND_I_WILL_STOP =
  'Rest them and I will stop handing you work for what is in them. Everything in them stays where it is, and the week goes to the rest of your garden.';

export const YES_KEEP_THESE_ON_MY_LIST = 'Yes, keep them on my list';

export const NO_LET_THESE_REST = 'No, let them rest';

export function containerRestingClause(since: string): string {
  return `resting since ${dayAndShortMonth(since)}`;
}

export function restedWhileYouWereAwayLine(spaceName: string): string {
  return `I rested the ${spaceName} while you were away. Shall I pick it back up?`;
}

export function pickItUpLine(spaceName: string): string {
  return `Shall I pick the ${spaceName} back up?`;
}

export const I_STOPPED_WHILE_YOU_WERE_AWAY =
  'You were away a whole growing season, so I stopped planning for this bed rather than carrying on against weather that had already happened.';

export const ONLY_YOU_KNOW_WHAT_IS_OUT_THERE =
  'I have not seen this bed since. Only you know what is out there now.';

export const YES_PICK_IT_UP = 'Yes, pick it back up';

export const NO_LEAVE_IT_RESTING = 'No, leave it resting';

export const WHATEVER_YOU_SAY_NOTHING_MOVES =
  'Whichever you say, nothing in the bed moves. I have not changed a single plant while you were away, and I will not decide for you what came through.';

export const ADD_A_CONTAINER = 'Add a container';

export const CONTAINER = 'Container';
export const SIZE = 'Size';

export const QUANTITY = 'Quantity';
export const NAME = 'Name';

export const LENGTH = 'Length';
export const WIDTH = 'Width';

export const VOLUME = 'Volume';

export const PLANTS = 'Plants';

const NONE = 'None';

export const NOT_SAID_YET = 'Not said yet';

export const TAKE_THESE_OUT = 'Take these out';

export function plantsGoTooLine(plants: number): string {
  if (plants === 0) return 'Nothing is growing in them';
  const noun = plants === 1 ? 'plant' : 'plants';
  return `The ${String(plants)} ${noun} in them go too`;
}

export function plantsInThemValue(plants: number): string {
  return plants === 0 ? NONE : String(plants);
}

export const NOTHING_IN_THEM_YET = 'nothing in them yet';

function soilDepthClause(depth: Measurement | null, units: UnitPreferences): string | null {
  if (depth === null) return null;
  return `${formatMeasurement(depth, units)} of soil`;
}

export function deepClause(depth: Measurement, units: UnitPreferences): string {
  return `${formatMeasurement(depth, units)} deep`;
}

const SIZE_NOT_SAID_YET = 'size not said yet';

export function containerSizeClause(
  size: {
    readonly depth: Measurement | null;
    readonly length: Measurement | null;
    readonly width: Measurement | null;
  },
  units: UnitPreferences,
): string {
  const said = [acrossClause(size.length, size.width, units), soilDepthClause(size.depth, units)];
  const clauses = said.filter((clause) => clause !== null);
  return clauses.length === 0 ? SIZE_NOT_SAID_YET : clauses.join(', ');
}

function acrossClause(
  length: Measurement | null,
  width: Measurement | null,
  units: UnitPreferences,
): string | null {
  if (length === null || width === null) return null;
  return `${formatMeasurement(length, units)} by ${formatMeasurement(width, units)}`;
}

export const BACK_FROM_MOVE = 'Back';

export function whereIsItStandingLine(plantName: string): string {
  return `Where is the ${plantName} standing now?`;
}

export const MOVE_IT_AND_EVERYTHING_FOLLOWS =
  'Tell me which one it is in and everything I plan for it follows it there: the watering, the counts, and how full each container is.';

export const NOTHING_HERE_LOOKS_RIGHT =
  'None of these looks right to me for it, either in kind or in depth. You can see the bed and I cannot, so pick the one it is really in.';

export const YOU_CAN_MOVE_IT_AGAIN =
  'Nothing is lost by moving it, and you can move it again the next time a card asks.';

export function nowhereToPutHeading(count: number): string {
  return count === 1 ? 'I have nowhere to put it' : 'I have nowhere to put them';
}

export function nowhereToPutSomeLine(names: readonly string[]): string {
  const them = names.length === 1 ? 'it' : 'them';
  return `Nothing in this bed will hold ${orList(names.map((name) => `the ${name}`))}, so I will leave ${them} out. Add a container that suits ${them} and you can plant ${them} here.`;
}

export function nowhereToPutAnyLine(names: readonly string[]): string {
  const them = names.length === 1 ? 'it' : 'them';
  return `Nothing in this bed will hold ${orList(names.map((name) => `the ${name}`))}. Add a container that suits ${them}, or add a plant this bed can hold.`;
}

export const DELETE_SPACE_ROW = {
  label: 'Delete this space',
  under: 'The plants and the jobs go with it',
} as const;

export const START_OVER_ROW = {
  label: 'Start over',
  under: 'Clears your garden and takes you back to setup',
} as const;

export const ASK_BEFORE_STARTING_OVER = 'Asks you to type a phrase first, then clears your garden';

export const ASK_BEFORE_THIS_SPACE_GOES = 'Asks first, then takes this space out';
