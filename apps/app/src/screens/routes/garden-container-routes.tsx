import type {
  NativeStackNavigationProp,
  NativeStackScreenProps,
} from '@react-navigation/native-stack';
import type { CropRecord } from '@trellis/crop-schema/pure';
import { type Container, type GardenSpace, positiveInt } from '@trellis/domain';

import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import { useAccount } from '../../account/account';
import { useClock } from '../../device/use-clock';
import { gardenCaps, heldFromAddingAContainer, roomForAContainer } from '../../entitlement/caps';
import { ADDING_A_CONTAINER_IS_PAID } from '../../entitlement/copy';
import { CURRENT_ALLOWANCES } from '../../entitlement/plan';
import {
  addContainerQuestions,
  containerFrom,
  everythingIsAsked,
  NOTHING_SAID,
  type AddContainerAnswers,
  type ContainerAskScreenModel,
} from '../../garden/add-container';
import { growingListForContainer, opensTheGrowingList } from '../../garden/already-growing';
import { lengthIn } from '../../garden/containers/length-in';
import { useAddContainer } from '../../garden/containers/use-add-container';
import {
  containerAsk,
  containerList,
  containerScreen,
  containerSubtitle,
  containerSizeAfter,
  type ContainerQuestion,
} from '../../garden/containers/container-model';
import {
  ADD_A_CONTAINER,
  BACK_FROM_CONTAINER_ANSWER,
  BACK_FROM_CONTAINER_RESTING,
  BACK_FROM_CONTAINERS,
  CONTAINERS,
  containerAdded,
  RESTING,
} from '../../garden/copy';
import { containerAfterRestAnswer, containerRestingScreen } from '../../garden/rest/resting-model';
import type { Question } from '../../garden/questions';
import { dayStartOf, deviceDateOf } from '../../model/calendar';
import { IT_IS_ALREADY_FILLED, type GrowingAnswer } from '../../model/onboarding-answers';
import { useSeason, useSeasonStore } from '../../store/season';
import { useSnackbar } from '../../ui/snackbar';
import { AddContainerGrowingScreen, AddContainerScreen } from '../add-container-screen';
import { AskScreen } from '../ask-screen';
import { ContainerListScreen, ContainerScreen } from '../containers-screen';
import { MissingAnswerScreen } from '../missing-answer-screen';
import { PlanHeldScreen } from '../plan-held-screen';
import { RestingScreen } from '../resting-screen';
import { backToSpace } from './back-to-space';
import type { GardenStackParamList } from './params';
import { useHeldSpace } from './use-held-space';
import { useOpenRemoval } from './use-open-removal';

interface HeldContainer {
  readonly space: GardenSpace | undefined;
  readonly container: Container | undefined;
}

function useHeldContainer(spaceId: string, containerId: string): HeldContainer {
  const space = useHeldSpace(spaceId);
  return { space, container: space?.containers.find((held) => held.id === containerId) };
}

export function ContainerListRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Containers'>): React.JSX.Element {
  const { units } = useAccount();
  const { spaceId } = route.params;
  const space = useHeldSpace(spaceId);
  const back = (): void => {
    navigation.goBack();
  };

  if (space === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_CONTAINERS}
        missing="space"
        onBack={back}
        title={CONTAINERS}
      />
    );
  }
  return (
    <ContainerListScreen
      list={containerList(space, units.preferences)}
      onAdd={() => {
        navigation.navigate('AddContainer', { spaceId });
      }}
      onBack={back}
      onOpen={(containerId) => {
        navigation.navigate('Container', { spaceId, containerId });
      }}
      title={space.name}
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
  const { space, container } = useHeldContainer(spaceId, containerId);
  const back = (): void => {
    navigation.goBack();
  };

  if (space === undefined || container === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_CONTAINERS}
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
      acts={{
        onCount: () => {
          openAnswer('count');
        },
        onLabel: () => {
          navigation.navigate('Name', { spaceId, containerId });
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
      groups={containerScreen(space, container, units.preferences, season.crops)}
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
  const today = deviceDateOf(useClock());
  const { spaceId, containerId } = route.params;
  const { space, container } = useHeldContainer(spaceId, containerId);
  const back = (): void => {
    navigation.goBack();
  };

  if (container === undefined || space === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_CONTAINER_RESTING}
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
        store.restContainer(
          spaceId,
          containerId,
          containerAfterRestAnswer(container, answer, today).resting_since ?? null,
          today,
        );
        back();
      }}
      onBack={back}
      state={containerRestingScreen(space, container)}
      title={container.label}
    />
  );
}

export function ContainerAnswerRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'ContainerAnswer'>): React.JSX.Element {
  const { units } = useAccount();
  const store = useSeasonStore();
  const today = deviceDateOf(useClock());
  const { spaceId, containerId, ask } = route.params;
  const { space, container } = useHeldContainer(spaceId, containerId);
  const asked = container === undefined ? null : containerAsk(container, ask, units.preferences);
  const back = (): void => {
    navigation.goBack();
  };

  if (container === undefined || asked === null) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_CONTAINER_ANSWER}
        missing={space === undefined ? 'space' : 'named'}
        onBack={back}
        title={CONTAINERS}
      />
    );
  }
  return (
    <AskScreen
      ask={{ ...asked, note: null }}
      backLabel={BACK_FROM_CONTAINER_ANSWER}
      onAnswer={(value) => {
        if (ask === 'count')
          store.setContainerCount(spaceId, containerId, positiveInt(Number(value)), today);
        else if (ask === 'alreadyFilled')
          store.setContainerFilled(spaceId, containerId, value === IT_IS_ALREADY_FILLED, today);
        else
          store.setContainerSize(
            spaceId,
            containerId,
            containerSizeAfter(container, ask, value, units.preferences),
            today,
          );
        back();
      }}
      onBack={back}
      title={container.label}
    />
  );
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
        backLabel={BACK_FROM_CONTAINERS}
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

export function AddContainerRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'AddContainer'>): React.JSX.Element {
  const { units } = useAccount();
  const season = useSeason();
  const { spaceId, at = 0, said = NOTHING_SAID, naming = false } = route.params;
  const space = useHeldSpace(spaceId);
  const write = useAddContainer(space, useLeaveForSpace(navigation, spaceId));
  const caps = gardenCaps(season.spaces, CURRENT_ALLOWANCES);
  const held = heldFromAddingAContainer(caps);
  const questions = space === undefined ? [] : addContainerQuestions(space, said);
  const question = questions[at];
  const back = (): void => {
    navigation.goBack();
  };

  if (held !== null) {
    return (
      <PlanHeldScreen
        body={ADDING_A_CONTAINER_IS_PAID}
        cap={held.cap}
        ceiling={held.ceiling}
        onBack={back}
        title={ADD_A_CONTAINER}
      />
    );
  }
  if (space === undefined || question === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_CONTAINERS}
        missing="space"
        onBack={back}
        title={ADD_A_CONTAINER}
      />
    );
  }
  if (naming) {
    return (
      <GrowingContainerRoute
        onBack={back}
        onFinish={(named) => {
          write({ ...said, growing: named });
        }}
        question={question}
        questions={questions}
        said={said}
        space={space}
      />
    );
  }
  const onward = (answered: AddContainerAnswers): void => {
    if (everythingIsAsked(space, answered, at)) {
      write(answered);
      return;
    }
    navigation.push('AddContainer', { spaceId, at: at + 1, said: answered });
  };
  return (
    <AddContainerScreen
      answers={said}
      questions={questions}
      room={roomForAContainer(caps)}
      onAnswer={(value) => {
        const stored = valueForContainer(question, value);
        const answered = { ...said, [question.id]: stored };
        if (opensTheGrowingList(question.id, String(stored))) {
          navigation.push('AddContainer', { spaceId, at, said: answered, naming: true });
          return;
        }
        onward(answered);
      }}
      onBack={back}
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
