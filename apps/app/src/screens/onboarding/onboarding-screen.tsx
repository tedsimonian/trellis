import { useIsFocused } from '@react-navigation/native';
import type { TimeInvestment, UnitPreferences } from '@trellis/domain';
import { useEffect, useRef, useState } from 'react';
import { BackHandler } from 'react-native';

import type { FlowRoom } from '../../entitlement/caps';
import { roomForAFirstGarden } from '../../entitlement/caps';
import { CURRENT_ALLOWANCES } from '../../entitlement/plan';
import type { CarriedAnswers } from '../../garden/setup/carry-over';
import type { EndingState } from '../../garden/ending';
import { stepProgress } from '../../garden/setup/onboarding-flow';
import type { IdTokenProvider, SignInOutcome } from '../../account/id-token-sign-in';
import type { SignIn } from '../../account/sign-in-with';
import { ALREADY_HAVE_AN_ACCOUNT, USE_ANOTHER_ACCOUNT } from '../../sign-in/copy';
import { SIGNING_YOU_OUT } from '../../you/copy';
import {
  holdSetupForSignIn,
  releaseSetup,
  setupMayBeSaved,
  setupSignInRefused,
  startSavingSetup,
  useSetupHandoff,
  type Handoff,
} from '../../garden/setup/setup-handoff';
import type { OnboardingRoute } from '../../model/steps';
import { Callout } from '../../ui/callout';
import { QuietButton } from '../../ui/controls';
import { PLANT_NOTHING_YET, stepCount } from '../../garden/setup/onboarding-copy';
import type { SetupDraft } from '../../garden/setup/setup-draft';
import { readSetupDraft } from '../../garden/setup/setup-draft-store';
import { useOnboarding, type OnboardingHandle } from '../../garden/setup/use-onboarding';
import { OnboardingFrame } from '../../garden/setup/onboarding-frame';
import { SignOutProblem, StandingScreen, useSessionEnding, type EndTheSession } from '../way-out';
import { PlaceScreen } from './place';
import { PlantsScreen } from './catalogue';
import { ShortlistScreen } from './crops';
import { GardenPreview } from './garden-preview';
import { FlowFoot } from './flow-foot';
import { NameScreen } from './name';
import { RouteScreen } from './starting-route';
import { backOf, DoneFoot, NextFoot } from './step-foot';
import { SunScreen, TimeScreen } from './plan';
import { GrowScreen, HeatedScreen, ThermometerScreen } from './space';
import { ContainersScreen } from './containers';
import { SaveBody, SavingFoot, SignInFoot } from './save';

interface Stage {
  readonly body: React.JSX.Element;
  readonly foot: React.ReactNode;
  readonly listed: boolean;
  readonly footStaysOnKeyboard?: boolean;
}

type Draw = (
  flow: OnboardingHandle,
  units: UnitPreferences,
  welcomeBack: (() => void) | null,
) => Stage;

const DRAWN: Readonly<Record<OnboardingRoute, Draw>> = {
  Place: (flow, _units, welcomeBack) => ({
    body: <PlaceScreen flow={flow} />,
    foot: (
      <>
        <NextFoot flow={flow} />
        {welcomeBack === null ? null : (
          <QuietButton label={ALREADY_HAVE_AN_ACCOUNT} onPress={welcomeBack} />
        )}
      </>
    ),
    listed: false,
  }),
  Grow: (flow) => ({
    body: <GrowScreen flow={flow} />,
    foot: null,
    listed: false,
  }),
  Heated: (flow) => ({
    body: <HeatedScreen flow={flow} />,
    foot: null,
    listed: false,
  }),
  Thermometer: (flow) => ({
    body: <ThermometerScreen flow={flow} />,
    foot: null,
    listed: false,
  }),
  Containers: (flow, units) => ({
    body: <ContainersScreen flow={flow} units={units} />,
    foot: <LastFoot flow={flow} />,
    listed: true,
  }),
  Time: (flow) => ({
    body: <TimeScreen flow={flow} />,
    foot: <LastFoot flow={flow} />,
    listed: false,
    footStaysOnKeyboard: true,
  }),
  Sun: (flow, units) => ({
    body: <SunScreen flow={flow} units={units} />,
    foot: null,
    listed: false,
  }),
  Plants: (flow, units) => ({
    body: <PlantsScreen flow={flow} units={units} />,
    foot: <DoneFoot flow={flow} picked={flow.state.answers.picks.length} />,
    listed: true,
  }),
  Shortlist: (flow, units) => ({
    body: <ShortlistScreen flow={flow} units={units} />,
    foot: (
      <LastFoot
        flow={flow}
        picked={flow.state.answers.picks.length}
        unansweredHint={PLANT_NOTHING_YET}
      />
    ),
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
    footStaysOnKeyboard: true,
  }),
};

function EndFoot({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  return <FlowFoot onFinish={flow.finish} state={endingStateOf(flow)} />;
}

function LastFoot({
  flow,
  picked = 0,
  unansweredHint = null,
}: {
  readonly flow: OnboardingHandle;
  readonly picked?: number;
  readonly unansweredHint?: string | null;
}): React.JSX.Element {
  if (flow.routeEndsTheFlow) return <EndFoot flow={flow} />;
  return <NextFoot flow={flow} picked={picked} unansweredHint={unansweredHint} />;
}

function endingStateOf(flow: OnboardingHandle): EndingState {
  return {
    kind: flow.state.kind,
    picks: flow.state.answers.picks.length,
    phase: flow.state.phase,
    answered: flow.answered,
  };
}

function useHardwareBack(onBack: (() => void) | null, focused: boolean, consume = false): void {
  useEffect(() => {
    const watch = focused
      ? BackHandler.addEventListener('hardwareBackPress', () => {
          if (onBack === null) return consume;
          onBack();
          return true;
        })
      : null;
    return () => {
      watch?.remove();
    };
  }, [focused, onBack, consume]);
}

function UseAnotherAccount({
  onSignOut,
}: {
  readonly onSignOut: EndTheSession;
}): React.JSX.Element {
  const ending = useSessionEnding(onSignOut);
  return (
    <>
      <SignOutProblem ending={ending} />
      <QuietButton
        disabled={ending.signingOut}
        label={ending.signingOut ? SIGNING_YOU_OUT : USE_ANOTHER_ACCOUNT}
        onPress={() => {
          void ending.endSession();
        }}
      />
    </>
  );
}

function onUnansweredPlace(flow: OnboardingHandle): boolean {
  return flow.state.cursor.route === 'Place' && flow.state.answers.place === null;
}

function PlaceNotice({
  flow,
  notice,
  useAnotherAccount,
}: {
  readonly flow: OnboardingHandle;
  readonly notice: string | null;
  readonly useAnotherAccount: EndTheSession | null;
}): React.JSX.Element | null {
  if (notice === null || !onUnansweredPlace(flow)) return null;
  return (
    <>
      <Callout hue="rest" mark="leaf" sentence={notice} />
      {useAnotherAccount === null ? null : <UseAnotherAccount onSignOut={useAnotherAccount} />}
    </>
  );
}

function FlowScreen({
  flow,
  focused,
  units,
  welcomeBack = null,
  notice = null,
  useAnotherAccount = null,
}: {
  readonly flow: OnboardingHandle;
  readonly focused: boolean;
  readonly units: UnitPreferences;
  readonly welcomeBack?: (() => void) | null;
  readonly notice?: string | null;
  readonly useAnotherAccount?: EndTheSession | null;
}): React.JSX.Element {
  const { answers, kind, cursor } = flow.state;
  const {
    body,
    foot,
    listed,
    footStaysOnKeyboard = false,
  } = DRAWN[cursor.route](flow, units, welcomeBack);
  useHardwareBack(backOf(flow), focused);
  return (
    <OnboardingFrame
      foot={foot}
      footStaysOnKeyboard={footStaysOnKeyboard}
      listed={listed}
      onBack={backOf(flow)}
      preview={<GardenPreview flow={flow} slim={!flow.routeEndsTheFlow} />}
      stepKey={cursor.route}
      steps={stepProgress(cursor, answers, kind)}
    >
      <PlaceNotice flow={flow} notice={notice} useAnotherAccount={useAnotherAccount} />
      {body}
    </OnboardingFrame>
  );
}

function SaveStep({
  flow,
  foot,
  onBack,
  holding,
  returning = false,
}: {
  readonly flow: OnboardingHandle;
  readonly foot: React.ReactNode;
  readonly onBack: (() => void) | null;
  readonly holding: boolean;
  readonly returning?: boolean;
}): React.JSX.Element {
  const { answers, kind, cursor } = flow.state;
  const reached = stepProgress(cursor, answers, kind);
  useHardwareBack(onBack, true, holding);
  return (
    <OnboardingFrame
      foot={foot}
      onBack={onBack}
      stepKey="Save"
      steps={{ ...reached, count: stepCount(reached.total, reached.total), filled: reached.total }}
    >
      <SaveBody flow={flow} returning={returning} />
    </OnboardingFrame>
  );
}

export type SetupAccess =
  | {
      readonly kind: 'signed-out';
      readonly signIn: SignIn;
      readonly welcomeBack: () => void;
      readonly notice: string | null;
      readonly returning: () => boolean;
    }
  | {
      readonly kind: 'signed-in';
      readonly keepUnits: (units: UnitPreferences) => void;
      readonly afterSetup: (chosen: TimeInvestment, written: boolean) => void;
      readonly notice: string | null;
      readonly useAnotherAccount: EndTheSession;
    };

export function OnboardingScreen({
  units,
  access,
}: {
  readonly units: UnitPreferences;
  readonly access: SetupAccess;
}): React.JSX.Element | null {
  const [draft, setDraft] = useState<SetupDraft | null | undefined>(undefined);
  useEffect(() => {
    void readSetupDraft().then(setDraft);
  }, []);
  if (draft === undefined) return null;
  return <FirstGardenScreen access={access} draft={draft} units={units} />;
}

function saveOrLetGo(flow: OnboardingHandle): void {
  if (!flow.complete) {
    releaseSetup();
    return;
  }
  startSavingSetup();
  flow.finish();
}

function useSavingTheGarden(flow: OnboardingHandle, handoff: Handoff, signedOut: boolean): void {
  const started = useRef(false);
  const mayStart = !signedOut && handoff.kind === 'ready';
  useEffect(() => {
    if (!mayStart || started.current) return;
    started.current = true;
    saveOrLetGo(flow);
  }, [mayStart, flow]);
}

interface SaveStepState {
  readonly atSave: boolean;
  readonly toTheSave: () => void;
  readonly leave: () => void;
}

function useSaveStep(flow: OnboardingHandle, handoff: Handoff, signedOut: boolean): SaveStepState {
  const [askedToSave, setAskedToSave] = useState(() => handoff.kind !== 'none');
  const [left, setLeft] = useState(false);
  const held = handoff.kind !== 'none' && handoff.kind !== 'refused';
  return {
    atSave: signedOut ? askedToSave : held && !left,
    toTheSave: () => {
      if (flow.complete) setAskedToSave(true);
    },
    leave: () => {
      if (!signedOut) {
        setLeft(true);
        return;
      }
      releaseSetup();
      setAskedToSave(false);
    },
  };
}

function keepingUnits(
  flow: OnboardingHandle,
  keepUnits: (units: UnitPreferences) => void,
  units: UnitPreferences,
): OnboardingHandle {
  return {
    ...flow,
    finish: () => {
      if (flow.complete) keepUnits(units);
      flow.finish();
    },
  };
}

function FirstGardenScreen({
  draft,
  units,
  access,
}: {
  readonly draft: SetupDraft | null;
  readonly units: UnitPreferences;
  readonly access: SetupAccess;
}): React.JSX.Element {
  const handoff = useSetupHandoff();
  const answeredIn = draft?.units ?? units;
  const asked = useOnboarding({
    units: answeredIn,
    kind: 'first-garden',
    carried: null,
    draft,
    gardenCell: null,
    room: roomForAFirstGarden(CURRENT_ALLOWANCES),
    ...(access.kind === 'signed-in' ? { onGardenFinished: access.afterSetup } : {}),
  });
  const flow =
    access.kind === 'signed-in' ? keepingUnits(asked, access.keepUnits, answeredIn) : asked;
  const signedOut = access.kind === 'signed-out';
  const { atSave, toTheSave, leave } = useSaveStep(flow, handoff, signedOut);
  useSavingTheGarden(flow, handoff, signedOut);
  return (
    <StandingScreen surface="setting-up">
      {atSave ? (
        <SavingStep access={access} flow={flow} handoff={handoff} leave={leave} />
      ) : (
        <Questions access={access} flow={flow} toTheSave={toTheSave} units={answeredIn} />
      )}
    </StandingScreen>
  );
}

function Questions({
  access,
  flow,
  toTheSave,
  units,
}: {
  readonly access: SetupAccess;
  readonly flow: OnboardingHandle;
  readonly toTheSave: () => void;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  if (access.kind === 'signed-in') {
    return (
      <FlowScreen
        flow={flow}
        focused
        notice={access.notice}
        units={units}
        useAnotherAccount={access.useAnotherAccount}
      />
    );
  }
  return (
    <FlowScreen
      flow={{ ...flow, finish: toTheSave }}
      focused
      notice={access.notice}
      units={units}
      welcomeBack={access.welcomeBack}
    />
  );
}

function SignedOutSaveStep({
  access,
  flow,
  handoff,
  leave,
}: {
  readonly access: Extract<SetupAccess, { kind: 'signed-out' }>;
  readonly flow: OnboardingHandle;
  readonly handoff: Handoff;
  readonly leave: () => void;
}): React.JSX.Element {
  const signingIn = handoff.kind === 'signing-in';
  const signIn = async (provider: IdTokenProvider): Promise<SignInOutcome> => {
    holdSetupForSignIn();
    const outcome = await access.signIn(provider);
    if (outcome.kind === 'signed-in') setupMayBeSaved();
    else if (outcome.kind === 'failed') setupSignInRefused(outcome.message);
    else releaseSetup();
    return outcome;
  };
  return (
    <SaveStep
      flow={flow}
      foot={
        <SignInFoot
          onProblemGone={releaseSetup}
          onSignIn={signIn}
          problem={handoff.kind === 'refused' ? handoff.message : null}
        />
      }
      holding={signingIn}
      onBack={signingIn ? null : leave}
      returning={access.returning()}
    />
  );
}

function SavingStep({
  access,
  flow,
  handoff,
  leave,
}: {
  readonly access: SetupAccess;
  readonly flow: OnboardingHandle;
  readonly handoff: Handoff;
  readonly leave: () => void;
}): React.JSX.Element {
  if (access.kind === 'signed-out') {
    return <SignedOutSaveStep access={access} flow={flow} handoff={handoff} leave={leave} />;
  }
  const { phase } = flow.state;
  const signingIn = handoff.kind === 'signing-in';
  const holding = signingIn || phase.kind === 'working';
  return (
    <SaveStep
      flow={flow}
      foot={<SavingFoot onRetry={flow.finish} phase={phase} signingIn={signingIn} />}
      holding={holding}
      onBack={holding ? null : leave}
    />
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
