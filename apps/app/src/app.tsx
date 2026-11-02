import { color, type ColorScheme } from '@trellis/design-tokens';
import type { TimeInvestment, UnitPreferences } from '@trellis/domain';
import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AccountProvider } from './account/account';
import { useAnalyticsFlags, useAppOpened } from './analytics/use-analytics';
import { BundledFontGate } from './ui/bundled-fonts';
import { CrashBoundary } from './crash/boundary';
import { useGardenCatchUp } from './garden/use-catch-up';
import { useGardenEdits } from './garden/use-edits';
import { useGardenRestore, type GardenRestoreState } from './garden/use-restore';
import { useRestWhileAway } from './garden/use-rest-while-away';
import { useHandsetSettled } from './garden/use-claim';
import { hasSignedInBefore, signInWithGoogle, signOutWithinTheBudget } from './account/google-auth';
import { deviceUnitPreferences } from './account/unit-preferences';
import { clearSetupDraft } from './garden/setup-draft-store';
import { releaseSetup, setupWasHeldBack } from './garden/setup-handoff';
import { KEPT_YOUR_GARDEN } from './sign-in/copy';
import { useSnackbar } from './ui/snackbar';
import { TabShell } from './navigation';
import { usePushRegistration } from './notify/use-push';
import { RecordProvider } from './store/answers';
import { AnswerSyncProvider } from './record/answer-sync';
import { SafeArea } from './ui/safe-area';
import { SnackbarProvider } from './ui/snackbar';
import { GardenOutOfReachScreen } from './screens/garden-out-of-reach-screen';
import { OnboardingScreen } from './screens/onboarding-screen';
import { SignInScreen } from './screens/sign-in-screen';
import { takeLandingNote } from './account/landing-note';
import { useForecastRefresh } from './season/use-forecast-refresh';
import { useGrowingPlants } from './season/use-growth';
import { useObservedPlantings } from './season/use-observed';
import { useResownPlantings } from './season/use-resown';
import { usePickingAnswers } from './season/use-picking';
import { useSownPlantings } from './season/use-sown';
import { useSettleOneTimeJobs } from './season/use-once';
import { useStockedSupplies } from './season/use-stocked';
import { useRetimedSeason } from './use-retimed-season';
import { useShadedBeds } from './season/use-shaded';
import { useWateredPlants } from './season/use-watered';
import { useWorkedPlantings } from './season/use-worked';
import { SystemBars } from './ui/system-bars';
import { ThemeProvider, useScheme, useThemed } from './ui/theme';
import { useHeadPadding } from './ui/screen-edges';
import { useSeasonStore, SeasonProvider } from './store/season';
import { useSession } from './account/use-session';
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

// With both system bars hidden the phone can reserve no inset at all, and SafeAreaView cannot express a floor under one, so this is a plain view. https://appandflow.github.io/react-native-safe-area-context/
function HeadStrip({ children }: HeadStripProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  const headPadding = useHeadPadding();
  return (
    <View style={[styles.shell, { paddingTop: headPadding }]} testID={HEAD_STRIP_ID}>
      {children}
    </View>
  );
}

function SignedOutSetup(): React.JSX.Element {
  const [returning] = useState(hasSignedInBefore);
  const [notice] = useState(takeLandingNote);
  const [units] = useState(deviceUnitPreferences);
  const [signingIn, setSigningIn] = useState(false);
  if (signingIn) {
    return (
      <SignInScreen
        onBack={() => {
          setSigningIn(false);
        }}
        onSignIn={signInWithGoogle}
        returning={returning}
      />
    );
  }
  return (
    <OnboardingScreen
      access={{
        kind: 'signed-out',
        signIn: signInWithGoogle,
        welcomeBack: () => {
          setSigningIn(true);
        },
        notice,
      }}
      units={units}
    />
  );
}

function SettledGarden(): React.JSX.Element {
  const say = useSnackbar();
  useEffect(() => {
    if (setupWasHeldBack()) say(KEPT_YOUR_GARDEN);
    releaseSetup();
    void clearSetupDraft();
  }, [say]);
  return <TabShell />;
}

export function Garden(): React.JSX.Element {
  const styles = useThemed(THEMES);
  const { units, timeInvestment } = useAccount();
  const garden = useGardenRestore();
  if (garden.status === 'reading' || !units.ready) return <View style={styles.page} />;
  return (
    <ReadGarden
      garden={garden}
      keepUnits={units.choose}
      afterSetup={timeInvestment.afterSetup}
      units={units.preferences}
    />
  );
}

function ReadGarden({
  garden,
  units,
  keepUnits,
  afterSetup,
}: {
  readonly garden: GardenRestoreState;
  readonly units: UnitPreferences;
  readonly keepUnits: (units: UnitPreferences) => void;
  readonly afterSetup: (chosen: TimeInvestment, written: boolean) => void;
}): React.JSX.Element {
  const store = useSeasonStore();
  if (garden.status === 'out-of-reach') {
    return (
      <HeadStrip>
        <GardenOutOfReachScreen
          failure={garden.failure}
          onRetry={garden.retry}
          rereading={garden.rereading}
          onSignOut={signOutWithinTheBudget}
        />
      </HeadStrip>
    );
  }
  if (store.season === null) {
    return (
      <HeadStrip>
        <OnboardingScreen access={{ kind: 'signed-in', keepUnits, afterSetup }} units={units} />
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

function SownPlantings(): null {
  useSownPlantings();
  return null;
}

function StockedSupplies(): null {
  useStockedSupplies();
  return null;
}

function ObservedPlantings(): null {
  useObservedPlantings();
  return null;
}

function ResownPlantings(): null {
  useResownPlantings();
  return null;
}

function WorkedPlantings(): null {
  useWorkedPlantings();
  return null;
}

function SettledJobs(): null {
  useSettleOneTimeJobs();
  return null;
}

function PickingAnswered(): null {
  usePickingAnswers();
  return null;
}

function WateredPlants(): null {
  useWateredPlants();
  return null;
}

function ShadedBeds(): null {
  useShadedBeds();
  return null;
}

function RetimedSeason(): null {
  useRetimedSeason();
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
  const settled = useHandsetSettled(session.user.id);
  if (!settled) return <View style={styles.page} />;
  return (
    <AccountProvider session={session}>
      <RecordProvider>
        <SeasonProvider>
          <PushRegistration />
          <SownPlantings />
          <StockedSupplies />
          <ObservedPlantings />
          <ResownPlantings />
          <WorkedPlantings />
          <SettledJobs />
          <PickingAnswered />
          <WateredPlants />
          <ShadedBeds />
          <GrowingPlants />
          <RetimedSeason />
          <ForecastRefresh />
          <RestWhileAway />
          <GardenEdits />
          <GardenCatchUp>
            <SnackbarProvider>
              <Garden />
            </SnackbarProvider>
          </GardenCatchUp>
        </SeasonProvider>
      </RecordProvider>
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
