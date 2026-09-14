import type { UnitPreferences } from '@trellis/domain';

import type { FlowRoom } from '../entitlement/caps';
import { roomForAFirstGarden } from '../entitlement/caps';
import { CURRENT_ALLOWANCES } from '../entitlement/plan';
import type { CarriedAnswers } from '../onboarding/carry-over';
import type { EndingState } from '../onboarding/ending';
import { NEXT, stepCount } from '../onboarding/copy';
import { progressOf, stepOf, totalSteps, type OnboardingRoute } from '../onboarding/steps';
import { questionAt } from '../onboarding/questions';
import { fixedQuestionLine } from '../onboarding/what-is-fixed';
import { useOnboarding, type OnboardingHandle } from '../onboarding/use-onboarding';
import { Band } from '../ui/band';
import { PrimaryButton } from '../ui/controls';
import { OnboardingFrame } from '../ui/onboarding';
import { StandingScreen } from '../ui/way-out';
import {
  FoundFoot,
  FoundScreen,
  LiveFoot,
  LiveScreen,
  TownFoot,
  TownScreen,
} from './onboarding/place';
import { PlantsScreen, ShortlistScreen } from './onboarding/crops';
import { FlowFoot } from './onboarding/flow-foot';
import { NameScreen } from './onboarding/name';
import { RouteScreen } from './onboarding/route';
import { SunScreen, TimeFoot, TimeScreen } from './onboarding/plan';
import { GreenhouseScreen, GrowScreen, QuestionFoot, QuestionScreen } from './onboarding/space';

interface Stage {
  readonly body: React.JSX.Element;
  readonly foot: React.ReactNode;
  readonly listed: boolean;
}

type Draw = (flow: OnboardingHandle, units: UnitPreferences) => Stage;

function askedByCounting(flow: OnboardingHandle): boolean {
  const { answers, cursor } = flow.state;
  return questionAt(answers, cursor.question)?.answered.kind === 'count';
}

const DRAWN: Readonly<Record<OnboardingRoute, Draw>> = {
  Live: (flow) => ({
    body: <LiveScreen flow={flow} />,
    foot: <LiveFoot flow={flow} />,
    listed: false,
  }),
  Town: (flow) => ({
    body: <TownScreen flow={flow} />,
    foot: <TownFoot flow={flow} />,
    listed: false,
  }),
  Found: (flow) => ({
    body: <FoundScreen flow={flow} />,
    foot: <FoundFoot flow={flow} />,
    listed: false,
  }),
  Grow: (flow) => ({ body: <GrowScreen flow={flow} />, foot: null, listed: false }),
  Greenhouse: (flow) => ({ body: <GreenhouseScreen flow={flow} />, foot: null, listed: false }),
  Question: (flow, units) => ({
    body: <QuestionScreen flow={flow} units={units} />,
    foot: askedByCounting(flow) ? <QuestionFoot flow={flow} /> : null,
    listed: false,
  }),
  Time: (flow) => ({
    body: <TimeScreen flow={flow} />,
    foot: <TimeFoot flow={flow} />,
    listed: false,
  }),
  Sun: (flow, units) => ({
    body: <SunScreen flow={flow} units={units} />,
    foot: null,
    listed: false,
  }),
  Plants: (flow, units) => ({
    body: <PlantsScreen flow={flow} units={units} />,
    foot: <PrimaryButton label={NEXT} onPress={flow.next} />,
    listed: true,
  }),
  Shortlist: (flow, units) => ({
    body: <ShortlistScreen flow={flow} units={units} />,
    foot: <ShortlistFoot flow={flow} />,
    listed: true,
  }),
  Route: (flow) => ({
    body: <RouteScreen flow={flow} />,
    foot: <RouteFoot flow={flow} />,
    listed: false,
  }),
  Name: (flow) => ({
    body: <NameScreen flow={flow} />,
    foot: <FlowFoot onFinish={flow.finish} state={endingStateOf(flow)} />,
    listed: false,
  }),
};

function ShortlistFoot({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  if (flow.routeEndsTheFlow) {
    return <FlowFoot onFinish={flow.finish} state={endingStateOf(flow)} />;
  }
  return <PrimaryButton label={NEXT} onPress={flow.next} />;
}

function RouteFoot({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element | null {
  if (!flow.routeEndsTheFlow) return null;
  return <FlowFoot onFinish={flow.finish} state={endingStateOf(flow)} />;
}

function endingStateOf(flow: OnboardingHandle): EndingState {
  return { kind: flow.state.kind, picks: flow.state.answers.picks.length, phase: flow.state.phase };
}

function FlowScreen({
  flow,
  units,
}: {
  readonly flow: OnboardingHandle;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  const { kind, cursor } = flow.state;
  const { body, foot, listed } = DRAWN[cursor.route](flow, units);
  const stays = fixedQuestionLine(cursor.route);
  return (
    <OnboardingFrame
      count={stepCount(stepOf(kind, cursor.route), totalSteps(kind))}
      foot={foot}
      listed={listed}
      onBack={flow.hasWayBack ? flow.back : null}
      progress={progressOf(kind, cursor.route)}
    >
      {stays === null ? null : <Band hue="rest" mark="question" sentence={stays} />}
      {body}
    </OnboardingFrame>
  );
}

export function OnboardingScreen({
  units,
}: {
  readonly units: UnitPreferences;
}): React.JSX.Element {
  const flow = useOnboarding({
    units,
    kind: 'first-garden',
    carried: null,
    gardenCell: null,
    room: roomForAFirstGarden(CURRENT_ALLOWANCES),
  });
  return (
    <StandingScreen surface="setting-up">
      <FlowScreen flow={flow} units={units} />
    </StandingScreen>
  );
}

export function AddSpaceScreen({
  units,
  carried,
  gardenCell,
  room,
  onLeave,
  onFinished,
}: {
  readonly units: UnitPreferences;
  readonly carried: CarriedAnswers;
  readonly gardenCell: string | null;
  readonly room: FlowRoom;
  readonly onLeave: () => void;
  readonly onFinished: () => void;
}): React.JSX.Element {
  const flow = useOnboarding({
    units,
    kind: 'another-space',
    carried,
    gardenCell,
    room,
    onLeave,
    onFinished,
  });
  return <FlowScreen flow={flow} units={units} />;
}
