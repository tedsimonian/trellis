import { Alert } from 'react-native';
import type {
  ClimateCell,
  Container,
  GardenSpace,
  TimeInvestment,
  UnitPreferences,
} from '@trellis/domain';

import { BACK } from '../ui/copy';
import { useHardwareBack } from '../ui/use-hardware-back';
import {
  DISCARD_PICKS,
  DISCARD_YOUR_PICKS,
  KEEP_PICKING,
  PICKS_WILL_NOT_BE_KEPT,
} from '../garden/copy';
import { howShouldIStartIt, TAP_THE_WAY_YOU_WANT } from '../garden/onboarding-copy';
import { namesOf } from '../garden/add-planting';
import { useAddPlanting, type AddPlantingHandle } from '../garden/use-add-planting';
import { growingHere } from '../garden/growing-here';
import type { PlantGroup } from '../garden/group';
import { PlantsList } from '../garden/plants-list';
import { PushedScreen } from '../ui/pushed-screen';
import { PlantsBody, ShortlistBody, type NarrowingProps } from './onboarding/crops';
import { FlowFoot } from './onboarding/flow-foot';
import { RoutesBody } from './onboarding/starting-route';

export interface AddPlantingScreenProps {
  readonly space: GardenSpace;
  readonly container: Container | null;
  readonly climate: ClimateCell;
  readonly timeInvestment: TimeInvestment;
  readonly units: UnitPreferences;
  readonly roomLeft: number | null;
  readonly groups: readonly PlantGroup[];
  readonly soilTemperatureC: number | null;
  readonly onLeave: () => void;
  readonly onOpenPlant: (plantingId: string) => void;
}

export function AddPlantingScreen(props: AddPlantingScreenProps): React.JSX.Element {
  const flow = useAddPlanting({
    space: props.space,
    container: props.container,
    climate: props.climate,
    timeInvestment: props.timeInvestment,
    units: props.units,
    roomLeft: props.roomLeft,
    soilTemperatureC: props.soilTemperatureC,
    onFinished: props.onLeave,
  });
  const back = flow.backFromRoute;
  const { picks, plantsOpen, openPlants } = flow;
  const onBack = (): void => {
    if (back !== null) back();
    else if (plantsOpen) openPlants(false);
    else if (picks.length > 0) {
      Alert.alert(DISCARD_YOUR_PICKS, PICKS_WILL_NOT_BE_KEPT, [
        { text: KEEP_PICKING, style: 'cancel' },
        { text: DISCARD_PICKS, style: 'destructive', onPress: props.onLeave },
      ]);
    } else props.onLeave();
  };
  useHardwareBack(onBack);
  return (
    <PushedScreen
      backLabel={BACK}
      foot={footOf(flow)}
      listed
      onBack={onBack}
      title={props.space.name}
    >
      <Body flow={flow} props={props} />
    </PushedScreen>
  );
}

function footOf(flow: AddPlantingHandle): React.JSX.Element | null {
  if (flow.routeAsked !== null) return null;
  return (
    <FlowFoot
      onFailureGone={flow.failureGone}
      onFinish={flow.finish}
      state={{
        kind: 'a-plant-here',
        picks: flow.picks.length,
        cannotPlace: namesOf(flow.cannotPlace),
        phase: flow.phase,
      }}
    />
  );
}

function Body(input: {
  readonly flow: AddPlantingHandle;
  readonly props: AddPlantingScreenProps;
}): React.JSX.Element {
  const { flow, props } = input;
  const asked = flow.routeAsked;
  if (asked !== null) {
    return (
      <RoutesBody
        asked={[asked]}
        body={TAP_THE_WAY_YOU_WANT}
        onAlong={(_slug, along) => {
          flow.chooseAlong(along);
        }}
        onChoose={(_slug, route) => {
          flow.chooseRoute(route);
        }}
        title={howShouldIStartIt(asked.name.toLowerCase())}
      />
    );
  }
  const narrowing = narrowingFrom(flow, props);
  return flow.plantsOpen ? <PlantsBody {...narrowing} /> : <ShortlistBody {...narrowing} />;
}

function narrowingFrom(flow: AddPlantingHandle, props: AddPlantingScreenProps): NarrowingProps {
  return {
    shortlist: flow.shortlist,
    climate: props.climate,
    town: props.space.location.label,
    today: flow.today,
    picks: flow.picks,
    roomLeft: props.roomLeft,
    room: flow.room,
    noRoom: flow.noRoom,
    onToggle: flow.toggle,
    onSeeEverything: () => {
      flow.openPlants(true);
    },
    onGrow: flow.grow,
    growing: (
      <PlantsList onOpenPlant={props.onOpenPlant} plants={growingHere(props.space, props.groups)} />
    ),
  };
}
