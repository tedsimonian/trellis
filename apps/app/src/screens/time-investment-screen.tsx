import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { withAmountStep, withUnit, type TimeInvestment } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';

import { textStyle, useThemed } from '../theme';
import { Band } from '../ui/band';
import { ChoiceButton } from '../ui/controls';
import { CountedField } from '../ui/counted-field';
import { PushedScreen } from '../ui/pushed-screen';
import {
  BACK_TO_YOU,
  LESS_TIME,
  MORE_TIME,
  PLANNED_A_WEEK_AT_A_TIME,
  TIME_INVESTMENT,
} from '../you/copy';
import { timeInvestmentView } from '../you/time-investment-view';

/**
 * The Time investment view: how much time a gardener will give, in their own
 * figure.
 *
 * The captain asked for it on 11 September 2026, having played a row that
 * offered five bands: a number dial that changes with the unit, a unit selector
 * of hours and minutes, and a length selector of day, week, bi-weekly, monthly
 * and yearly, so that ten minutes a week, an hour a day and thirty minutes
 * every two weeks are all answers somebody can give. It is a view of its own
 * rather than a wider row, which is the captain's own standing rule that a
 * setting carrying more than one control is reached from the You page.
 *
 * **It holds no rule at all.** `you/time-investment-view.ts` decides what the
 * three controls offer and what the view states back, and the three handlers
 * here are the domain's own: a press of the dial is `withAmountStep`, a press
 * in the unit stack is `withUnit`, and a press in the period stack is the
 * period alone, because a period needs no snapping and nothing about the
 * amount moves with it.
 *
 * **An absurd combination is unreachable rather than refused.** Both dial
 * targets shut at the ends of the standing unit's own bounds, and changing the
 * unit lands the amount on the nearest figure the new dial can really state, so
 * there is no answer to reject and no error to draw. What the gardener is shown
 * instead is the figure the three controls have come to, in plain words, at the
 * top of the screen where they are reading.
 *
 * **There is no control at the foot and nothing to confirm.** Every press is
 * the answer, `useTimeInvestment` writes it through `account-writes.ts`, and
 * the way back in the bar is the whole way out; a write the account would not
 * take is said on the tab this was opened from, over the row that states it.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // A stack of answers, at the gap the design system draws between two of
    // them, which is what `ui/asked-screen.tsx` already draws a closed question
    // in.
    answers: {
      gap: tokens.space.xs,
    },
    // The figure the three controls have come to, in the serif, at the step
    // `screens/change-city-screen.tsx` states the city it found at: it is the
    // one thing on this screen the gardener came to be told.
    figure: {
      ...textStyle('displayMedium'),
      color: color('text.primary', scheme),
    },
    // The whole block. One gap between the four things on it, which is the step
    // between two blocks of a screen rather than the step inside one: the two
    // stacks are told apart by the room around them, so a heading over each
    // would be two more words on a surface the captain asked for fewer of.
    block: {
      gap: tokens.space.md,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * How much time the gardener will give, on the view the row opens.
 *
 * @param props.investment - The three parts the account holds.
 * @param props.onChange - What any of the three controls answering does.
 * @param props.onBack - The way back to the You tab.
 */
export function TimeInvestmentScreen({
  investment,
  onChange,
  onBack,
}: {
  readonly investment: TimeInvestment;
  readonly onChange: (value: TimeInvestment) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const view = timeInvestmentView(investment);
  return (
    <PushedScreen backLabel={BACK_TO_YOU} listed onBack={onBack} title={TIME_INVESTMENT}>
      <View style={styles.block}>
        <Text style={styles.figure}>{view.figure}</Text>
        <CountedField
          fewerDisabled={view.dial.fewerDisabled}
          fewerLabel={LESS_TIME}
          moreDisabled={view.dial.moreDisabled}
          moreLabel={MORE_TIME}
          noun={view.dial.noun}
          onFewer={() => {
            onChange(withAmountStep(investment, -1));
          }}
          onMore={() => {
            onChange(withAmountStep(investment, 1));
          }}
          value={view.dial.value}
        />
        <View style={styles.answers}>
          {view.units.map((unit) => (
            <ChoiceButton
              key={unit.value}
              label={unit.label}
              leading
              onPress={() => {
                onChange(withUnit(investment, unit.value));
              }}
              selected={unit.selected}
            />
          ))}
        </View>
        <View style={styles.answers}>
          {view.periods.map((period) => (
            <ChoiceButton
              key={period.value}
              label={period.label}
              leading
              onPress={() => {
                onChange({ ...investment, period: period.value });
              }}
              selected={period.selected}
            />
          ))}
        </View>
        {/* Resting, because nothing has gone wrong, and the clock because the
            sentence is about how the plan spends the answer from now on. It is
            the same pair `screens/change-city-screen.tsx` draws its own
            consequence on. */}
        <Band hue="rest" mark="clock" sentence={PLANNED_A_WEEK_AT_A_TIME} />
      </View>
    </PushedScreen>
  );
}
