import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import { useAccount } from '../../account/account';
import { useClock } from '../../device/use-clock';
import { gardenCaps, heldFromAddingASpace, roomForAnotherSpace } from '../../entitlement/caps';
import { ADDING_A_SPACE_IS_PAID } from '../../entitlement/copy';
import { CURRENT_ALLOWANCES } from '../../entitlement/plan';
import { carriedFrom } from '../../garden/setup/carry-over';
import {
  ADD_A_SPACE,
  BACK_FROM_GOAL,
  BACK_FROM_NAME,
  BACK_FROM_RESTING,
  BACK_FROM_SETTINGS,
  BACK_FROM_SUN,
  RESTING,
  SETTINGS,
  SUN,
  tasksPausedFor,
  WHAT_YOU_CALL,
} from '../../garden/copy';
import { gardenOf } from '../../garden/garden';
import { goalScreenModel } from '../../garden/shortlist/goal';
import { rememberAccountName } from '../../garden/sync/identity-store';
import { sayWhoNoLongerFits } from '../../garden/shortlist/light-warnings';
import { nameRowFor, type NameTarget } from '../../garden/naming';
import { WHAT_TO_GROW } from '../../garden/setup/onboarding-copy';
import {
  restingScreenModel,
  spaceAfterRestAnswer,
  type RestAnswer,
} from '../../garden/rest/resting-model';
import { fittingAfterPress, spaceSettings } from '../../garden/space-settings';
import {
  sunAnswer,
  sunQuestionAfter,
  sunRunAfter,
  sunScreenModel,
} from '../../garden/shortlist/sun';
import { useResume } from '../../garden/use-resume';
import { isResting, type CalendarDay, type GardenSpace } from '@trellis/domain';
import { deviceDateOf } from '../../model/calendar';
import type { PurposeAnswer } from '../../model/onboarding-answers';
import { useSeason, useSeasonStore } from '../../store/season';
import { BACK } from '../../ui/copy';
import { useSnackbar } from '../../ui/snackbar';
import { AddSpaceScreen } from '../onboarding/onboarding-screen';
import { AskScreen } from '../ask-screen';
import { MissingAnswerScreen } from '../missing-answer-screen';
import { NamingScreen } from '../naming-screen';
import { PlanHeldScreen } from '../plan-held-screen';
import { RestingScreen } from '../resting-screen';
import { SpaceSettingsScreen } from '../space-settings-screen';
import { gardenCity } from '../../you/city';
import { backToSpace } from './back-to-space';
import type { GardenStackParamList } from './params';
import { useHeldSpace } from './use-held-space';
import { useOpenRemoval } from './use-open-removal';

export function AddSpaceRoute({
  navigation,
}: NativeStackScreenProps<GardenStackParamList, 'AddSpace'>): React.JSX.Element {
  const { units } = useAccount();
  const season = useSeason();
  const carried = carriedFrom(season, gardenCity(season));
  const caps = gardenCaps(season.spaces, CURRENT_ALLOWANCES);
  const held = heldFromAddingASpace(caps);
  const back = (): void => {
    navigation.popTo('Garden');
  };

  if (held !== null) {
    return (
      <PlanHeldScreen
        body={ADDING_A_SPACE_IS_PAID}
        cap={held.cap}
        ceiling={held.ceiling}
        onBack={back}
        title={ADD_A_SPACE}
      />
    );
  }
  if (carried === null) {
    return (
      <MissingAnswerScreen backLabel={BACK} missing="week" onBack={back} title={ADD_A_SPACE} />
    );
  }
  return (
    <AddSpaceScreen
      carried={carried}
      gardenCell={season.climate.cell_key}
      onFinished={back}
      onLeave={back}
      room={roomForAnotherSpace(caps)}
      units={units.preferences}
    />
  );
}

/**
 * Shows the naming screen. It is reached from two depths, so the way back is a single `goBack` step rather than `popTo`, which would unwind every screen between.
 */
export function NamingRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Name'>): React.JSX.Element {
  const store = useSeasonStore();
  const { spaceId, containerId } = route.params;
  const space = useHeldSpace(spaceId);
  // popTo unwinds every screen between, and this one is reached from two depths, so the way back is a single step. https://reactnavigation.org/docs/stack-actions
  const back = (): void => {
    navigation.goBack();
  };

  if (space === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_NAME}
        missing="space"
        onBack={back}
        title={WHAT_YOU_CALL}
      />
    );
  }
  const target: NameTarget =
    containerId === undefined
      ? { thing: 'space', spaceId }
      : { thing: 'container', spaceId, containerId };
  const row = nameRowFor(space, target);
  if (row === null) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_NAME}
        missing="named"
        onBack={back}
        title={space.name}
      />
    );
  }
  return (
    <NamingScreen
      onBack={back}
      onName={(name) => {
        const named = target.thing === 'space' ? spaceId : containerId;
        void rememberAccountName(named ?? spaceId, row.label);
        if (target.thing === 'space') store.setSpaceName(spaceId, name);
        else store.setContainerLabel(spaceId, target.containerId, name);
        back();
      }}
      row={row}
    />
  );
}

export function SpaceSettingsRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Settings'>): React.JSX.Element {
  const season = useSeason();
  const store = useSeasonStore();
  const openRemoval = useOpenRemoval();
  const say = useSnackbar();
  const clock = useClock();
  const today = deviceDateOf(clock);
  const garden = gardenOf(season);
  const { spaceId } = route.params;
  const space = garden.spaces.find((held) => held.id === spaceId);
  const back = (): void => {
    backToSpace(navigation, spaceId, space !== undefined);
  };

  if (space === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_SETTINGS}
        missing="space"
        onBack={back}
        title={SETTINGS}
      />
    );
  }
  return (
    <SpaceSettingsScreen
      acts={{
        onName: () => {
          navigation.navigate('Name', { spaceId });
        },
        onCity: () => {
          navigation.navigate('City');
        },
        onSun: () => {
          navigation.navigate('Sun', { spaceId, ask: 'sunHours' });
        },
        onGoal: () => {
          navigation.navigate('Goal', { spaceId });
        },
        onContainers: () => {
          navigation.navigate('Containers', { spaceId });
        },
        onSetup: () => {
          navigation.navigate('Setup', { spaceId });
        },
        onFitting: (fitting, fitted) => {
          const pressed = fittingAfterPress(space, fitting, fitted);
          if ('growLight' in pressed) {
            sayWhoNoLongerFits(say, {
              space,
              change: { kind: 'growLight', growLight: pressed.growLight },
              catalogue: CROP_CATALOGUE,
              climate: season.climate,
              today: clock,
            });
          }
          store.setFitting(spaceId, pressed, today);
        },
        onResting: () => {
          navigation.navigate('Resting', { spaceId });
        },
        onDelete: () => {
          openRemoval({ kind: 'space', spaceId });
        },
      }}
      groups={spaceSettings(space, garden.spaces.length)}
      onBack={back}
      subtitle={space.name}
      title={SETTINGS}
    />
  );
}

function restingSinceAfter(
  space: GardenSpace,
  answer: RestAnswer,
  today: CalendarDay,
): CalendarDay | null {
  return spaceAfterRestAnswer(space, answer, today).resting_since ?? null;
}

export function RestingRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Resting'>): React.JSX.Element {
  const store = useSeasonStore();
  const say = useSnackbar();
  const today = deviceDateOf(useClock());
  const { spaceId } = route.params;
  const space = useHeldSpace(spaceId);
  const back = (): void => {
    navigation.goBack();
  };
  const resume = useResume((resumed) => {
    navigation.replace('Resume', { spaceId: resumed });
  }, back);

  if (space === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_RESTING}
        missing="space"
        onBack={back}
        title={RESTING}
      />
    );
  }
  return (
    <RestingScreen
      onAnswer={(answer) => {
        const resting = restingSinceAfter(space, answer, today);
        if (resting === null && isResting(space)) {
          resume(spaceId);
          return;
        }
        store.rest(spaceId, resting, today);
        if (resting !== null) say(tasksPausedFor(space.name));
        back();
      }}
      onBack={back}
      state={restingScreenModel(space)}
      title={space.name}
    />
  );
}

/**
 * Asks the sun questions one at a time on one screen. Navigating to `Sun` again reuses the screen and rewrites its parameters rather than pushing another, so a single `goBack` leaves the whole run.
 */
export function SunRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Sun'>): React.JSX.Element {
  const store = useSeasonStore();
  const season = useSeason();
  const say = useSnackbar();
  const clock = useClock();
  const { spaceId, ask, ...held } = route.params;
  const space = useHeldSpace(spaceId);
  // Navigating to the route a screen is already on reuses it and rewrites its parameters rather than pushing another. https://reactnavigation.org/docs/navigation-actions
  const back = (): void => {
    navigation.goBack();
  };
  const screen = space === undefined ? null : sunScreenModel(space, ask);

  if (space === undefined || screen === null) {
    return (
      <MissingAnswerScreen backLabel={BACK_FROM_SUN} missing="space" onBack={back} title={SUN} />
    );
  }
  const answered = (value: string): void => {
    const run = sunRunAfter(held, ask, value);
    const next = sunQuestionAfter(space, ask);
    if (next !== null) {
      navigation.navigate('Sun', { ...run, spaceId, ask: next });
      return;
    }
    const settled = sunAnswer(space, run);
    if (settled !== null) {
      sayWhoNoLongerFits(say, {
        space,
        change: { kind: 'sun', hours: settled.hours },
        catalogue: CROP_CATALOGUE,
        climate: season.climate,
        today: clock,
      });
      store.setSun(spaceId, settled.hours, settled.shade);
    }
    back();
  };
  return (
    <AskScreen
      ask={screen}
      backLabel={BACK_FROM_SUN}
      onAnswer={answered}
      onBack={back}
      title={space.name}
    />
  );
}

export function GoalRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Goal'>): React.JSX.Element {
  const store = useSeasonStore();
  const { spaceId } = route.params;
  const space = useHeldSpace(spaceId);
  const back = (): void => {
    navigation.goBack();
  };
  const screen = space === undefined ? null : goalScreenModel(space);

  if (space === undefined || screen === null) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_GOAL}
        missing="space"
        onBack={back}
        title={WHAT_TO_GROW}
      />
    );
  }
  return (
    <AskScreen
      ask={screen}
      backLabel={BACK_FROM_GOAL}
      onAnswer={(value) => {
        store.setPurpose(spaceId, value as PurposeAnswer);
        back();
      }}
      onBack={back}
      title={space.name}
    />
  );
}
