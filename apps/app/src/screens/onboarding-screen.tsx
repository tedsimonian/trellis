import { useIsFocused } from '@react-navigation/native';
import type { UnitPreferences } from '@trellis/domain';
import { useEffect } from 'react';
import { BackHandler } from 'react-native';

import type { FlowRoom } from '../entitlement/caps';
import { roomForAFirstGarden } from '../entitlement/caps';
import { CURRENT_ALLOWANCES } from '../entitlement/plan';
import type { CarriedAnswers } from '../garden/carry-over';
import type { EndingState } from '../garden/ending';
import { stepCount } from '../garden/onboarding-copy';
import { progressOf, stepOf, totalSteps, type OnboardingRoute } from '../model/steps';
import { questionAt } from '../garden/questions';
import { fixedQuestionLine } from '../garden/what-is-fixed';
import { useOnboarding, type OnboardingHandle } from '../garden/use-onboarding';
import { Band } from '../ui/band';
import { OnboardingFrame } from '../garden/onboarding';
import { StandingScreen } from './way-out';
import { FoundScreen, LiveFoot, LiveScreen, TownFoot, TownScreen } from './onboarding/place';
import { PlantsScreen, ShortlistScreen } from './onboarding/crops';
import { FlowFoot } from './onboarding/flow-foot';
import { NameScreen } from './onboarding/name';
import { RouteScreen } from './onboarding/route';
import { backOf, NextFoot } from './onboarding/step-foot';
import { SunScreen, TimeFoot, TimeScreen } from './onboarding/plan';
import { CountFoot, GreenhouseScreen, GrowScreen, QuestionScreen } from './onboarding/space';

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
    foot: <LiveFoot flow={flow} onBack={backOf(flow)} />,
    listed: false,
  }),
  Town: (flow) => ({
    body: <TownScreen flow={flow} />,
    foot: <TownFoot flow={flow} onBack={backOf(flow)} />,
    listed: false,
  }),
  Found: (flow) => ({
    body: <FoundScreen flow={flow} />,
    foot: <NextFoot flow={flow} />,
    listed: false,
  }),
  Grow: (flow) => ({
    body: <GrowScreen flow={flow} />,
    foot: <NextFoot flow={flow} />,
    listed: false,
  }),
  Greenhouse: (flow) => ({
    body: <GreenhouseScreen flow={flow} />,
    foot: <NextFoot flow={flow} />,
    listed: false,
  }),
  Question: (flow, units) => ({
    body: <QuestionScreen flow={flow} units={units} />,
    foot: askedByCounting(flow) ? <CountFoot flow={flow} /> : <NextFoot flow={flow} />,
    listed: false,
  }),
  Time: (flow) => ({
    body: <TimeScreen flow={flow} />,
    foot: <TimeFoot flow={flow} />,
    listed: false,
  }),
  Sun: (flow, units) => ({
    body: <SunScreen flow={flow} units={units} />,
    foot: <NextFoot flow={flow} />,
    listed: false,
  }),
  Plants: (flow, units) => ({
    body: <PlantsScreen flow={flow} units={units} />,
    foot: <NextFoot flow={flow} />,
    listed: true,
  }),
  Shortlist: (flow, units) => ({
    body: <ShortlistScreen flow={flow} units={units} />,
    foot: <LastFoot flow={flow} />,
    listed: true,
  }),
  Route: (flow) => ({
    body: <RouteScreen flow={flow} />,
    foot: <LastFoot flow={flow} />,
    listed: false,
  }),
  Name: (flow) => ({
    body: <NameScreen flow={flow} />,
    foot: <EndFoot flow={flow} />,
    listed: false,
  }),
};

function EndFoot({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  return <FlowFoot onBack={backOf(flow)} onFinish={flow.finish} state={endingStateOf(flow)} />;
}

function LastFoot({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  if (flow.routeEndsTheFlow) return <EndFoot flow={flow} />;
  return <NextFoot flow={flow} />;
}

function endingStateOf(flow: OnboardingHandle): EndingState {
  return { kind: flow.state.kind, picks: flow.state.answers.picks.length, phase: flow.state.phase };
}

function useHardwareBack(flow: OnboardingHandle, focused: boolean): void {
  const { hasWayBack, back } = flow;
  const writing = flow.routeEndsTheFlow && flow.state.phase.kind === 'working';
  useEffect(() => {
    const watch = focused
      ? BackHandler.addEventListener('hardwareBackPress', () => {
          if (writing) return true;
          if (!hasWayBack) return false;
          back();
          return true;
        })
      : null;
    return () => {
      watch?.remove();
    };
  }, [focused, writing, hasWayBack, back]);
}

function FlowScreen({
  flow,
  focused,
  units,
}: {
  readonly flow: OnboardingHandle;
  readonly focused: boolean;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  const { kind, cursor } = flow.state;
  const { body, foot, listed } = DRAWN[cursor.route](flow, units);
  const stays = fixedQuestionLine(cursor.route);
  useHardwareBack(flow, focused);
  return (
    <OnboardingFrame
      count={stepCount(stepOf(kind, cursor.route), totalSteps(kind))}
      foot={foot}
      listed={listed}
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
      <FlowScreen flow={flow} focused units={units} />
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
  const focused = useIsFocused();
  const flow = useOnboarding({
    units,
    kind: 'another-space',
    carried,
    gardenCell,
    room,
    onLeave,
    onFinished,
  });
  return <FlowScreen flow={flow} focused={focused} units={units} />;
}
