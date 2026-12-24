import { color, tokens } from '@trellis/design-tokens';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import type {
  ClimateCell,
  Container,
  GardenSpace,
  TimeInvestment,
  UnitPreferences,
} from '@trellis/domain';

import { BACK } from '../ui/copy';
import { ChoiceButton, PrimaryButton } from '../ui/controls';
import { PlusIcon } from '../ui/icons';
import { QuestionHeading, UnderScreenTitleContext } from '../ui/question-heading';
import { useHardwareBack } from '../ui/use-hardware-back';
import {
  ADD_A_PLANT,
  addCropsLine,
  DISCARD_PICKS,
  DISCARD_YOUR_PICKS,
  ADD_A_CONTAINER,
  KEEP_PICKING,
  PICKS_WILL_NOT_BE_KEPT,
} from '../garden/copy';
import {
  howShouldIStartIt,
  NEXT,
  TAP_THE_WAY_YOU_WANT,
  theOnlyWayToStart,
} from '../garden/setup/onboarding-copy';
import type { AddAgain } from '../garden/already-growing';
import { cropsHereBy, fullNamesOf, namesOf } from '../garden/add-planting';
import { useAddPlanting, type AddPlantingHandle, type WhereAsk } from '../garden/use-add-planting';
import { useSnackbar } from '../ui/snackbar';
import { useScheme } from '../ui/theme';
import { ListedBlock } from '../ui/listed-block';
import { PushedScreen } from '../ui/pushed-screen';
import { PlantsBody } from './onboarding/catalogue';
import { ShortlistBody, type NarrowingProps } from './onboarding/crops';
import { FlowFoot } from './onboarding/flow-foot';
import type { CountAsk } from '../garden/use-counting';
import { StepFoot } from './onboarding/step-foot';
import { RoutesBody } from './onboarding/starting-route';
import type { RouteAsk } from '../garden/setup/starting-route';
import { CountedBody } from './counted-body';

const styles = StyleSheet.create({
  answers: {
    gap: tokens.space.xs,
    paddingTop: tokens.space.md,
  },
});

export interface AddPlantingScreenProps {
  readonly again?: AddAgain | undefined;
  readonly space: GardenSpace;
  readonly container: Container | null;
  readonly climate: ClimateCell;
  readonly timeInvestment: TimeInvestment;
  readonly units: UnitPreferences;
  readonly roomLeft: number | null;
  readonly soilTemperatureC: number | null;
  readonly onAddContainer: () => void;
  readonly onLeave: () => void;
  readonly onFinished: (plantingId: string) => void;
}

export function AddPlantingScreen(props: AddPlantingScreenProps): React.JSX.Element {
  const say = useSnackbar();
  const adding = useAddPlanting({
    again: props.again,
    space: props.space,
    container: props.container,
    climate: props.climate,
    timeInvestment: props.timeInvestment,
    units: props.units,
    roomLeft: props.roomLeft,
    soilTemperatureC: props.soilTemperatureC,
    onFinished: (plantingId, added) => {
      props.onFinished(plantingId);
      say(added);
    },
  });
  const [blank, setBlank] = useState(false);
  const back = backOf(adding);
  const { picks, plantsOpen, openPlants } = adding;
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
      foot={footOf(adding, blank)}
      body="listed"
      onBack={onBack}
      subtitle={props.space.name}
      title={ADD_A_PLANT}
    >
      <UnderScreenTitleContext.Provider value>
        <ListedBlock>
          <Body adding={adding} onBlank={setBlank} props={props} />
        </ListedBlock>
      </UnderScreenTitleContext.Provider>
    </PushedScreen>
  );
}

function isBack(candidate: (() => void) | null | undefined): candidate is () => void {
  return typeof candidate === 'function';
}

function backOf(adding: AddPlantingHandle): (() => void) | null {
  return [adding.backFromRoute, adding.count?.back, adding.where?.back].find(isBack) ?? null;
}

function footOf(adding: AddPlantingHandle, blank: boolean): React.JSX.Element | null {
  return adding.routeAsked === null ? answerFootOf(adding, blank) : <RouteFoot adding={adding} />;
}

function answerFootOf(adding: AddPlantingHandle, blank: boolean): React.JSX.Element | null {
  if (adding.where?.full === true) return null;
  return adding.count === null ? (
    <EndFoot answered adding={adding} onFinish={adding.finish} />
  ) : (
    <CountFoot blank={blank} count={adding.count} adding={adding} />
  );
}

function RouteFoot({ adding }: { readonly adding: AddPlantingHandle }): React.JSX.Element {
  return (
    <StepFoot>
      <PrimaryButton
        label={adding.addsNames === null ? NEXT : addCropsLine(adding.addsNames)}
        onPress={adding.confirmRoute}
      />
    </StepFoot>
  );
}

function CountFoot({
  count,
  adding,
  blank,
}: {
  readonly count: CountAsk;
  readonly adding: AddPlantingHandle;
  readonly blank: boolean;
}): React.JSX.Element {
  if (count.lastAsk) return <EndFoot answered={!blank} adding={adding} onFinish={count.next} />;
  return (
    <StepFoot>
      <PrimaryButton disabled={blank} label={NEXT} onPress={count.next} />
    </StepFoot>
  );
}

function EndFoot({
  adding,
  answered,
  onFinish,
}: {
  readonly adding: AddPlantingHandle;
  readonly answered: boolean;
  readonly onFinish: () => void;
}): React.JSX.Element {
  return (
    <FlowFoot
      onFailureGone={adding.failureGone}
      onFinish={onFinish}
      state={{
        kind: 'a-plant-here',
        picks: adding.picks.length,
        cannotPlace: namesOf(adding.cannotPlace),
        full: fullNamesOf(adding.cannotPlace),
        phase: adding.phase,
        answered,
      }}
    />
  );
}

function Body(input: BodyInput): React.JSX.Element {
  const { adding, props } = input;
  const asking = askingBodyOf(input);
  if (asking !== null) return asking;
  const narrowing = narrowingFrom(adding, props);
  return adding.plantsOpen ? <PlantsBody {...narrowing} /> : <ShortlistBody {...narrowing} />;
}

interface BodyInput {
  readonly adding: AddPlantingHandle;
  readonly props: AddPlantingScreenProps;
  readonly onBlank: (blank: boolean) => void;
}

function askingBodyOf(input: BodyInput): React.JSX.Element | null {
  const { adding, props } = input;
  const asked = adding.routeAsked;
  if (asked !== null) {
    return (
      <RoutesBody
        asked={[asked]}
        body={TAP_THE_WAY_YOU_WANT}
        onAlong={(_slug, along) => {
          adding.chooseAlong(along);
        }}
        onChoose={(_slug, route) => {
          adding.chooseRoute(route);
        }}
        title={routeTitleOf(asked)}
      />
    );
  }
  if (adding.count !== null) {
    return <CountBody count={adding.count} key={adding.count.question} onBlank={input.onBlank} />;
  }
  return adding.where === null ? null : (
    <WhereBody onAddContainer={props.onAddContainer} where={adding.where} />
  );
}

function routeTitleOf(asked: RouteAsk): string {
  const name = asked.name.toLowerCase();
  return asked.onlyWay === null
    ? howShouldIStartIt(name)
    : theOnlyWayToStart(asked.onlyWay, name, asked.plantingPiece);
}

function CountBody({
  count,
  onBlank,
}: {
  readonly count: CountAsk;
  readonly onBlank: (blank: boolean) => void;
}): React.JSX.Element {
  useEffect(
    () => () => {
      onBlank(false);
    },
    [onBlank],
  );
  return (
    <View>
      <QuestionHeading title={count.question} />
      <View style={styles.answers}>
        <CountedBody
          fields={count}
          onBlank={onBlank}
          onStep={count.step}
          onType={count.type}
          value={count.total}
        />
      </View>
    </View>
  );
}

function WhereBody({
  where,
  onAddContainer,
}: {
  readonly where: WhereAsk;
  readonly onAddContainer: () => void;
}): React.JSX.Element {
  const scheme = useScheme();
  return (
    <View>
      <QuestionHeading body={where.body} title={where.question} />
      <View style={styles.answers}>
        {where.choices.map((choice) => (
          <ChoiceButton
            key={choice.containerId}
            label={choice.label}
            leading
            onPress={() => {
              where.choose(choice.containerId);
            }}
            selected={choice.containerId === where.chosenId}
          />
        ))}
        {where.full ? (
          <ChoiceButton
            icon={<PlusIcon color={color('text.primary', scheme)} size={tokens.icon.size.md} />}
            label={ADD_A_CONTAINER}
            leading
            onPress={onAddContainer}
          />
        ) : null}
      </View>
    </View>
  );
}

function narrowingFrom(adding: AddPlantingHandle, props: AddPlantingScreenProps): NarrowingProps {
  return {
    shortlist: adding.shortlist,
    climate: props.climate,
    town: props.space.location.label,
    today: adding.today,
    picks: adding.picks,
    roomLeft: props.roomLeft,
    room: adding.room,
    noRoom: adding.noRoom,
    onToggle: adding.toggle,
    onSeeEverything: () => {
      adding.openPlants(true);
    },
    onGrow: adding.grow,
    here: cropsHereBy(props.space),
  };
}
