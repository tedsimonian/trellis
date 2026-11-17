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
import { ALREADY_HAVE_AN_ACCOUNT, USE_ANOTHER_ACCOUNT } from '../../account/copy';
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
  onboarding: OnboardingHandle,
  units: UnitPreferences,
  welcomeBack: (() => void) | null,
) => Stage;

const DRAWN: Readonly<Record<OnboardingRoute, Draw>> = {
  Place: (onboarding, _units, welcomeBack) => ({
    body: <PlaceScreen onboarding={onboarding} />,
    foot: (
      <>
        <NextFoot onboarding={onboarding} />
        {welcomeBack === null ? null : (
          <QuietButton label={ALREADY_HAVE_AN_ACCOUNT} onPress={welcomeBack} />
        )}
      </>
    ),
    listed: false,
  }),
  Grow: (onboarding) => ({
    body: <GrowScreen onboarding={onboarding} />,
    foot: null,
    listed: false,
  }),
  Heated: (onboarding) => ({
    body: <HeatedScreen onboarding={onboarding} />,
    foot: null,
    listed: false,
  }),
  Thermometer: (onboarding) => ({
    body: <ThermometerScreen onboarding={onboarding} />,
    foot: null,
    listed: false,
  }),
  Containers: (onboarding, units) => ({
    body: <ContainersScreen onboarding={onboarding} units={units} />,
    foot: <LastFoot onboarding={onboarding} />,
    listed: true,
  }),
  Time: (onboarding) => ({
    body: <TimeScreen onboarding={onboarding} />,
    foot: <LastFoot onboarding={onboarding} />,
    listed: false,
    footStaysOnKeyboard: true,
  }),
  Sun: (onboarding, units) => ({
    body: <SunScreen onboarding={onboarding} units={units} />,
    foot: null,
    listed: false,
  }),
  Plants: (onboarding, units) => ({
    body: <PlantsScreen onboarding={onboarding} units={units} />,
    foot: <DoneFoot onboarding={onboarding} picked={onboarding.state.answers.picks.length} />,
    listed: true,
  }),
  Shortlist: (onboarding, units) => ({
    body: <ShortlistScreen onboarding={onboarding} units={units} />,
    foot: (
      <LastFoot
        onboarding={onboarding}
        picked={onboarding.state.answers.picks.length}
        unansweredHint={PLANT_NOTHING_YET}
      />
    ),
    listed: true,
  }),
  Route: (onboarding) => ({
    body: <RouteScreen onboarding={onboarding} />,
    foot: <LastFoot onboarding={onboarding} />,
    listed: false,
  }),
  Name: (onboarding) => ({
    body: <NameScreen onboarding={onboarding} />,
    foot: <EndFoot onboarding={onboarding} />,
    listed: false,
    footStaysOnKeyboard: true,
  }),
};

function EndFoot({ onboarding }: { readonly onboarding: OnboardingHandle }): React.JSX.Element {
  return <FlowFoot onFinish={onboarding.finish} state={endingStateOf(onboarding)} />;
}

function LastFoot({
  onboarding,
  picked = 0,
  unansweredHint = null,
}: {
  readonly onboarding: OnboardingHandle;
  readonly picked?: number;
  readonly unansweredHint?: string | null;
}): React.JSX.Element {
  if (onboarding.routeEndsTheFlow) return <EndFoot onboarding={onboarding} />;
  return <NextFoot onboarding={onboarding} picked={picked} unansweredHint={unansweredHint} />;
}

function endingStateOf(onboarding: OnboardingHandle): EndingState {
  return {
    kind: onboarding.state.kind,
    picks: onboarding.state.answers.picks.length,
    phase: onboarding.state.phase,
    answered: onboarding.answered,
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

function onUnansweredPlace(onboarding: OnboardingHandle): boolean {
  return onboarding.state.cursor.route === 'Place' && onboarding.state.answers.place === null;
}

function PlaceNotice({
  onboarding,
  notice,
  useAnotherAccount,
}: {
  readonly onboarding: OnboardingHandle;
  readonly notice: string | null;
  readonly useAnotherAccount: EndTheSession | null;
}): React.JSX.Element | null {
  if (notice === null || !onUnansweredPlace(onboarding)) return null;
  return (
    <>
      <Callout hue="rest" mark="leaf" sentence={notice} />
      {useAnotherAccount === null ? null : <UseAnotherAccount onSignOut={useAnotherAccount} />}
    </>
  );
}

function FlowScreen({
  onboarding,
  focused,
  units,
  welcomeBack = null,
  notice = null,
  useAnotherAccount = null,
}: {
  readonly onboarding: OnboardingHandle;
  readonly focused: boolean;
  readonly units: UnitPreferences;
  readonly welcomeBack?: (() => void) | null;
  readonly notice?: string | null;
  readonly useAnotherAccount?: EndTheSession | null;
}): React.JSX.Element {
  const { answers, kind, cursor } = onboarding.state;
  const {
    body,
    foot,
    listed,
    footStaysOnKeyboard = false,
  } = DRAWN[cursor.route](onboarding, units, welcomeBack);
  useHardwareBack(backOf(onboarding), focused);
  return (
    <OnboardingFrame
      foot={foot}
      footStaysOnKeyboard={footStaysOnKeyboard}
      listed={listed}
      onBack={backOf(onboarding)}
      preview={<GardenPreview onboarding={onboarding} slim={!onboarding.routeEndsTheFlow} />}
      stepKey={cursor.route}
      steps={stepProgress(cursor, answers, kind)}
    >
      <PlaceNotice onboarding={onboarding} notice={notice} useAnotherAccount={useAnotherAccount} />
      {body}
    </OnboardingFrame>
  );
}

function SaveStep({
  onboarding,
  foot,
  onBack,
  holding,
  returning = false,
}: {
  readonly onboarding: OnboardingHandle;
  readonly foot: React.ReactNode;
  readonly onBack: (() => void) | null;
  readonly holding: boolean;
  readonly returning?: boolean;
}): React.JSX.Element {
  const { answers, kind, cursor } = onboarding.state;
  const reached = stepProgress(cursor, answers, kind);
  useHardwareBack(onBack, true, holding);
  return (
    <OnboardingFrame
      foot={foot}
      onBack={onBack}
      stepKey="Save"
      steps={{ ...reached, count: stepCount(reached.total, reached.total), filled: reached.total }}
    >
      <SaveBody onboarding={onboarding} returning={returning} />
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

function saveOrLetGo(onboarding: OnboardingHandle): void {
  if (!onboarding.complete) {
    releaseSetup();
    return;
  }
  startSavingSetup();
  onboarding.finish();
}

function useSavingTheGarden(
  onboarding: OnboardingHandle,
  handoff: Handoff,
  signedOut: boolean,
): void {
  const started = useRef(false);
  const mayStart = !signedOut && handoff.kind === 'ready';
  useEffect(() => {
    if (!mayStart || started.current) return;
    started.current = true;
    saveOrLetGo(onboarding);
  }, [mayStart, onboarding]);
}

interface SaveStepState {
  readonly atSave: boolean;
  readonly toTheSave: () => void;
  readonly leave: () => void;
}

function useSaveStep(
  onboarding: OnboardingHandle,
  handoff: Handoff,
  signedOut: boolean,
): SaveStepState {
  const [askedToSave, setAskedToSave] = useState(() => handoff.kind !== 'none');
  const [left, setLeft] = useState(false);
  const handingOff = handoff.kind !== 'none' && handoff.kind !== 'refused';
  return {
    atSave: signedOut ? askedToSave : handingOff && !left,
    toTheSave: () => {
      if (onboarding.complete) setAskedToSave(true);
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
  onboarding: OnboardingHandle,
  keepUnits: (units: UnitPreferences) => void,
  units: UnitPreferences,
): OnboardingHandle {
  return {
    ...onboarding,
    finish: () => {
      if (onboarding.complete) keepUnits(units);
      onboarding.finish();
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
  const onboarding =
    access.kind === 'signed-in' ? keepingUnits(asked, access.keepUnits, answeredIn) : asked;
  const signedOut = access.kind === 'signed-out';
  const { atSave, toTheSave, leave } = useSaveStep(onboarding, handoff, signedOut);
  useSavingTheGarden(onboarding, handoff, signedOut);
  return (
    <StandingScreen surface="setting-up">
      {atSave ? (
        <SavingStep access={access} onboarding={onboarding} handoff={handoff} leave={leave} />
      ) : (
        <Questions
          access={access}
          onboarding={onboarding}
          toTheSave={toTheSave}
          units={answeredIn}
        />
      )}
    </StandingScreen>
  );
}

function Questions({
  access,
  onboarding,
  toTheSave,
  units,
}: {
  readonly access: SetupAccess;
  readonly onboarding: OnboardingHandle;
  readonly toTheSave: () => void;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  if (access.kind === 'signed-in') {
    return (
      <FlowScreen
        onboarding={onboarding}
        focused
        notice={access.notice}
        units={units}
        useAnotherAccount={access.useAnotherAccount}
      />
    );
  }
  return (
    <FlowScreen
      onboarding={{ ...onboarding, finish: toTheSave }}
      focused
      notice={access.notice}
      units={units}
      welcomeBack={access.welcomeBack}
    />
  );
}

function SignedOutSaveStep({
  access,
  onboarding,
  handoff,
  leave,
}: {
  readonly access: Extract<SetupAccess, { kind: 'signed-out' }>;
  readonly onboarding: OnboardingHandle;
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
      onboarding={onboarding}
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
  onboarding,
  handoff,
  leave,
}: {
  readonly access: SetupAccess;
  readonly onboarding: OnboardingHandle;
  readonly handoff: Handoff;
  readonly leave: () => void;
}): React.JSX.Element {
  if (access.kind === 'signed-out') {
    return (
      <SignedOutSaveStep access={access} onboarding={onboarding} handoff={handoff} leave={leave} />
    );
  }
  const { phase } = onboarding.state;
  const signingIn = handoff.kind === 'signing-in';
  const holding = signingIn || phase.kind === 'working';
  return (
    <SaveStep
      onboarding={onboarding}
      foot={<SavingFoot onRetry={onboarding.finish} phase={phase} signingIn={signingIn} />}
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
  const onboarding = useOnboarding({
    units,
    kind: 'another-space',
    carried,
    gardenCell,
    room,
    onLeave,
    onFinished,
  });
  return <FlowScreen onboarding={onboarding} focused={focused} units={units} />;
}
