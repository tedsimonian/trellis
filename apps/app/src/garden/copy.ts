import {
  NO_BREAK_SPACE,
  type CalendarDay,
  type Exposure,
  type GreenhouseProfile,
  type PlantingStatus,
  type StageKey,
  type TaskFamily,
} from '@trellis/domain';
import type { CapacityBasis } from '@trellis/task-engine';

import { calendarDayAndShortMonth, dayAndMonth } from '../model/calendar';
import { andList, sentenceCase, spaceInSentence } from '../model/words';
import { sunHoursAnswerFor } from '../model/onboarding-answers';
import { READY_TO_PICK, SUN_HOURS_LABEL } from './setup/onboarding-copy';
import type { PlantAction } from './plant-actions';
import type { GroupState } from './stage/growth-stage';
import type { PlantsStanding } from '../model/plant-count';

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

export const UP_TO_GARDEN = 'Garden';

export const DISCARD_YOUR_PICKS = 'Discard your picks?';

export const PICKS_WILL_NOT_BE_KEPT = 'Leaving now means the plants you picked are not added.';

export const DISCARD_PICKS = 'Discard';

export const KEEP_PICKING = 'Keep picking';

export const TASKS = 'Tasks';

export const NOTHING_ASKING_FOR_THIS_PLANT = 'Nothing to do for this plant today.';

export const ADD_A_SPACE = 'Add a space';

export const ADD_A_PLANT = 'Add a plant';

export function addCropsLine(cropNames: readonly string[]): string {
  return `Add ${andList(cropNames.map((name) => name.toLowerCase()))}`;
}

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

export const NO_WEEK_HEADING = 'Set how much time you have, in You';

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

export function plantsStandingLabel(standing: PlantsStanding): string | null {
  const { growing, planned } = standing;
  if (planned === 0) return growing === 0 ? null : plantCountLabel(growing);
  if (growing === 0) return `${String(planned)} planned`;
  return `${String(growing)} growing, ${String(planned)} planned`;
}

export function gardenMeta(spaces: number, plants: PlantsStanding): string {
  const noun = spaces === 1 ? 'space' : 'spaces';
  const standing = plantsStandingLabel(plants) ?? plantCountLabel(0);
  return `${String(spaces)} ${noun} · ${standing}`;
}

export const CAPTION_JOINER = ' · ';

const HEATED = 'Heated';
const NOT_HEATED = 'Not heated';

export function heatedWord(glass: GreenhouseProfile | undefined): string | null {
  if (glass === undefined) return null;
  return glass.heating === 'none' ? NOT_HEATED : HEATED;
}

export function spaceMeta(
  exposure: string,
  heated: string | null,
  sunHours: number | undefined,
): string {
  const answer = sunHoursAnswerFor(sunHours);
  const sun = answer === 'not_sure' ? null : `${SUN_HOURS_LABEL[answer]} of sun`;
  const parts = [exposure, heated, sun];
  return parts.filter((part) => part !== null).join(CAPTION_JOINER);
}

const ALREADY_HERE = 'Already here';

export function inContainerCaption(containers: readonly string[]): string {
  if (containers.length === 0) return ALREADY_HERE;
  return `Already in ${containers.join(', ')}`;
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
  return `${count}${NO_BREAK_SPACE}${count === 1 ? 'plant' : 'plants'}`;
}

export function plantStandsIn(spaceName: string, container: string | null): string {
  return container === null ? spaceName : [spaceName, container].join(CAPTION_JOINER);
}

export function plantAndPlace(
  cropName: string,
  spaceName: string,
  container: string | null,
): string {
  return [sentenceCase(cropName), plantStandsIn(spaceName, container)].join(CAPTION_JOINER);
}

export const SEE_WHAT_THIS_CONTAINER_IS = 'Container details';

export const COMING_UP = 'Coming up';

export const IF_YOU_HAVENT_ANSWERED = "If you haven't answered";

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
  'bring-back': 'Bring it back',
  'add-again': 'Add it again as already growing',
  count: 'Change how many',
  stage: 'Change how far along it is',
  move: 'Move it',
  remove: 'Remove it',
};

export function broughtBack(cropName: string): string {
  return `${sentenceCase(cropName)} is back. I'll plan its tasks again.`;
}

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
  vegetative: { label: 'Growing', helper: 'Growing well', reached: 'is growing' },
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

export const HIDE_THE_REASON = 'Hide why now';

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

export const PLANTER_QUESTION_LINE = "If you need planters, I'll add getting them to your tasks.";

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

export const ALREADY_GROWING_ROW = 'Already growing';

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

export const STAGE_BAR_STEPS_ALREADY_GROWING: readonly string[] = [
  stageLabel('seedling'),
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

export const ENVIRONMENT = 'Conditions';
export const CONTENTS = "What's in it";

export const SUN = 'Sun';
export const CITY = 'Location';
export const COVER = 'Where it grows';

export const GROW_LIGHT = 'Grow light';
export const GROW_LIGHT_CAPTION = 'I plan for the light it gives';

export const CONTAINERS = 'Containers';
export const SETUP = 'What you need';
export const GROWING_FOR = 'Growing for';
export const MOVES_YOUR_WHOLE_GARDEN = 'Moves your whole garden';

export const THERMOMETER = 'Thermometer';
export const THERMOMETER_CAPTION = 'So I can tell you temperatures to keep it at';

export const HEATER = 'Heater';
export const HEATER_CAPTION = 'Keeps frost out, so I plan it like indoors';

const COVER_WORD = {
  outdoor: 'Outdoors',
  greenhouse: 'Greenhouse',
  indoor: 'Indoors',
} as const;

export function coverRowLabel(exposure: Exposure): string {
  return COVER_WORD[exposure];
}

export const VENTS = 'Vents';
export const VENTS_CAPTION = 'I tell you when to open them on hot days';
export const VENTS_OFF_CAPTION = 'Off. Turn it on and I tell you when to open them on hot days';

export const RESTING_AND_REMOVING = 'Pause or delete';

export const THINGS_GROW_AND_FENCES_GO_UP = 'Things change. Update these answers when they do.';

export const RESTING = 'Paused';

export const TASKS_ROW = 'Tasks';

export const BACK_FROM_CONTAINER_RESTING = 'Back';

export const STILL_GROWING = 'Growing';

export const HARVESTED = 'Finished';

export const DIDNT_MAKE_IT = "Didn't make it";

export const FURTHER_ALONG = "It's further along";

export const HIDE_THE_STAGES = 'Hide the stages';

export const NONE_MADE_IT = 'None of these made it';

export const I_THINK_THESE_ENDED = 'I think these ended';

export function endedAfterLine(lastClearNight: CalendarDay): string {
  return `Ended some time after ${dayAndMonth(lastClearNight)}.`;
}

export function endedOnFrostLine(frostNight: CalendarDay): string {
  return `Frost on ${dayAndMonth(frostNight)}.`;
}

export function resumeLead(spaceName: string): string {
  return `Before I resume ${spaceInSentence(spaceName)}, tell me what's still growing.`;
}

export const CHECK_IN_TITLE = "What's still growing";

export const CHECK_IN_LEFT_ALONE = "Anything you don't answer stays as it is.";

export const CHECK_IN_CHANGE_LATER = "You can change it later from the plant's screen.";

export const BACK_FROM_CHECK_IN = 'Back';

export const CHECK_IN_DONE = 'Done';

export const CHECK_IN_SAVED = "Got it. I'll plan from your answers.";

export function tasksPausedFor(name: string): string {
  return `Tasks paused for ${spaceInSentence(name)}`;
}

export function tasksResumedFor(name: string): string {
  return `Tasks resumed for ${spaceInSentence(name)}`;
}

export function spokenForPlant(plantName: string, label: string): string {
  return `${plantName}: ${label}`;
}

export const ADD_A_CONTAINER = 'Add a container';

export function containerAdded(label: string): string {
  return `${sentenceCase(label)} added`;
}

export const CONTAINER = 'Container';
export const NAME = 'Name';

export const PLANTS = 'Plants';

export const NOT_SAID_YET = 'Not set';

export const NOTHING_GROWING_YET = 'Nothing growing yet';

export const NOTHING_GROWING_NOW = 'Nothing growing now';

export const BACK_FROM_MOVE = 'Back';

export function whereIsItStandingLine(plantName: string): string {
  return `Where is the ${plantName} now?`;
}

export const ITS_TASKS_MOVE_WITH_IT = 'Its tasks will move with it.';

export const MOVE_IT_AND_EVERYTHING_FOLLOWS = `Pick the container it's in now. ${ITS_TASKS_MOVE_WITH_IT}`;

export const NOTHING_HERE_LOOKS_RIGHT =
  "None of these seem to suit it. Pick the one it's really in.";

export const YOU_CAN_MOVE_IT_AGAIN = 'You can move it again later.';

export const NOTHING_THERE_LOOKS_RIGHT = 'None of these can take it. Add a container to move it.';

export function whereShouldItGoLine(plantName: string): string {
  return `Where should the ${plantName} go?`;
}

export const ITS_TASKS_FOLLOW_IT =
  "I'll plan its tasks again for the place it goes to. Indoors, in a greenhouse or outdoors, the timing changes.";

export function movedToLine(placeName: string): string {
  return `Moved to ${placeName}`;
}

export function needsRoomLine(needs: number, room: number): string {
  return `Needs ${String(needs)}, room for ${String(room)}. Lower how many to move it.`;
}

export const HERE_NOW = 'Here now';

export const NO_ROOM_THERE = 'No room';

export const DOES_NOT_SUIT_IT = "Doesn't suit it";

export const WHICH_CONTAINER = 'Which container?';

export function spaceChoiceLabel(spaceName: string, exposure: Exposure): string {
  return [spaceName, COVER_WORD[exposure]].join(CAPTION_JOINER);
}

export function orList(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} or ${String(items.at(-1))}`;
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
