import { render, screen, userEvent } from '@testing-library/react-native';
import {
  AMOUNT_BOUNDS_BY_UNIT,
  TIME_PERIOD_VALUES,
  TIME_UNIT_VALUES,
  withAmountStep,
  withUnit,
  type TimeInvestment,
} from '@trellis/domain';
import { describe, expect, it, vi } from 'vitest';

import { ThemeProvider } from '../theme';
import {
  investmentPhrase,
  LESS_TIME,
  MORE_TIME,
  PERIOD_LABEL,
  PLANNED_A_WEEK_AT_A_TIME,
  UNIT_LABEL,
} from '../you/copy';

import { TimeInvestmentScreen } from './time-investment-screen';

/**
 * The Time investment view, held to the two things only a rendered tree says.
 *
 * `you/time-investment-view.test.ts` proves what the view offers and
 * `ui/counted-field.test.tsx` proves that a shut target is drawn shut, and
 * neither of them says the screen between the two reads either one. That gap is
 * the shape of the defect `ui/garden/container-spec-card.test.tsx` was written
 * for: a table can be right while the component ignores it.
 *
 * It is worth a drawn test here because what the two halves make together is the
 * captain's own requirement, which is that **an absurd combination is
 * unreachable at the control rather than refused after the fact**. So both ends
 * of the dial have to really be shut on the glass, and every press has to hand
 * back the domain's own answer rather than a figure this screen worked out:
 * `withAmountStep` and `withUnit` are what keep an amount inside the bounds of
 * whichever dial it lands on, so a press that reached past either of them would
 * be this screen inventing a week the product cannot hold.
 *
 * One palette, because nothing claimed here is about ink: `ui/controls.test.tsx`
 * and `ui/counted-field.test.tsx` each hold their own control in both of them,
 * and what is measured here is which press does what.
 */

/**
 * The theme, fixed rather than resolved.
 *
 * Every control on this screen is the app's own `Pressable`, which reads the
 * palette so that it can draw its focus ring, and the real hook reads device
 * storage and the light sensor. The module is named as an `import` so the
 * factory is held to its exports.
 */
vi.mock(import('../use-theme'), () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: 'light',
    ready: true,
    setChoice: () => undefined,
  }),
}));

/**
 * How many controls the dial itself carries.
 *
 * `component-inputs.html`'s own pair, which is the two targets with the value
 * between them. It is named so the count below is derived rather than written
 * down: every other control on the screen is one per value the catalogue
 * declares, and the way back is the bar's own.
 */
const DIAL_TARGETS = 2;

/**
 * How many controls the bar over the block carries.
 *
 * `PushedScreen` draws the way back and the name of what the screen is about,
 * and the name is not a control, so the whole bar is one.
 */
const BAR_CONTROLS = 1;

/** A week, so a case can state the one part it is about and no more. */
function investment(parts: Partial<TimeInvestment> = {}): TimeInvestment {
  return { amount: 30, unit: 'minute', period: 'week', ...parts };
}

/**
 * Draws the view over a week, recording every answer its controls hand back.
 *
 * The screen is drawn once and nothing re-renders it, so each press is answered
 * against the week it opened on rather than against the one before it, which is
 * what lets a case press twice and read both answers.
 *
 * @param standing - The week the account holds.
 * @param answered - Every value the three controls hand back, in order.
 */
async function draw(standing: TimeInvestment, answered: TimeInvestment[] = []): Promise<void> {
  await render(
    <ThemeProvider>
      <TimeInvestmentScreen
        investment={standing}
        onBack={() => undefined}
        onChange={(value) => answered.push(value)}
      />
    </ThemeProvider>,
  );
}

/**
 * What one of the dial's two targets really carries, off the drawn tree.
 *
 * @param label - What a screen reader says the target does.
 * @returns The state the target is drawn with.
 */
function dialTarget(label: string): unknown {
  return screen.getByLabelText(label).props['accessibilityState'];
}

describe.each(TIME_UNIT_VALUES)('the dial standing in %s', (unit) => {
  const bounds = AMOUNT_BOUNDS_BY_UNIT[unit];

  it('is shut at the smallest amount this unit states', async () => {
    await draw(investment({ amount: bounds.least, unit }));

    expect(dialTarget(LESS_TIME)).toMatchObject({ disabled: true });
    expect(dialTarget(MORE_TIME)).toMatchObject({ disabled: false });
  });

  it('is shut at the largest', async () => {
    await draw(investment({ amount: bounds.most, unit }));

    expect(dialTarget(LESS_TIME)).toMatchObject({ disabled: false });
    expect(dialTarget(MORE_TIME)).toMatchObject({ disabled: true });
  });

  it('is open at both ends one step in from the bottom', async () => {
    // A dial of one stop has no in between at all, so the claim is stated
    // rather than assumed: this case cannot pass by having nothing left to
    // measure.
    expect(bounds.least + bounds.step).toBeLessThanOrEqual(bounds.most);

    await draw(investment({ amount: bounds.least + bounds.step, unit }));

    expect(dialTarget(LESS_TIME)).toMatchObject({ disabled: false });
    expect(dialTarget(MORE_TIME)).toMatchObject({ disabled: false });
  });
});

describe('what each of the three controls hands back', () => {
  it('steps the amount by the domain’s own step and never by one', async () => {
    const standing = investment();
    const answered: TimeInvestment[] = [];
    await draw(standing, answered);

    await userEvent.press(screen.getByLabelText(MORE_TIME));
    await userEvent.press(screen.getByLabelText(LESS_TIME));

    expect(answered).toStrictEqual([withAmountStep(standing, 1), withAmountStep(standing, -1)]);
  });

  it('snaps the amount into the new dial rather than carrying it across', async () => {
    // The most a dial in minutes states is past the top of the dial in hours,
    // so a screen that simply changed the unit would state a week the control
    // under it could not reach and could not walk back from.
    const standing = investment({ amount: AMOUNT_BOUNDS_BY_UNIT.minute.most, unit: 'minute' });
    const answered: TimeInvestment[] = [];
    await draw(standing, answered);

    await userEvent.press(screen.getByRole('button', { name: UNIT_LABEL.hour }));

    expect(answered).toStrictEqual([withUnit(standing, 'hour')]);
    expect(answered[0]?.amount).toBeGreaterThanOrEqual(AMOUNT_BOUNDS_BY_UNIT.hour.least);
    expect(answered[0]?.amount).toBeLessThanOrEqual(AMOUNT_BOUNDS_BY_UNIT.hour.most);
  });

  it('moves the period alone, because nothing about the amount moves with it', async () => {
    const standing = investment();
    const answered: TimeInvestment[] = [];
    await draw(standing, answered);

    for (const period of TIME_PERIOD_VALUES) {
      await userEvent.press(screen.getByRole('button', { name: PERIOD_LABEL[period] }));
    }

    expect(answered).toStrictEqual(TIME_PERIOD_VALUES.map((period) => ({ ...standing, period })));
  });
});

describe('what the view tells the gardener', () => {
  it('states the week the three controls have come to, in plain words', async () => {
    // An hour a day, which is the captain's own example of a week no band could
    // have named. It is the phrase the row on the You tab states and the phrase
    // the failure card says, because `investmentPhrase` is the one wording of a
    // week anywhere in the product.
    const standing = investment({ amount: 1, unit: 'hour', period: 'day' });
    await draw(standing);

    expect(screen.getByText(investmentPhrase(standing))).toBeTruthy();
  });

  it('says in one sentence what the plan can honestly do with a day or a month', async () => {
    await draw(investment({ period: 'month' }));

    // Every period is offered and the shortfall is said rather than hidden,
    // which is the gardener deciding: the planner counts a trailing week, so a
    // month named here becomes a share of each week rather than a month saved
    // up.
    expect(screen.getByText(PLANNED_A_WEEK_AT_A_TIME)).toBeTruthy();
  });

  it('carries no control under the stacks, because every press is itself the answer', async () => {
    await draw(investment());

    // The way back in the bar, the dial's own pair, and one control per value
    // each stack offers. A control under them would be a week the gardener had
    // answered and not yet given, which is a state this screen cannot be in.
    expect(screen.getAllByRole('button')).toHaveLength(
      BAR_CONTROLS + DIAL_TARGETS + TIME_UNIT_VALUES.length + TIME_PERIOD_VALUES.length,
    );
  });
});
