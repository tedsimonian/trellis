import type {
  NativeStackNavigationProp,
  NativeStackScreenProps,
} from '@react-navigation/native-stack';
import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  type CalendarDay,
  type Container,
  containerTypeSchema,
  type GardenSpace,
  positiveInt,
  type PositiveInt,
  type SizeDimension,
  type UnitPreferences,
} from '@trellis/domain';

import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import { useAccount } from '../../account/account';
import { useClock } from '../../device/use-clock';
import type { FlowRoom } from '../../entitlement/caps';
import { ADDING_A_CONTAINER_IS_PAID } from '../../entitlement/copy';
import {
  addContainerQuestions,
  containerFrom,
  everythingIsAsked,
  NOTHING_SAID,
  withSizeSaid,
  type AddContainerAnswers,
  type ContainerAskScreenModel,
} from '../../garden/add-container';
import { growingListForContainer, opensTheGrowingList } from '../../garden/already-growing';
import { containerCountSaved, plantCountsWillChange } from '../../garden/containers/copy';
import { lengthIn } from '../../garden/containers/length-in';
import { useAddContainer } from '../../garden/containers/use-add-container';
import {
  containerAsk,
  containerList,
  containerScreenModel,
  containerSubtitle,
  containerSizeAfter,
  type ContainerQuestion,
} from '../../garden/containers/container-model';
import {
  ADD_A_CONTAINER,
  CONTAINERS,
  containerAdded,
  RESTING,
  tasksPausedFor,
} from '../../garden/copy';
import {
  containerAfterRestAnswer,
  containerRestingScreenModel,
} from '../../garden/rest/resting-model';
import type { Question } from '../../garden/questions';
import { dayStartOf, deviceDateOf } from '../../model/calendar';
import {
  plantCountChanges,
  type ContainerRef,
  type PlantCountChange,
} from '../../model/season-changes';
import { containerCountNoun } from '../../garden/space';
import { IT_IS_ALREADY_FILLED, type GrowingAnswer } from '../../model/onboarding-answers';
import { useSeason, useSeasonStore, type SeasonHandle } from '../../store/season';
import { useSnackbar, type SaySnackbar } from '../../ui/snackbar';
import { AddContainerGrowingScreen, AddContainerScreen } from '../add-container-screen';
import { AskScreen } from '../ask-screen';
import { ContainerListScreen, ContainerScreen } from '../containers-screen';
import { MissingAnswerScreen } from '../missing-answer-screen';
import { CapReachedScreen } from '../cap-reached-screen';
import { RestingScreen } from '../resting-screen';
import { backToSpace } from './back-to-space';
import type { GardenStackParamList } from './params';
import { useSpace } from './use-space';
import { useOpenRemoval } from './use-open-removal';
import { BACK } from '../../ui/copy';

interface SpaceAndContainer {
  readonly space: GardenSpace | undefined;
  readonly container: Container | undefined;
}

function useSpaceAndContainer(spaceId: string, containerId: string): SpaceAndContainer {
  const space = useSpace(spaceId);
  return { space, container: space?.containers.find((container) => container.id === containerId) };
}

export function ContainerListRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Containers'>): React.JSX.Element {
  const { spaceId } = route.params;
  const space = useSpace(spaceId);
  const back = (): void => {
    navigation.goBack();
  };

  if (space === undefined) {
    return (
      <MissingAnswerScreen backLabel={BACK} missing="space" onBack={back} title={CONTAINERS} />
    );
  }
  const list = containerList(space);
  return (
    <ContainerListScreen
      list={list}
      onAdd={() => {
        navigation.navigate('AddContainer', { spaceId });
      }}
      onBack={back}
      onOpen={(containerId) => {
        navigation.navigate('Container', { spaceId, containerId });
      }}
      subtitle={space.name}
      title={list.heading}
    />
  );
}

export function ContainerRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Container'>): React.JSX.Element {
  const { units } = useAccount();
  const season = useSeason();
  const openRemoval = useOpenRemoval();
  const { spaceId, containerId } = route.params;
  const { space, container } = useSpaceAndContainer(spaceId, containerId);
  const back = (): void => {
    navigation.goBack();
  };

  if (space === undefined || container === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK}
        missing={space === undefined ? 'space' : 'named'}
        onBack={back}
        title={CONTAINERS}
      />
    );
  }
  const openAnswer = (ask: ContainerQuestion): void => {
    navigation.navigate('ContainerAnswer', { spaceId, containerId, ask });
  };
  return (
    <ContainerScreen
      waysOut={{
        onCount: () => {
          openAnswer('count');
        },
        onLabel: () => {
          navigation.navigate('Name', { spaceId, containerId });
        },
        onType: () => {
          openAnswer('type');
        },
        onSize: openAnswer,
        onFilled: () => {
          openAnswer('alreadyFilled');
        },
        onResting: () => {
          navigation.navigate('ContainerResting', { spaceId, containerId });
        },
        onRemove: () => {
          openRemoval({ kind: 'container', spaceId, containerId });
        },
      }}
      groups={containerScreenModel(space, container, units.preferences, season.crops)}
      onAddPlant={() => {
        navigation.navigate('AddPlanting', { spaceId, containerId });
      }}
      onBack={back}
      subtitle={containerSubtitle(container, units.preferences)}
      title={container.label}
    />
  );
}

export function ContainerRestingRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'ContainerResting'>): React.JSX.Element {
  const store = useSeasonStore();
  const say = useSnackbar();
  const today = deviceDateOf(useClock());
  const { spaceId, containerId } = route.params;
  const { space, container } = useSpaceAndContainer(spaceId, containerId);
  const back = (): void => {
    navigation.goBack();
  };

  if (container === undefined || space === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK}
        missing={space === undefined ? 'space' : 'named'}
        onBack={back}
        title={RESTING}
      />
    );
  }
  return (
    <RestingScreen
      onAnswer={(answer) => {
        if (answer === 'space') {
          navigation.replace('Resting', { spaceId });
          return;
        }
        const resting = containerAfterRestAnswer(container, answer, today).resting_since ?? null;
        store.restContainer({ spaceId, containerId }, resting, today);
        if (resting !== null) say(tasksPausedFor(container.label));
        back();
      }}
      onBack={back}
      state={containerRestingScreenModel(space, container)}
      title={container.label}
    />
  );
}

export function ContainerAnswerRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'ContainerAnswer'>): React.JSX.Element {
  const { units } = useAccount();
  const { spaceId, containerId, ask } = route.params;
  const { space, container } = useSpaceAndContainer(spaceId, containerId);
  const asked = container === undefined ? null : containerAsk(container, ask, units.preferences);
  const answers = useContainerAnswers(spaceId, space, ask);
  const back = (): void => {
    navigation.goBack();
  };

  if (container === undefined || asked === null) {
    return (
      <MissingAnswerScreen
        backLabel={BACK}
        missing={space === undefined ? 'space' : 'named'}
        onBack={back}
        title={CONTAINERS}
      />
    );
  }
  return (
    <AskScreen
      ask={{ ...asked, note: null }}
      backLabel={BACK}
      consequenceOf={(count) => answers.consequenceOf(container, count)}
      onAnswer={(value) => {
        answers.answer(container, value);
        back();
      }}
      onBack={back}
      title={container.label}
    />
  );
}

interface ContainerAnswer {
  readonly store: SeasonHandle;
  readonly say: SaySnackbar;
  readonly container: Container;
  readonly answered: ContainerRef;
  readonly value: string;
  readonly today: CalendarDay;
  readonly units: UnitPreferences;
  readonly changesFor: (count: PositiveInt) => readonly PlantCountChange[];
}

type WriteContainerAnswer = (answer: ContainerAnswer) => void;

function resizeBy(dimension: SizeDimension | 'planterSize'): WriteContainerAnswer {
  return ({ store, container, answered, value, today, units }) => {
    store.setContainerSize(answered, containerSizeAfter(container, dimension, value, units), today);
  };
}

const ANSWER_BY_QUESTION: Readonly<Record<ContainerQuestion, WriteContainerAnswer>> = {
  count: ({ store, say, container, answered, value, today, changesFor }) => {
    const count = positiveInt(Number(value));
    const changes = changesFor(count);
    store.setContainerCount(answered, count, today);
    const noun = containerCountNoun(container.kind, count);
    say(containerCountSaved(container.label, count, noun, changes));
  },
  type: ({ store, answered, value, today }) => {
    store.setContainerType(answered, containerTypeSchema.parse(value), today);
  },
  alreadyFilled: ({ store, answered, value, today }) => {
    store.setContainerFilled(answered, value === IT_IS_ALREADY_FILLED, today);
  },
  length: resizeBy('length'),
  width: resizeBy('width'),
  depth: resizeBy('depth'),
  planterSize: resizeBy('planterSize'),
};

function useContainerAnswers(
  spaceId: string,
  space: GardenSpace | undefined,
  ask: ContainerQuestion,
): {
  readonly consequenceOf: (container: Container, count: number) => string | null;
  readonly answer: (container: Container, value: string) => void;
} {
  const { units } = useAccount();
  const store = useSeasonStore();
  const season = useSeason();
  const say = useSnackbar();
  const today = deviceDateOf(useClock());
  const changesFor = (container: Container, count: number): readonly PlantCountChange[] =>
    space === undefined
      ? []
      : plantCountChanges(space, container.id, positiveInt(count), season.crops);
  return {
    consequenceOf: (container, count) => plantCountsWillChange(changesFor(container, count)),
    answer: (container, value) => {
      ANSWER_BY_QUESTION[ask]({
        store,
        say,
        container,
        answered: { spaceId, containerId: container.id },
        value,
        today,
        units: units.preferences,
        changesFor: (count) => changesFor(container, count),
      });
    },
  };
}

function useLeaveForSpace(
  navigation: NativeStackNavigationProp<GardenStackParamList>,
  spaceId: string,
): (container: Container) => void {
  const say = useSnackbar();
  return (container) => {
    backToSpace(navigation, spaceId, true, { containerId: container.id });
    say(containerAdded(container.label));
  };
}

interface GrowingContainerRouteProps {
  readonly space: GardenSpace;
  readonly said: AddContainerAnswers;
  readonly question: ContainerAskScreenModel;
  readonly questions: readonly ContainerAskScreenModel[];
  readonly onBack: () => void;
  readonly onFinish: (named: readonly GrowingAnswer[]) => void;
}

function GrowingContainerRoute({
  space,
  said,
  question,
  questions,
  onBack,
  onFinish,
}: GrowingContainerRouteProps): React.JSX.Element {
  const { units } = useAccount();
  const season = useSeason();
  const today = deviceDateOf(useClock());
  const container = containerFrom(space, said, units.preferences);
  if (container === null) {
    return (
      <MissingAnswerScreen
        backLabel={BACK}
        missing="space"
        onBack={onBack}
        title={ADD_A_CONTAINER}
      />
    );
  }
  return (
    <AddContainerGrowingScreen
      list={growingListForContainer({
        space,
        container,
        climate: season.climate,
        catalogue: CATALOGUE,
        depthOf: (centimetres) => lengthIn(centimetres, units.preferences),
        today: dayStartOf(today),
      })}
      onBack={onBack}
      onFinish={onFinish}
      question={question}
      questions={questions}
    />
  );
}

function onwardFrom(
  navigation: NativeStackNavigationProp<GardenStackParamList>,
  space: GardenSpace,
  at: number,
  add: (answers: AddContainerAnswers) => void,
): (answered: AddContainerAnswers) => void {
  return (answered) => {
    if (everythingIsAsked(space, answered, at)) {
      add(answered);
      return;
    }
    navigation.push('AddContainer', { spaceId: space.id, at: at + 1, said: answered });
  };
}

function questionsIn(
  space: GardenSpace | undefined,
  said: AddContainerAnswers,
): readonly ContainerAskScreenModel[] {
  return space === undefined ? [] : addContainerQuestions(space, said);
}

export function AddContainerRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'AddContainer'>): React.JSX.Element {
  const { spaceId, at = 0, said = NOTHING_SAID, naming = false } = route.params;
  const space = useSpace(spaceId);
  const { capReached, room, add } = useAddContainer(space, useLeaveForSpace(navigation, spaceId));
  const questions = questionsIn(space, said);
  const question = questions[at];
  const back = (): void => {
    navigation.goBack();
  };

  if (capReached !== null) {
    return (
      <CapReachedScreen
        body={ADDING_A_CONTAINER_IS_PAID}
        onBack={back}
        reached={capReached}
        title={ADD_A_CONTAINER}
      />
    );
  }
  if (space === undefined || question === undefined) {
    return (
      <MissingAnswerScreen backLabel={BACK} missing="space" onBack={back} title={ADD_A_CONTAINER} />
    );
  }
  return (
    <ContainerStepRoute
      add={add}
      at={at}
      naming={naming}
      navigation={navigation}
      onBack={back}
      question={question}
      questions={questions}
      room={room}
      said={said}
      space={space}
    />
  );
}

function ContainerStepRoute({
  navigation,
  space,
  at,
  said,
  naming,
  question,
  questions,
  room,
  add,
  onBack,
}: {
  readonly navigation: NativeStackNavigationProp<GardenStackParamList>;
  readonly space: GardenSpace;
  readonly at: number;
  readonly said: AddContainerAnswers;
  readonly naming: boolean;
  readonly question: ContainerAskScreenModel;
  readonly questions: readonly ContainerAskScreenModel[];
  readonly room: FlowRoom;
  readonly add: (answers: AddContainerAnswers) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const { units } = useAccount();
  if (naming) {
    return (
      <GrowingContainerRoute
        onBack={onBack}
        onFinish={(named) => {
          add({ ...said, growing: named });
        }}
        question={question}
        questions={questions}
        said={said}
        space={space}
      />
    );
  }
  const onward = onwardFrom(navigation, space, at, add);
  return (
    <AddContainerScreen
      answers={said}
      questions={questions}
      room={room}
      onAnswer={(value) => {
        const stored = valueForContainer(question, value);
        const answered = { ...said, [question.id]: stored };
        if (opensTheGrowingList(question.id, String(stored))) {
          navigation.push('AddContainer', { spaceId: space.id, at, said: answered, naming: true });
          return;
        }
        onward(answered);
      }}
      onBack={onBack}
      onSize={(sizeSaid) => {
        onward(withSizeSaid(said, sizeSaid));
      }}
      onSkip={() => {
        onward(said);
      }}
      question={question}
      units={units.preferences}
    />
  );
}

const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

function valueForContainer(question: Question, value: string): string | number {
  return question.id === 'count' ? Number(value) : value;
}
