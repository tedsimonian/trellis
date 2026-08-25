import { render, screen, waitFor } from '@testing-library/react-native';
import { defaultUnitPreferences } from '@trellis/domain';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { longDate } from '../day/calendar';
import { SEASON_KEY } from '../device-keys';
import { PUBLIC_ENV_EXTRA_KEY } from '../env-contract';
import { SEEDED_SEASON, type WireSeededSeason } from '../generated/seeded-season';
import { planMovedLine } from '../onboarding/copy';
import { RecordProvider } from '../record/provider';
import { ThemeProvider } from '../theme';
import { SeasonProvider, useSeasonStore } from '../use-season';

import { TasksScreen } from './tasks-screen';

/**
 * The gardener who adds a space in the evening, and is told the next morning.
 *
 * The line about a rebuilt plan used to be drawn only while the rebuild had
 * happened today. Adding a space leaves the gardener on the Garden tab, so the
 * day is usually not opened again before midnight, and by then the line was
 * gone: the gardener who was owed it was the one who never saw it.
 * `scenario-add-space.html` settled the rule on 17 August 2026 and this file is
 * the walk it describes, driven end to end.
 *
 * A drawn test rather than a pure one, because the claim is about a screen and
 * not about a function. `notice.test.ts` proves when the line is owed and
 * `day/plan-moved.test.ts` proves what is written down; only a mounted screen
 * over the real store can show that opening the day is what writes it, that a
 * tab nobody is looking at does not, and that the whole of it survives the
 * device being read and written between two openings.
 *
 * Everything stood in for is outside the app: the phone's clock, its storage,
 * the light sensor, the network and what the phone reserves for itself. The
 * store, the day, the strip and the sentence are the real ones.
 */

/** The gardener's units, stated rather than read off the device. */
const UNITS = defaultUnitPreferences('US');

/** A phone that reserves nothing for itself, so nothing is drawn off screen. */
const NO_INSETS: EdgeInsets = { top: 0, left: 0, right: 0, bottom: 0 };

/**
 * The two openings, and the one after them.
 *
 * The morning is the seeded season's own second day, so the day the screen
 * draws is a day the artefact holds rather than whichever day the suite runs
 * on. The rebuild happened the evening before it, which is where the defect was.
 */
const THE_MORNING = new Date('2026-08-19T08:00:00.000Z');
const THE_MORNING_AFTER = new Date('2026-08-20T08:00:00.000Z');

/** What the clock hands back, so a test can move the day between two mounts. */
const clock = { at: THE_MORNING };

/** What the rebuild moved, which is the number the sentence counts. */
const MOVED_JOBS = 3;

/** The sentence the strip draws, taken from the module that writes it. */
const PLAN_MOVED = planMovedLine(MOVED_JOBS, { noun: 'space', count: 1 });

vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => NO_INSETS,
}));

/** The palette, fixed rather than read off a light sensor and device storage. */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: 'light',
    ready: true,
    setChoice: () => undefined,
  }),
}));

vi.mock('../use-clock', () => ({ useClock: () => clock.at }));

/** Device storage, replaced per test so one opening cannot see another's writes. */
const storage = {
  getItem: vi.fn<(key: string) => Promise<string | null>>(),
  setItem: vi.fn<(key: string, value: string) => Promise<void>>(),
};

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: (key: string) => storage.getItem(key),
    setItem: (key: string, value: string) => storage.setItem(key, value),
  },
}));

/**
 * The Expo manifest, which is what a build publishes its environment into.
 *
 * The day pulls the reachability watch in, and it reads the manifest at import.
 * A test bundle has none, so this is the manifest an installed build would
 * carry, through the real `env-contract` schema.
 */
vi.mock('expo-constants', () => ({
  default: {
    expoConfig: {
      extra: {
        [PUBLIC_ENV_EXTRA_KEY]: {
          EXPO_PUBLIC_SUPABASE_URL: 'https://project.supabase.co',
          EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_plan_moved',
          EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'plan-moved.apps.googleusercontent.com',
        },
      },
    },
  },
}));

/** The database, which this walk never reaches. See `task-detail-primary.test.tsx`. */
vi.mock('../supabase', () => ({ supabase: null }));

/**
 * A phone that can reach the internet.
 *
 * The real watch asks the Supabase address over the network, which a test must
 * not do. It matters here beyond the usual reason: no signal is one of the five
 * states of this same strip, and the plan-moved line outranks it, so answering
 * from the machine the suite runs on would leave the assertion reading whichever
 * state won.
 */
vi.mock('../use-reachability', () => ({ useReachability: () => 'reachable' }));

/** A garden whose plan was rebuilt in the evening, with nobody told about it. */
const REBUILT_LAST_NIGHT: WireSeededSeason = {
  ...SEEDED_SEASON,
  replan: { saidOn: null, movedJobs: MOVED_JOBS, added: { noun: 'space', count: 1 } },
};

/**
 * The gate the tab shell stands behind, which is `app.tsx`'s own.
 *
 * The day is drawn once the device has answered and there is a garden, and not
 * before: a season is what every screen behind the tab bar reads, and setting
 * up is what a gardener with none is shown instead. Stated here in one line
 * rather than mounted whole, because the real gate is onboarding, the restore
 * and the account, none of which this walk is about.
 *
 * @param props.showing - Whether the day is the screen in front of the gardener.
 */
function BehindTheGate({ showing }: { readonly showing: boolean }): React.JSX.Element | null {
  const store = useSeasonStore();
  if (store.season === null) return null;
  return (
    <TasksScreen
      onComingBack={() => undefined}
      onOfferRest={() => undefined}
      onMovePlant={() => undefined}
      onOpenGarden={() => undefined}
      onOpenTask={() => undefined}
      onTakeOut={() => undefined}
      showing={showing}
      units={UNITS}
    />
  );
}

/**
 * Opens the day, the way the gardener opens it.
 *
 * The real store over the device, so what one opening writes is what the next
 * one reads back.
 *
 * @param showing - Whether the day is the screen in front of the gardener.
 */
async function openTheDay(showing = true): Promise<void> {
  await render(
    <ThemeProvider>
      <RecordProvider>
        <SeasonProvider>
          <BehindTheGate showing={showing} />
        </SeasonProvider>
      </RecordProvider>
    </ThemeProvider>,
  );
}

/**
 * The season in the most recent write of it, or null where none was written.
 *
 * Narrowed to the season's own key rather than taking whatever was written last,
 * because the day mounts more than one store: the record of the gardener's last
 * visit is written from the same screen, and it is often the later of the two.
 */
function lastWritten(): WireSeededSeason | null {
  const call = storage.setItem.mock.calls.filter(([key]) => key === SEASON_KEY).at(-1);
  if (call === undefined) return null;
  return JSON.parse(call[1]) as WireSeededSeason;
}

beforeEach(() => {
  clock.at = THE_MORNING;
  storage.getItem.mockReset();
  storage.setItem.mockReset();
  storage.getItem.mockResolvedValue(JSON.stringify(REBUILT_LAST_NIGHT));
  storage.setItem.mockResolvedValue(undefined);
});

describe('the plan-moved line, on the first day the day is opened after the rebuild', () => {
  it('is said at eight in the morning about a space added at ten at night', async () => {
    await openTheDay();

    // The whole reason this task exists. The rebuild happened yesterday evening
    // and the gardener is being told about it now, which is the first time they
    // could have been.
    await waitFor(() => {
      expect(screen.getByText(PLAN_MOVED)).toBeTruthy();
    });
  });

  it('writes that morning down, rather than the evening the rebuild happened', async () => {
    await openTheDay();

    await waitFor(() => {
      expect(lastWritten()?.replan?.saidOn).toBe('2026-08-19');
    });
    // Once, and once only. The season read off the device is never written
    // straight back, so this one write is the date going down, and the value
    // moving one way is what keeps it to one: a second would mean the day the
    // line belongs to had been rewritten under the gardener. Counted over the
    // season's own key, because the record of the last visit is written from
    // this same screen and is a write of its own.
    expect(storage.setItem.mock.calls.filter(([key]) => key === SEASON_KEY)).toHaveLength(1);
  });

  it('is not spent on a day the gardener has left behind another tab', async () => {
    // The tab a gardener leaves stays mounted, so the day goes on being built
    // behind the Garden tab they added the space from. Writing the line down
    // there is exactly how the report was lost: it would be spent on a screen
    // nobody was reading, and be gone by the morning they did open it.
    await openTheDay(false);

    // Waited on rather than asserted straight away, because the day is drawn
    // before the answer log is in and nothing at all is written down then
    // either. This is how the screen is known to have settled.
    await waitFor(() => {
      expect(screen.getByText(PLAN_MOVED)).toBeTruthy();
    });
    expect(lastWritten()).toBeNull();
  });
});

describe('the plan-moved line, once it has been said', () => {
  it('stands for the rest of that day, so a second opening still shows it', async () => {
    storage.getItem.mockResolvedValue(
      JSON.stringify({
        ...REBUILT_LAST_NIGHT,
        replan: { ...REBUILT_LAST_NIGHT.replan, saidOn: '2026-08-19' },
      }),
    );

    await openTheDay();

    await waitFor(() => {
      expect(screen.getByText(PLAN_MOVED)).toBeTruthy();
    });
    // Nothing written the second time. The date moves one way and is never
    // rewritten, which is what makes the day it was said on the day it belongs
    // to rather than the day it was last seen on.
    expect(lastWritten()).toBeNull();
  });

  it('is gone the morning after, because by then the plan is simply the plan', async () => {
    clock.at = THE_MORNING_AFTER;
    storage.getItem.mockResolvedValue(
      JSON.stringify({
        ...REBUILT_LAST_NIGHT,
        replan: { ...REBUILT_LAST_NIGHT.replan, saidOn: '2026-08-19' },
      }),
    );

    await openTheDay();

    // Waited on rather than asserted on the first frame: the day is drawn
    // before the answer log is in, so an assertion that a sentence is absent
    // would pass on an empty screen. The date at the top of the day is what
    // every state of this screen draws.
    await waitFor(() => {
      expect(screen.getByText(longDate('2026-08-20'))).toBeTruthy();
    });
    expect(screen.queryByText(PLAN_MOVED)).toBeNull();
  });
});
