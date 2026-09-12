import { render, screen, userEvent, within } from '@testing-library/react-native';
import type { ColorScheme } from '@trellis/design-tokens';
import {
  NOTIFICATION_KINDS,
  NOTIFICATION_KIND_VALUES,
  type NotificationKind,
} from '@trellis/domain';
import { describe, expect, it, vi } from 'vitest';

import { FAILED_HEADING } from '../day/copy';
import { ThemeProvider } from '../theme';
import { SHEET_SURFACE_ID } from '../ui/sheet';
import {
  BACK_TO_YOU,
  COULD_NOT_SAVE_NOTIFICATIONS,
  DELIVERY_TIME,
  MESSAGES,
  NONE_DELIVERED,
  NOTIFICATION_KIND_LABEL,
  OFF,
  ON,
  PHONE_NOTIFICATIONS,
  WHEN_IT_ARRIVES,
  changesItTo,
  hourLabel,
} from '../you/copy';
import { ACCOUNT_DEFAULT_REACH, CHOOSABLE_HOURS, type Reach } from '../you/reach';
import type { ReachHandle } from '../you/use-reach';
import { NotificationSettingsScreen } from './notification-settings-screen';

/**
 * The Notifications view, held to what the captain asked of it on 11 September
 * 2026.
 *
 * Two things were asked and this file proves both. **Every notification is
 * adjustable**: the case that walks the catalogue presses every kind there is
 * and reads back what each press sent, so the frost warning, which could not be
 * changed at all until this view existed, is held to the same claim as the
 * daily message rather than being named in a case of its own. **The view is
 * built to grow**: it walks `NOTIFICATION_KIND_VALUES` rather than a list
 * written here, so a kind added to the catalogue is a row this file already
 * asserts about.
 *
 * The hour is the one row that is not a kind, and what decides where it goes is
 * `deliveredAtTheChosenHour` on the catalogue rather than a kind named in the
 * screen, so the cases about it ask the catalogue which kind that is.
 *
 * **The answers are drawn over a stub handle**, because the store is a Supabase
 * read and a Supabase write and both are proved in `you/use-reach.test.tsx`.
 * What this file is about is what the view does with the answers once it has
 * them.
 */

/** The palette the screen is drawn in. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/** What the phone says about letting messages through, swapped per test. */
const platform = vi.hoisted<{ permission: 'granted' | 'denied' }>(() => ({
  permission: 'granted',
}));

/** How many times the row that leads out to the phone's own list was followed. */
const phoneSettings = vi.hoisted<{ opened: number }>(() => ({ opened: 0 }));

/**
 * The notification permission, fixed rather than read.
 *
 * The real hook is a platform call and an `AppState` subscription, and both are
 * proved in `notify/permission-watch.test.ts`. Replacing it is what lets this
 * file draw the view in both of its shapes.
 */
vi.mock('../notify/use-permission', () => ({
  useNotificationPermission: () => platform.permission,
  refreshNotificationPermission: () => undefined,
}));

/**
 * The way out to the phone's own notification list, counted rather than taken.
 *
 * It is an intent on a real handset, so nothing under this runner can follow
 * it; what the row promises is that pressing it asks the phone, which is what
 * this records.
 */
vi.mock('../notify/settings-link', () => ({
  openNotificationSettings: () => {
    phoneSettings.opened += 1;
    return Promise.resolve();
  },
}));

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is device storage and the light sensor, and both are proved
 * elsewhere.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** What each setter was last given. */
interface Sent {
  /** Every kind that was pressed, and what each press said. */
  readonly kinds: Partial<Record<NotificationKind, boolean>>;
  /** The hour the sheet last recorded. */
  hour: number | null;
}

/**
 * What the account says about being reached, already read.
 *
 * @param reach - The stored answer.
 * @param ready - Whether the account has answered yet.
 * @returns The handle, and what each setter was given.
 */
function reachHandle(
  reach: Reach = ACCOUNT_DEFAULT_REACH,
  ready = true,
): { handle: ReachHandle; sent: Sent } {
  const sent: Sent = { kinds: {}, hour: null };
  return {
    handle: {
      reach,
      ready,
      saveFailed: false,
      setNotification: (kind, value) => {
        sent.kinds[kind] = value;
      },
      setHour: (value) => {
        sent.hour = value;
      },
    },
    sent,
  };
}

/** Everything a case may say about the view it is drawing. */
interface Drawing {
  /** What the account says about being reached. */
  readonly reach?: ReachHandle;
  /** What the phone says about letting messages through. */
  readonly notifications?: 'granted' | 'denied';
  /** The way back to the You tab. */
  readonly onBack?: () => void;
}

/**
 * Draws the view.
 *
 * @param drawing - What this case is drawing, over the defaults.
 */
async function draw(drawing: Drawing = {}): Promise<void> {
  phoneSettings.opened = 0;
  platform.permission = drawing.notifications ?? 'granted';
  await render(
    <ThemeProvider>
      <NotificationSettingsScreen
        onBack={drawing.onBack ?? (() => undefined)}
        reach={drawing.reach ?? reachHandle().handle}
      />
    </ThemeProvider>,
  );
}

/**
 * A row, by the name and answer it announces.
 *
 * @param parts - The row's name, then whatever it states beside it.
 * @returns The row.
 */
function row(...parts: readonly string[]): ReturnType<typeof screen.getByRole> {
  return screen.getByRole('button', { name: parts.join(', ') });
}

/** The kind the catalogue says the chosen hour governs. */
const HOURLY_KIND = NOTIFICATION_KIND_VALUES.filter(
  (kind) => NOTIFICATION_KINDS[kind].deliveredAtTheChosenHour,
);

/** Every kind the chosen hour says nothing about. */
const UNHOURLY_KIND = NOTIFICATION_KIND_VALUES.filter(
  (kind) => !NOTIFICATION_KINDS[kind].deliveredAtTheChosenHour,
);

/** Every kind switched on, which is what a row's press is read against. */
const ALL_ON: Reach = {
  hourLocal: 7,
  answers: Object.fromEntries(NOTIFICATION_KIND_VALUES.map((kind) => [kind, true])),
};

describe('every notification the product sends', () => {
  it('is a row of this view, whatever the catalogue holds', async () => {
    await draw({ reach: reachHandle(ALL_ON).handle });

    for (const kind of NOTIFICATION_KIND_VALUES) {
      expect(row(NOTIFICATION_KIND_LABEL[kind], ON)).toBeTruthy();
    }
  });

  it('can be turned off, with no exception', async () => {
    const reach = reachHandle(ALL_ON);
    await draw({ reach: reach.handle });

    // The captain's own words on 11 September 2026: "frost warnings cannot be
    // changed, we should allow the user to change that. Every notification
    // should be adjustable." So the claim is made over the whole catalogue
    // rather than about one row, and the frost warning, which stated `Always
    // on` and carried no handler at all, is held to it like everything else.
    for (const kind of NOTIFICATION_KIND_VALUES) {
      await userEvent.press(row(NOTIFICATION_KIND_LABEL[kind], ON));
    }

    for (const kind of NOTIFICATION_KIND_VALUES) {
      expect(reach.sent.kinds[kind]).toBe(false);
    }
  });

  it('can be turned back on from the answer the account holds', async () => {
    const reach = reachHandle({
      hourLocal: 7,
      answers: Object.fromEntries(NOTIFICATION_KIND_VALUES.map((kind) => [kind, false])),
    });
    await draw({ reach: reach.handle });

    for (const kind of NOTIFICATION_KIND_VALUES) {
      await userEvent.press(row(NOTIFICATION_KIND_LABEL[kind], OFF));
    }

    for (const kind of NOTIFICATION_KIND_VALUES) {
      expect(reach.sent.kinds[kind]).toBe(true);
    }
  });

  it('says what the press will do, for a screen reader', async () => {
    await draw({ reach: reachHandle(ALL_ON).handle });

    // Two answers is the whole vocabulary, so the row carries no chevron and
    // nothing else on it says a press reaches anything at all.
    for (const kind of NOTIFICATION_KIND_VALUES) {
      expect(row(NOTIFICATION_KIND_LABEL[kind], ON).props['accessibilityHint']).toBe(
        changesItTo(OFF),
      );
    }
  });

  it('opens on whatever the kind declares, where the gardener has said nothing', async () => {
    await draw();

    // No row means nobody has answered, and what the view states then is the
    // product's own opening position rather than a guess: the same default the
    // sweep that decides whether to send reads.
    for (const kind of NOTIFICATION_KIND_VALUES) {
      const stated = NOTIFICATION_KINDS[kind].enabledByDefault ? ON : OFF;
      expect(row(NOTIFICATION_KIND_LABEL[kind], stated)).toBeTruthy();
    }
  });
});

describe('the hour, which is one answer for the account', () => {
  it('stands under the one kind the catalogue says it governs', async () => {
    await draw({ reach: reachHandle(ALL_ON).handle });

    // Which kind that is is read off `deliveredAtTheChosenHour` rather than
    // named in the screen, so the case asks the catalogue the same question the
    // view asks it. There is one such row however many kinds read the hour,
    // because `digest_hour_local` is one hour for the whole account.
    expect(screen.getAllByText(DELIVERY_TIME)).toHaveLength(1);
    expect(row(DELIVERY_TIME, hourLabel(7))).toBeTruthy();
  });

  it('is absent where that kind is switched off', async () => {
    for (const kind of HOURLY_KIND) {
      await draw({ reach: reachHandle({ hourLocal: 7, answers: { [kind]: false } }).handle });

      // An hour for a message nobody is getting is an answer about nothing.
      expect(screen.queryByText(DELIVERY_TIME)).toBeNull();
    }
  });

  it('is not drawn under a kind the hour says nothing about', async () => {
    for (const kind of UNHOURLY_KIND) {
      const off = Object.fromEntries(NOTIFICATION_KIND_VALUES.map((each) => [each, false]));
      await draw({
        reach: reachHandle({ hourLocal: 7, answers: { ...off, [kind]: true } }).handle,
      });

      // A frost warning fires on the night the frost falls and cannot wait for
      // a morning, so the row would claim to decide when something arrives that
      // it has nothing to do with.
      expect(screen.queryByText(DELIVERY_TIME)).toBeNull();
    }
  });

  it('opens the hours over the view, and records the one that is pressed', async () => {
    const reach = reachHandle(ALL_ON);
    await draw({ reach: reach.handle });

    await userEvent.press(row(DELIVERY_TIME, hourLabel(7)));
    const sheet = within(screen.getByTestId(SHEET_SURFACE_ID));
    expect(sheet.getByText(WHEN_IT_ARRIVES)).toBeTruthy();

    const last = CHOOSABLE_HOURS.at(-1) ?? 7;
    await userEvent.press(sheet.getByRole('button', { name: hourLabel(last) }));

    expect(reach.sent.hour).toBe(last);
    expect(screen.queryByTestId(SHEET_SURFACE_ID)).toBeNull();
  });
});

describe('a phone that will let nothing through', () => {
  it('heads the answers with what that costs', async () => {
    await draw({ notifications: 'denied' });

    // The bar over it already says `Notifications`, so what the heading is for
    // is the one fact none of the rows can carry: that nothing arrives. Said
    // over the group because it is true of every row at once.
    expect(screen.getByText(NONE_DELIVERED)).toBeTruthy();
  });

  it('opens the list on the way out to the phone’s own settings', async () => {
    await draw({ notifications: 'denied' });

    await userEvent.press(row(PHONE_NOTIFICATIONS, OFF));

    expect(phoneSettings.opened).toBe(1);
  });

  it('keeps every stored answer where the account holds it, and every press live', async () => {
    const reach = reachHandle(ALL_ON);
    await draw({ notifications: 'denied', reach: reach.handle });

    // What shows the gardener's answers are kept is that they are still there
    // and still theirs to change, which is worth more than a sentence promising
    // it.
    for (const kind of NOTIFICATION_KIND_VALUES) {
      await userEvent.press(row(NOTIFICATION_KIND_LABEL[kind], ON));
      expect(reach.sent.kinds[kind]).toBe(false);
    }
  });

  it('says nothing of the kind where the phone is letting messages through', async () => {
    await draw({ notifications: 'granted' });

    expect(screen.queryByText(NONE_DELIVERED)).toBeNull();
    expect(screen.queryByText(PHONE_NOTIFICATIONS)).toBeNull();
  });
});

describe('the frame around the answers', () => {
  it('is titled after the row that opens it, and says where back goes', async () => {
    await draw();

    // The title is the row's own word rather than the heading over that row,
    // which is the rule the city screen was corrected to on 11 September 2026:
    // a row and the screen it opens are one name read twice.
    expect(screen.getByText(MESSAGES)).toBeTruthy();
    // The way back is a glyph carrying its own name rather than a word on the
    // bar, so it is read the way a screen reader reads it.
    expect(screen.getByRole('button', { name: BACK_TO_YOU })).toBeTruthy();
  });

  it('goes back to the tab it was opened from', async () => {
    const back = vi.fn();
    await draw({ onBack: back });

    await userEvent.press(screen.getByRole('button', { name: BACK_TO_YOU }));

    expect(back).toHaveBeenCalledTimes(1);
  });

  it('states nothing until the account has answered', async () => {
    await draw({ reach: reachHandle(ACCOUNT_DEFAULT_REACH, false).handle });

    // The account default is what a fresh profile holds rather than what this
    // gardener said, and a row drawn from it would tell somebody who had
    // switched a kind off that it was still on for as long as the read took.
    // The bar is drawn either way, because the way back may not depend on a
    // network.
    for (const kind of NOTIFICATION_KIND_VALUES) {
      expect(screen.queryByText(NOTIFICATION_KIND_LABEL[kind])).toBeNull();
    }
    expect(screen.getByRole('button', { name: BACK_TO_YOU })).toBeTruthy();
  });
});

describe('a change the account would not take', () => {
  it('says so above the answers, and never under them', async () => {
    const reach = reachHandle(ALL_ON);
    await draw({ reach: { ...reach.handle, saveFailed: true } });

    expect(screen.getByText(FAILED_HEADING)).toBeTruthy();
    expect(screen.getByText(COULD_NOT_SAVE_NOTIFICATIONS)).toBeTruthy();
    // The rows have not moved, because they are the retry the card offers
    // rather than a second control inside it.
    for (const kind of NOTIFICATION_KIND_VALUES) {
      expect(row(NOTIFICATION_KIND_LABEL[kind], ON)).toBeTruthy();
    }
  });

  it('names no kind, because one write carries every answer at once', async () => {
    const reach = reachHandle(ALL_ON);
    await draw({ reach: { ...reach.handle, saveFailed: true } });

    // A sentence naming one kind would be true about one row and silent about
    // the others, and naming them all would grow a clause per kind added to the
    // catalogue.
    for (const kind of NOTIFICATION_KIND_VALUES) {
      expect(COULD_NOT_SAVE_NOTIFICATIONS.toLowerCase()).not.toContain(
        NOTIFICATION_KIND_LABEL[kind].toLowerCase(),
      );
    }
  });

  it('says nothing at all while every change is landing', async () => {
    await draw();

    expect(screen.queryByText(FAILED_HEADING)).toBeNull();
  });
});
