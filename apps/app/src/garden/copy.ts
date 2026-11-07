import {
  formatMeasurement,
  type Exposure,
  type Measurement,
  type PlanterSize,
  type PlantingStatus,
  type StageKey,
  type TaskFamily,
  type UnitPreferences,
} from '@trellis/domain';
import type { CapacityBasis } from '@trellis/task-engine';

import { calendarDayAndShortMonth } from '../model/calendar';
import { andList, sentenceCase } from '../model/words';
import { sunHoursAnswerFor } from '../model/onboarding-answers';
import { PLANTER_SIZE_NAME, READY_TO_PICK, SUN_HOURS_LABEL } from './setup/onboarding-copy';
import type { PlantAction } from './plant-actions';
import type { GroupState } from './stage/growth-stage';

export const GARDEN_HEADING = 'Garden';

export const COULD_NOT_REACH_YOUR_GARDEN = "Can't load your garden";

export const YOUR_GARDEN_IS_SAFE =
  "You're offline. Your garden is safe. I'll try again when you're back online.";

export const COULD_NOT_OPEN_YOUR_GARDEN = "Can't open your garden";

export const YOUR_GARDEN_IS_UNTOUCHED =
  'Your garden is safe. Something went wrong on my side. Try again tomorrow.';

export const COULD_NOT_OPEN_YOUR_GARDEN_JUST_NOW = "Can't open your garden right now";

export const YOUR_GARDEN_IS_SAFE_AND_WORTH_ASKING_AGAIN =
  'Your garden is safe. Something went wrong on my side. Try again.';

export const COULD_NOT_CHECK_YOUR_WEATHER = "Can't get the weather";

export const YOUR_GARDEN_IS_HERE_AND_THE_PLAN_IS_NOT =
  "Your garden is here, but I need the forecast to plan tasks. I'll try again when you're online.";

export const TRY_YOUR_GARDEN_AGAIN = 'Try again';

export const TRYING_YOUR_GARDEN_AGAIN = 'Trying again…';

export const AT_THE_INDEX = 'All spaces';

export const UP_TO_GARDEN = 'Garden';

export const DISCARD_YOUR_PICKS = 'Discard your picks?';

export const PICKS_WILL_NOT_BE_KEPT = 'Leaving now means the plants you picked are not added.';

export const DISCARD_PICKS = 'Discard';

export const KEEP_PICKING = 'Keep picking';

export const TASKS = 'Tasks';

export const NOTHING_ASKING_FOR_THIS_PLANT = 'Nothing to do for this plant today.';

export const ADD_A_SPACE = 'Add a space';

export const ADD_A_PLANT = 'Add a plant';

export const BEST_FIT = 'Best fit';

export const MORE_THAN_ONE_CONTAINER_FITS =
  "More than one container fits. I've marked the best one.";

export const EACH_ONE_IS_FULL = 'Each one is full.';

export function whereShouldIPutLine(plants: number): string {
  return plants === 1 ? 'Where should I put it?' : 'Where should I put them?';
}

export const SETTINGS = 'Settings';

export const SETTINGS_FOR_THIS_SPACE = 'Settings for this space';

export const WHAT_YOU_CALL = 'Name';

export const CHANGE_WHAT_YOU_CALL = 'Rename';

export const CALL_IT_THAT = 'Save';

export const THAT_IS_HOW_MANY = 'Save';

export const NOTHING_TO_CALL_IT_YET = 'Enter a name.';

export function longerThanAName(cap: number): string {
  return `Use ${String(cap)} characters or fewer.`;
}

export const EDIT_NOT_SAVED_HEADING = "Couldn't save your change";

export const EDIT_NOT_SAVED_SENTENCE = "I'll keep trying. Your other changes are saved.";

export const NO_NAME_HEADING = 'This was removed';

export const NO_NAME_SENTENCE =
  'It was removed while this screen was opening. Nothing else changed.';

export function nameCounter(used: number, cap: number): string {
  return `${String(used)}/${String(cap)}`;
}

export const NO_WEEK_HEADING = 'Set Your time in You to plan this week';

export const NO_WEEK_SENTENCE = 'I need it to decide how many tasks to give you.';

export const NO_SPACE_HEADING = 'This space was deleted';

export const NO_SPACE_SENTENCE =
  'It was deleted while this screen was opening. The rest of your garden is fine.';

export const ONE_FEWER = 'One fewer';
export const ONE_MORE = 'One more';

export const BACK_FROM_NAME = 'Back';

export const BACK_FROM_SETTINGS = 'Back';

export const BACK_FROM_RESTING = 'Back';

export const BACK_FROM_CONTAINERS = 'Back';

export const BACK_FROM_SUN = 'Back';

export const BACK_FROM_GOAL = 'Back';

export const BACK_FROM_CONTAINER_ANSWER = 'Back';

export const BACK_FROM_PLANT = 'Back';

export const BACK_FROM_SETUP = 'Back';

export const NEEDS_YOU_THIS_WEEK = 'Needs you this week';
export const GROWING_QUIETLY = 'No tasks today';

export const NOTHING_DATED = 'No tasks planned';

export function gardenMeta(spaces: number, plants: number): string {
  return `${String(spaces)} ${spaces === 1 ? 'space' : 'spaces'} · ${plantCountLabel(plants)}`;
}

export const CAPTION_JOINER = ' · ';

export function spaceMeta(exposure: string, sunHours: number | undefined): string {
  const answer = sunHoursAnswerFor(sunHours);
  const sun = answer === 'not_sure' ? null : `${SUN_HOURS_LABEL[answer]} of sun`;
  const parts = [exposure, sun];
  return parts.filter((part) => part !== null).join(CAPTION_JOINER);
}

export function alreadyHereLine(names: readonly string[]): string {
  return `Already here: ${names.join(', ')}`;
}

export function inContainerCaption(containers: readonly string[]): string {
  return `In ${containers.join(', ')}`;
}

function addedWhat(names: readonly string[]): string {
  return names.length === 1 ? `${names[0] ?? ''} added` : `${String(names.length)} plants added`;
}

export function plantsAddedLine(names: readonly string[], containers: readonly string[]): string {
  const [only] = containers;
  return containers.length === 1 ? `${addedWhat(names)} to ${only ?? ''}` : addedWhat(names);
}

export const SEE_HOW_THIS_PLANT_IS_DOING = 'See how this plant is doing';

export function plantCountLabel(count: number): string {
  return `${count} ${count === 1 ? 'plant' : 'plants'}`;
}

export function plantStandsIn(spaceName: string, container: string | null): string {
  return container === null ? spaceName : [spaceName, container].join(CAPTION_JOINER);
}

export const SEE_WHAT_THIS_CONTAINER_IS = 'Container details';

export const COMING_UP = 'Coming up';

export const NOTHING_COMING_UP = 'Nothing is planned for this plant yet.';

export const NOTHING_ELSE_COMING_UP = 'Nothing else planned yet.';

export const HOW_MANY = 'How many';

export const MORE_OPTIONS = 'More options';

export const CLOSE_THIS_MENU = 'Close this menu';

export const ADD_TO_THIS_SPACE = 'Add to this space';

export const PLANT_ACTION_LABEL: Readonly<Record<PlantAction, string>> = {
  died: 'It died',
  'pulled-out': 'I pulled it out',
  finished: "It's finished",
  count: 'Change how many',
  stage: 'Change how far along it is',
  move: 'Move it',
  remove: 'Remove it',
};

export const HOW_MANY_PLANTS = 'How many plants?';

export const PLANTS_COUNTED = 'plants';

export const BACK_FROM_CHANGE_COUNT = 'Back';

export const THAT_IS_HOW_MANY_NOW = 'Save';

export const HOW_FAR_ALONG = 'How far along is it?';

export const BACK_FROM_STAGE = 'Back';

export const PICK_THE_STAGE = 'Pick the stage it has really reached. I plan its tasks from there.';

export const IT_HAS_REACHED = 'It has reached';

interface StageName {
  readonly label: string;
  readonly helper: string | null;
  readonly reached: string;
}

const STAGE_NAMES: Readonly<Partial<Record<StageKey, StageName>>> = {
  sown: { label: 'Sown', helper: 'Nothing showing yet', reached: 'is sown' },
  germinated: { label: 'Up', helper: 'First shoots', reached: 'is up' },
  seedling: { label: 'Seedling', helper: 'True leaves', reached: 'is a seedling' },
  vegetative: { label: 'Growing', helper: null, reached: 'is growing' },
  flowering: { label: 'Flowering', helper: null, reached: 'is flowering' },
  fruiting: { label: 'Fruiting', helper: null, reached: 'is fruiting' },
  harvest: { label: 'Ready', helper: READY_TO_PICK, reached: 'is ready' },
};

const STAGE_ON_STRIP_OTHERS: Readonly<Partial<Record<StageKey, string>>> = {
  senescence: 'Finishing',
  establishment: 'Settling in',
  dormant: 'Resting',
  bud_break: 'Growing',
};

const STRIP_PLANNED = 'Planned';

export function stripStageWord(stage: StageKey | null): string {
  if (stage === null) return STRIP_PLANNED;
  return STAGE_NAMES[stage]?.label ?? STAGE_ON_STRIP_OTHERS[stage] ?? STRIP_PLANNED;
}

export function stripPotLabel(cropName: string, stage: string): string {
  return `${cropName}, ${stage.toLowerCase()}. Open it.`;
}

export function stageName(stage: StageKey): StageName | null {
  return STAGE_NAMES[stage] ?? null;
}

export function stageReached(cropName: string, stage: StageKey): string | null {
  const name = STAGE_NAMES[stage];
  return name === undefined ? null : `${sentenceCase(cropName)} ${name.reached}`;
}

export function stageLabel(stage: StageKey): string {
  const name = STAGE_NAMES[stage];
  if (name === undefined) throw new Error(`No stage name for ${stage}`);
  return name.label;
}

export function plantEndedSentence(status: PlantingStatus, on: string | null): string {
  const when = on === null ? '' : ` on ${calendarDayAndShortMonth(on)}`;
  if (status === 'failed') return `It didn't make it${when}. I've stopped giving you tasks for it.`;
  if (status === 'removed')
    return `You pulled it out${when}. I've stopped giving you tasks for it.`;
  return `It was finished${when}. I've stopped giving you tasks for it.`;
}

export const SO_FAR = 'So far';

export const STILL_TO_COME = 'Still to come';

const ROOM_BY_BASIS: Readonly<Record<CapacityBasis, (room: number) => string>> = {
  the_ground_at_its_spacing: (room) =>
    `Room for ${String(room)} more ${room === 1 ? 'plant' : 'plants'} here.`,
  the_ground_at_a_borrowed_spacing: (room) =>
    `Room for about ${String(room)} more ${room === 1 ? 'plant' : 'plants'} here.`,
  one_for_each_container: (room) =>
    `Room for ${String(room)} more ${room === 1 ? 'plant' : 'plants'} here, one in each.`,
};

const NO_ROOM_BY_BASIS: Readonly<Record<CapacityBasis, string>> = {
  the_ground_at_its_spacing: 'No room left here.',
  the_ground_at_a_borrowed_spacing: 'No room left here.',
  one_for_each_container: 'No room left. Each one already has a plant.',
};

function thatWouldMakeLine(total: number): string {
  return `That makes ${String(total)} in total.`;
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

export const FULL_ON_THE_ROW = 'Each container that suits it is full.';

export function roomOnTheRowLine(count: number, basis: CapacityBasis): string {
  if (count > NO_ROOM_LEFT) return ROOM_BY_BASIS[basis](count);
  return `${NO_ROOM_BY_BASIS[basis]} ${PLANT_HERE_ANYWAY}`;
}

export function howManyOfLine(cropName: string): string {
  return `How many ${cropName.toLowerCase()} plants?`;
}

export function moreThanFitsLine(room: number, basis: CapacityBasis): string {
  if (room <= NO_ROOM_LEFT) return roomOnTheRowLine(room, basis);
  return `Only ${String(room)} ${room === 1 ? 'plant fits' : 'plants fit'} here. ${PLANT_HERE_ANYWAY}`;
}

export function noCountForTheKindLine(cropName: string): string {
  return `${cropName} doesn't grow in this kind of container, so I can't say how many fit.`;
}

export function noCountForTheDepthLine(cropName: string): string {
  return `This one isn't deep enough for ${cropName}.`;
}

export function indexSummary(asking: number, quiet: number): string | null {
  if (asking === 0) return null;
  const spaces = asking === 1 ? 'space needs' : 'spaces need';
  const needing = `${String(asking)} ${spaces} you this week.`;
  if (quiet === 0) return needing;
  const rest = quiet === 1 ? 'other one is fine' : `other ${String(quiet)} are fine`;
  return `${needing} The ${rest}.`;
}

export const FIND_A_SPACE = 'Find a space';

export const NOTHING_BY_THAT_NAME = 'No spaces match';
export const NOTHING_BY_THAT_NAME_SENTENCE = 'Clear the search to see all your spaces.';

export function foundSummary(shown: number, all: number): string {
  return `Showing ${String(shown)} of ${String(all)} spaces`;
}

export const LATE = 'Late';

export const CHIP_VERB_BY_FAMILY: Readonly<Partial<Record<TaskFamily, string>>> = {
  'sow.indoor': 'Sow',
  'sow.direct': 'Sow',
  'sow.succession': 'Sow',
  transplant: 'Transplant',
  harden_off: 'Harden off',
  'water.outdoor': 'Water',
  'water.indoor': 'Water',
  'water.greenhouse': 'Water',
  thin: 'Thin',
  harvest: 'Pick',
  acquire: 'Get',
  'observe.confirm': 'Check',
};

export function groupCaption(size: string, plants: string): string {
  return [size, plants].join(CAPTION_JOINER);
}

export const EXPOSURE_WORDS = {
  outdoor: 'Outdoors',
  greenhouse: 'Greenhouse',
  indoor: 'Indoors',
} as const;

export function nextOn(day: string): string {
  return `Next ${day}`;
}

export const WHAT_YOU_NEED_TO_GET = 'What you need to get';

export const HAVE_IT = 'I have it';
export const NEED_IT = 'I need it';

export const GROWS_IN = 'Grows in';
export const FILL = 'Soil';
export const SPACING = 'Spacing';

export const SHOW_WHAT_IT_NEEDS = 'What it needs';

export const HIDE_WHAT_IT_NEEDS = 'Hide';

export const HIDE_THE_REASON = 'Hide why now';

export const NOTHING_CURATED = 'Not known for this plant.';

export function putOnTheListLabel(outstanding: number): string | null {
  if (outstanding <= 0) return null;
  return `Add ${String(outstanding)} to my tasks`;
}

export const MARK_THEM_OFF = 'Tap Done on each task when you have it.';

export const NOTHING_OUTSTANDING = 'You have everything these plants need.';

export const SEE_WHAT_YOU_NEED = 'See the list';

export const HIDE_THE_LIST = 'Hide';

export function planterQuestionHeading(count: number): string {
  if (count === 1) return 'Do you have a planter for this plant?';
  return `Do you have planters for these ${String(count)} plants?`;
}

export function planterQuestionNames(cropNames: readonly string[]): string {
  return `${sentenceCase(andList(cropNames.map((name) => name.toLowerCase())))}.`;
}

export function plantersLine(count: number, cropNames: readonly string[]): string {
  const names = andList(cropNames.map((name) => name.toLowerCase()));
  return count === 1 ? `Planter for ${names}` : `Planters for ${names}`;
}

export const I_HAVE_THEM = 'I have them';

export const I_NEED_THEM = 'I need them';

export const I_HAVE_SOME_OF_THEM = 'I have some of them';

export const PLANTER_QUESTION_LINE = "If you need planters, I'll add getting them to your tasks.";

export const SAY_WHAT_YOU_HAVE = 'Tell me what you have and what you need.';

export const PLAN_THIS_YEAR = 'Plan this year';

export const CHOOSE_PLANTS = 'Choose plants';

export function chooseWhatToGrowIn(spaceName: string): string {
  return `Choose what to grow in ${spaceName}.`;
}

const NOT_PLANTED_YET = 'not planted yet';

function tallyPlanned(cropName: string): string {
  return `${cropName}, ${NOT_PLANTED_YET}`;
}

const FINISHED = 'finished';

const DIED = 'died';

const PULLED_OUT = 'pulled out';

const TOO_LATE_TO_SOW = 'too late to sow';

const DONE_FOR_THE_SEASON = 'done for the season';

const INSTEAD_OF_A_COUNT: Readonly<Record<GroupState, string | null>> = {
  planned: null,
  sown: null,
  growing: null,
  finished: FINISHED,
  failed: DIED,
  'pulled-out': PULLED_OUT,
  shut: TOO_LATE_TO_SOW,
  spent: DONE_FOR_THE_SEASON,
};

export function plantStatusLine(state: GroupState): string | null {
  const status = state === 'planned' ? NOT_PLANTED_YET : INSTEAD_OF_A_COUNT[state];
  return status === null ? null : sentenceCase(status);
}

export function plantSubtitle(
  status: string | null,
  spaceName: string,
  container: string | null,
): string {
  return [status, spaceName, container].filter((part) => part !== null).join(CAPTION_JOINER);
}

export function plantRowLabel(cropName: string, state: GroupState): string {
  const ending = INSTEAD_OF_A_COUNT[state];
  if (ending !== null) return `${cropName}, ${ending}`;
  if (state === 'planned') return tallyPlanned(cropName);
  return cropName;
}

const PICKED_STEP = 'Picked';

export const PLANTED = 'Planted';

export const SEEDS_SOWN = 'Seeds sown';

export const STAGE_BAR_STEPS: readonly string[] = [
  stageLabel('sown'),
  stageLabel('germinated'),
  stageLabel('vegetative'),
  stageLabel('harvest'),
  PICKED_STEP,
];

export const STAGE_BAR_STEPS_BOUGHT: readonly string[] = [
  PLANTED,
  stageLabel('vegetative'),
  stageLabel('harvest'),
  PICKED_STEP,
];

export const FAMILY_LABEL: Readonly<Partial<Record<TaskFamily, string>>> = {
  transplant: 'Planted out',
  thin: 'Thinned',
  harvest: 'First pick',
};

export function stageBarLabel(step: string, of: number, total: number): string {
  return `${step}, step ${String(of)} of ${String(total)}`;
}

export const READY_NOW = 'Ready now';

export function readyOnDay(day: string): string {
  return `Ready about ${day}`;
}

export const NOTHING_PLANTED = 'Nothing planted yet';

export const NOTHING_PLANTED_SENTENCE = 'Add a plant to get started.';

export function spacingLine(from: Measurement, to: Measurement, units: UnitPreferences): string {
  const low = formatMeasurement(from, units);
  const high = formatMeasurement(to, units);
  return low === high ? `${low} between plants.` : `${low} to ${high} between plants.`;
}

export function supportForEachPlant(support: string): string {
  return `a ${support} for each plant`;
}

export function orList(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} or ${String(items.at(-1))}`;
}

export const ENVIRONMENT = 'Conditions';
export const CONTENTS = "What's in it";

export const SUN = 'Sun';
export const CITY = 'Location';
export const COVER = 'Where it grows';

export const GROW_LIGHT = 'Grow light';

export const CONTAINERS = 'Containers';
export const SETUP = 'What you need';
export const GROWING_FOR = 'Growing for';
export const MOVES_YOUR_WHOLE_GARDEN = 'Moves your whole garden';

export const THERMOMETER = 'Thermometer';

export const HEATER = 'Heater';

const COVER_WORD = {
  outdoor: 'Outdoors',
  greenhouse: 'Greenhouse',
  indoor: 'Indoors',
} as const;

export function coverRowLabel(exposure: Exposure): string {
  return COVER_WORD[exposure];
}

export const VENTS = 'Vents';

export const RESTING_AND_REMOVING = 'Pause or delete';

export const PAUSING_AND_REMOVING_CONTAINERS = 'Pause or remove';

export const THINGS_GROW_AND_FENCES_GO_UP = 'Things change. Update these answers when they do.';

export const RESTING = 'Paused';
export const TASKS_ON = 'On';

export const TASKS_ROW = 'Tasks';

export function restingSinceLine(since: string): string {
  return `Paused since ${calendarDayAndShortMonth(since)}. No tasks for this space.`;
}

export function restedWhileAwayLine(since: string): string {
  return `I paused this space on ${calendarDayAndShortMonth(since)} while you were away. No tasks for it.`;
}

export const START_PLANNING_AGAIN = 'Resume tasks for this space';

export const AM_I_PLANNING_FOR_THIS_BED = 'Pause tasks for this space?';

export const REST_IT_AND_I_WILL_STOP = "If you pause it, I'll stop giving you tasks for it.";

export const YES_KEEP_IT_ON_MY_LIST = 'Keep tasks coming';

export const NO_LET_IT_REST = 'Pause tasks';

export const YOU_CAN_START_AGAIN =
  "You can resume any time. I'll ask what's still growing before I pick up again.";

export function shallIRestLine(spaceName: string): string {
  return `Pause ${spaceName}?`;
}

export function jobsHandedOverLine(jobs: number, since: string): string {
  const day = calendarDayAndShortMonth(since);
  if (jobs === 1) return `You haven't answered its task since ${day}.`;
  return `You haven't answered any of its ${String(jobs)} tasks since ${day}.`;
}

export const ONLY_YOU_KNOW_WHICH =
  "Maybe you're taking a break, or maybe you forgot. Either is fine.";

export const YES_LET_IT_REST = 'Yes, pause it';

export const NO_I_AM_STILL_TENDING = "No, I'm still looking after it";

export const RESTING_CHANGES_NOTHING =
  'Pausing only stops tasks. Your plants stay in the app, and you can resume any time.';

export const BACK_FROM_CONTAINER_RESTING = 'Back';

export const AM_I_PLANNING_FOR_THESE = 'Pause tasks for these plants?';

export const REST_THESE_AND_I_WILL_STOP =
  "If you pause them, I'll stop giving you tasks for their plants. Your time goes to the rest of your garden.";

export const YES_KEEP_THESE_ON_MY_LIST = 'Keep tasks coming';

export const NO_LET_THESE_REST = 'Pause tasks';

export const THIS_WHOLE_SPACE_IS_PAUSED = 'This whole space is paused';

export const NO_TASKS_WHILE_SPACE_PAUSED =
  "I'm not giving you tasks for any plants in a paused space. Resume the space to get them back.";

export const GO_TO_SPACE_PAUSE_SETTING = 'Go to space pause setting';

export function containerRestingClause(since: string): string {
  return `paused since ${calendarDayAndShortMonth(since)}`;
}

export function pickItUpLine(spaceName: string): string {
  return `Resume ${spaceName}?`;
}

export const I_STOPPED_WHILE_YOU_WERE_AWAY =
  'You were away for a whole season, so I paused this space.';

export const ONLY_YOU_KNOW_WHAT_IS_OUT_THERE = "Take a look at it. Only you know what's there now.";

export const YES_PICK_IT_UP = 'Yes, resume';

export const NO_LEAVE_IT_RESTING = 'No, keep it paused';

export const STILL_GROWING = 'Still growing';

export const HARVESTED = 'Finished';

export const GONE = 'Gone';

export const FURTHER_ALONG = "It's further along";

export const HIDE_THE_STAGES = 'Hide the stages';

export const NONE_MADE_IT = 'None of these made it';

export function resumeLead(spaceName: string): string {
  return `Before I resume ${spaceName}, tell me what's still growing.`;
}

export const CHECK_IN_TITLE = "What's still growing";

export const CHECK_IN_LEFT_ALONE =
  "Anything you don't answer stays as it is. You can change it later from the plant's screen.";

export const BACK_FROM_CHECK_IN = 'Back';

export const CHECK_IN_DONE = 'Done';

export function spokenForPlant(plantName: string, label: string): string {
  return `${plantName}: ${label}`;
}

export const ADD_A_CONTAINER = 'Add a container';

export function containerAdded(label: string): string {
  return `${sentenceCase(label)} added`;
}

export const CONTAINER = 'Container';
export const SIZE = 'Size';

export const QUANTITY = 'Quantity';
export const NAME = 'Name';

export const VOLUME = 'Volume';

export function volumeLine(amount: string, quantity: number): string {
  return quantity > 1 ? `About ${amount} each` : `About ${amount}`;
}

export const PLANTS = 'Plants';

const NONE = 'None';

export const NOT_SAID_YET = 'Not set';

export const TAKE_THESE_OUT = 'Remove these';

export function takeThisOut(noun: string): string {
  return `Remove this ${noun}`;
}

export function plantsGoTooLine(plants: number, containers: number): string {
  const one = containers === 1;
  if (plants === 0) return one ? 'Nothing is growing in it' : 'Nothing is growing in them';
  const noun = plants === 1 ? 'plant' : 'plants';
  return `${one ? 'Its' : 'Their'} ${String(plants)} ${noun} will be removed too`;
}

export function plantNamesValue(names: readonly string[]): string {
  const [first, ...rest] = names;
  if (first === undefined) return NONE;
  return [first, ...rest.map((name) => name.toLowerCase())].join(', ');
}

export const NOTHING_IN_THEM_YET = 'nothing in them yet';

export const NOTHING_IN_THEM_NOW = 'nothing in them now';

export const NOTHING_GROWING_YET = 'Nothing growing yet';

export const NOTHING_GROWING_NOW = 'Nothing growing now';

const SIZE_NOT_SAID_YET = 'size not set';

export function containerSizeClause(size: {
  readonly depth: string | null;
  readonly length: string | null;
  readonly width: string | null;
  readonly planter: PlanterSize | null;
}): string {
  const said = [
    size.planter === null
      ? acrossClause(size.length, size.width)
      : PLANTER_SIZE_NAME[size.planter].toLowerCase(),
    size.depth?.toLowerCase() ?? null,
  ];
  const clauses = said.filter((clause) => clause !== null);
  return clauses.length === 0 ? SIZE_NOT_SAID_YET : clauses.join(', ');
}

function acrossClause(length: string | null, width: string | null): string | null {
  if (length === null || width === null) return null;
  return `${length.toLowerCase()} by ${width.toLowerCase()}`;
}

export const BACK_FROM_MOVE = 'Back';

export function whereIsItStandingLine(plantName: string): string {
  return `Where is the ${plantName} now?`;
}

export const ITS_TASKS_MOVE_WITH_IT = 'Its tasks will move with it.';

export const MOVE_IT_AND_EVERYTHING_FOLLOWS = `Pick the container it's in now. ${ITS_TASKS_MOVE_WITH_IT}`;

export const NOTHING_HERE_LOOKS_RIGHT =
  "None of these seem to suit it. Pick the one it's really in.";

export const YOU_CAN_MOVE_IT_AGAIN = 'You can move it again later.';

export const NOTHING_THERE_LOOKS_RIGHT = 'None of these seem to suit it. You can still pick one.';

export function whereShouldItGoLine(plantName: string): string {
  return `Where should the ${plantName} go?`;
}

export const ITS_TASKS_FOLLOW_IT =
  "I'll plan its tasks again for the place it goes to. Indoors, in a greenhouse or outdoors, the timing changes.";

export function movedToLine(placeName: string): string {
  return `Moved to ${placeName}`;
}

export function roomForLine(room: number): string {
  return `Room for ${String(room)}`;
}

export const NO_ROOM_THERE = 'No room';

export const WHICH_CONTAINER = 'Which container?';

export function spaceChoiceLabel(spaceName: string, exposure: Exposure): string {
  return [spaceName, COVER_WORD[exposure]].join(CAPTION_JOINER);
}

export function nowhereToPutHeading(count: number): string {
  return count === 1 ? 'No room for it' : 'No room for them';
}

export function nowhereToPutSomeLine(names: readonly string[]): string {
  const them = names.length === 1 ? 'it' : 'them';
  return `Nothing in this space suits ${orList(names.map((name) => `the ${name}`))}. Add a container that does, then add ${them}.`;
}

export function fullForLine(names: readonly string[]): string {
  const them = names.length === 1 ? 'it' : 'them';
  return `Each container that suits ${orList(names.map((name) => `the ${name}`))} is full. Add a container, then add ${them}.`;
}

export function nowhereToPutAnyLine(names: readonly string[]): string {
  return `Nothing in this space suits ${orList(names.map((name) => `the ${name}`))}. Add a container that does, or pick a plant that fits this space.`;
}

export const DELETE_SPACE_ROW = {
  label: 'Delete this space',
  under: 'Its plants and tasks are deleted too',
} as const;

export const START_OVER_ROW = {
  label: 'Start over',
  under: 'Clears your garden and takes you back to setup',
} as const;

export const ASK_BEFORE_STARTING_OVER = 'Asks you to type a phrase first, then clears your garden';

export const ASK_BEFORE_THIS_SPACE_GOES = 'Asks before deleting';
