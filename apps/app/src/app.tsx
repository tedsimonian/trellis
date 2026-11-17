import { color, type ColorScheme } from '@trellis/design-tokens';
import type { TimeInvestment, UnitPreferences } from '@trellis/domain';
import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AccountProvider } from './account/account';
import { useAnalyticsFlags, useAppOpened } from './analytics/use-analytics';
import { BundledFontGate } from './ui/bundled-fonts';
import { CrashBoundary } from './crash/boundary';
import { useGardenCatchUp } from './garden/sync/use-catch-up';
import { useGardenEdits } from './garden/sync/use-edits';
import { useStoredCell } from './garden/sync/use-stored-cell';
import { useGardenRestore, type GardenRestoreState } from './garden/sync/use-restore';
import { useRestWhileAway } from './garden/rest/use-rest-while-away';
import { useHandsetClaimed } from './garden/sync/use-handset-claimed';
import { hasSignedInBefore, signOutWithinTheBudget } from './account/google-auth';
import { signIn, type SignIn } from './account/sign-in-with';
import { deviceUnitPreferences } from './account/unit-preferences';
import { clearSetupDraft } from './garden/setup/setup-draft-store';
import { releaseSetup, setupWaitsForSignIn } from './garden/setup/setup-handoff';
import { NO_GARDEN_ON_THIS_ACCOUNT } from './account/copy';
import { closeKeptGardenNote, showKeptGardenNote } from './account/kept-garden-note';
import {
  clearSigningInFromScreen,
  markSigningInFromScreen,
  takeSignedInFromScreen,
} from './account/signed-in-from-screen';
import { TabShell } from './navigation';
import { usePushRegistration } from './notify/use-push';
import { AnswerLogProvider } from './store/answer-log';
import { AnswerSyncProvider, useAnswerSync } from './answer-sync/answer-sync';
import { SafeArea } from './ui/safe-area';
import { SensorsProvider } from './sensors/use-sensors';
import { SnackbarProvider } from './ui/snackbar';
import { GardenOutOfReachScreen } from './screens/garden-out-of-reach-screen';
import { OnboardingScreen } from './screens/onboarding/onboarding-screen';
import { SignInScreen } from './screens/sign-in-screen';
import { takeLandingNote, watchLandingNote } from './account/landing-note';
import { useForecastRefresh } from './season/use-forecast-refresh';
import { useSensorDaysSync } from './garden/sync/use-sensor-days-sync';
import { useAnswersIntoSeason } from './season/use-answers-into-season';
import { useGrowingPlants } from './season/use-growing-plants';
import { useRetimedSeason } from './use-retimed-season';
import { SystemBars } from './ui/system-bars';
import { ThemeProvider, useScheme, useThemed } from './ui/theme';
import { useHeadPadding } from './ui/screen-edges';
import { useSeasonStore, SeasonProvider } from './store/season';
import { useSession } from './account/use-session';
import { useSignedOutHere } from './account/use-signed-out-here';
import { useAccount } from './account/account';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    shell: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export const APP_FRAME_ID = 'app-frame';

export const HEAD_STRIP_ID = 'head-strip';

interface HeadStripProps {
  readonly children: React.ReactNode;
}

/**
 * Pads the head of the app with a plain view. With both system bars hidden the phone may reserve no inset at all, and `SafeAreaView` cannot put a floor under one.
 */
function HeadStrip({ children }: HeadStripProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  const headPadding = useHeadPadding();
  return (
    <View style={[styles.shell, { paddingTop: headPadding }]} testID={HEAD_STRIP_ID}>
      {children}
    </View>
  );
}

/**
 * Marks the sign-in as started from this screen before it runs, because `supabase.auth` tells its subscribers before the sign-in call resolves.
 */
const signInFromScreen: SignIn = async (provider) => {
  markSigningInFromScreen();
  const outcome = await signIn(provider);
  if (outcome.kind !== 'signed-in') clearSigningInFromScreen();
  return outcome;
};

function SignedOutSetup(): React.JSX.Element {
  const styles = useThemed(THEMES);
  const signedOutHere = useSignedOutHere();
  const [notice, setNotice] = useState(takeLandingNote);
  useEffect(() => {
    const showLeftNote = (): void => {
      const left = takeLandingNote();
      setNotice((shown) => shown ?? left);
    };
    const stopWatching = watchLandingNote(showLeftNote);
    showLeftNote();
    return stopWatching;
  }, []);
  const [startedNew, setStartedNew] = useState(false);
  useEffect(() => {
    closeKeptGardenNote();
  }, []);
  if (signedOutHere === null) return <View style={styles.page} />;
  if (signedOutHere && !startedNew) {
    return (
      <SignInScreen
        exit={{
          kind: 'start-new',
          onStart: () => {
            setStartedNew(true);
          },
        }}
        notice={notice}
        onSignIn={signInFromScreen}
        returning
      />
    );
  }
  return <FirstSetup notice={notice} signedOutHere={signedOutHere} />;
}

function FirstSetup({
  notice,
  signedOutHere,
}: {
  readonly notice: string | null;
  readonly signedOutHere: boolean;
}): React.JSX.Element {
  const [units] = useState(deviceUnitPreferences);
  const [signingIn, setSigningIn] = useState(false);
  const returning = (): boolean => signedOutHere || hasSignedInBefore();
  if (signingIn) {
    return (
      <SignInScreen
        exit={{
          kind: 'back',
          onBack: () => {
            setSigningIn(false);
          },
        }}
        onSignIn={signInFromScreen}
        returning={returning()}
      />
    );
  }
  return (
    <OnboardingScreen
      access={{
        kind: 'signed-out',
        signIn,
        welcomeBack: () => {
          setSigningIn(true);
        },
        notice,
        returning,
      }}
      units={units}
    />
  );
}

function SettledGarden(): React.JSX.Element {
  useEffect(() => {
    if (setupWaitsForSignIn()) showKeptGardenNote();
    releaseSetup();
    void clearSetupDraft();
  }, []);
  return <TabShell />;
}

export function GardenGate(): React.JSX.Element {
  const styles = useThemed(THEMES);
  const { units, timeInvestment } = useAccount();
  const garden = useGardenRestore();
  const [arrivedFromSignIn] = useState(takeSignedInFromScreen);
  if (garden.status === 'reading' || !units.ready) return <View style={styles.page} />;
  return (
    <ReadGarden
      garden={garden}
      keepUnits={units.choose}
      afterSetup={timeInvestment.afterSetup}
      noGardenNote={arrivedFromSignIn ? NO_GARDEN_ON_THIS_ACCOUNT : null}
      units={units.preferences}
    />
  );
}

function ReadGarden({
  garden,
  units,
  keepUnits,
  afterSetup,
  noGardenNote,
}: {
  readonly garden: GardenRestoreState;
  readonly units: UnitPreferences;
  readonly keepUnits: (units: UnitPreferences) => void;
  readonly afterSetup: (chosen: TimeInvestment, written: boolean) => void;
  readonly noGardenNote: string | null;
}): React.JSX.Element {
  const store = useSeasonStore();
  const { owing } = useAnswerSync();
  if (garden.status === 'out-of-reach') {
    return (
      <HeadStrip>
        <GardenOutOfReachScreen
          failure={garden.failure}
          onRetry={garden.retry}
          rereading={garden.rereading}
          onSignOut={signOutWithinTheBudget}
          answersStillOnThisPhone={owing}
        />
      </HeadStrip>
    );
  }
  if (store.season === null) {
    return (
      <HeadStrip>
        <OnboardingScreen
          access={{
            kind: 'signed-in',
            keepUnits,
            afterSetup,
            notice: noGardenNote,
            useAnotherAccount: signOutWithinTheBudget,
          }}
          units={units}
        />
      </HeadStrip>
    );
  }
  return <SettledGarden />;
}

function PushRegistration(): null {
  usePushRegistration();
  return null;
}

function ForecastRefresh(): null {
  useForecastRefresh();
  return null;
}

function SensorDaysSync(): null {
  useSensorDaysSync();
  return null;
}

function RetimedSeason(): null {
  useRetimedSeason();
  return null;
}

function AnswersIntoSeason(): null {
  useAnswersIntoSeason();
  return null;
}

function GrowingPlants(): null {
  useGrowingPlants();
  return null;
}

function RestWhileAway(): null {
  useRestWhileAway();
  return null;
}

function GardenCatchUp({ children }: { readonly children: React.ReactNode }): React.JSX.Element {
  return <AnswerSyncProvider caughtUp={useGardenCatchUp()}>{children}</AnswerSyncProvider>;
}

function GardenEdits(): null {
  useGardenEdits();
  return null;
}

function GardenStoredCell(): null {
  useStoredCell();
  return null;
}

function Root(): React.JSX.Element {
  const styles = useThemed(THEMES);
  const state = useSession();

  if (state.status === 'loading') return <View style={styles.page} />;
  if (state.status === 'signed-in') return <SignedIn session={state.session} />;
  return (
    <HeadStrip>
      <SignedOutSetup />
    </HeadStrip>
  );
}

function SignedIn({ session }: { readonly session: Session }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const claimed = useHandsetClaimed(session.user.id);
  if (!claimed) return <View style={styles.page} />;
  return (
    <AccountProvider session={session}>
      <AnswerLogProvider>
        <SeasonProvider>
          <PushRegistration />
          <AnswersIntoSeason />
          <GrowingPlants />
          <RetimedSeason />
          <ForecastRefresh />
          <SensorDaysSync />
          <RestWhileAway />
          <GardenEdits />
          <GardenStoredCell />
          <GardenCatchUp>
            <SnackbarProvider>
              <SensorsProvider>
                <GardenGate />
              </SensorsProvider>
            </SnackbarProvider>
          </GardenCatchUp>
        </SeasonProvider>
      </AnswerLogProvider>
    </AccountProvider>
  );
}

function Measurement(): null {
  useAnalyticsFlags();
  useAppOpened();
  return null;
}

function Shell(): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  return (
    <>
      <Measurement />
      <SystemBars scheme={scheme} />
      <View style={styles.shell} testID={APP_FRAME_ID}>
        <BundledFontGate>
          <Root />
        </BundledFontGate>
      </View>
    </>
  );
}

export default function App(): React.JSX.Element {
  return (
    <CrashBoundary>
      <ThemeProvider>
        <SafeArea>
          <Shell />
        </SafeArea>
      </ThemeProvider>
    </CrashBoundary>
  );
}
