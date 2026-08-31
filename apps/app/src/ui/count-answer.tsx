import { tokens } from '@trellis/design-tokens';
import type { ContainerKind } from '@trellis/domain';
import { StyleSheet, View } from 'react-native';

import { ONE_FEWER, ONE_MORE } from '../garden/copy';
import { countIsCapped, countWithin, COUNT_OPENS_AT } from '../onboarding/questions';
import { containerCountNoun } from '../onboarding/space';
import { ContainerRoom } from './container-room';
import { CountedField } from './counted-field';

/**
 * How many of them, answered by the design system's own counting panel.
 *
 * One drawing of one question, read by both surfaces that ask it: setting up a
 * space, and adding a container to one that already exists. Two copies would be
 * two answers to a settled question, which is the same argument
 * `band-choices.ts` is a module for.
 *
 * It replaced a list of four answers on 25 August 2026, on the captain's ruling
 * that nothing a gardener builds is capped by a drawing. The list's top answer
 * was `Four or more` and it was stored as the four it opened at, so a gardener
 * with seven pots described four and every count above three was a number the
 * product could not be told. `component-inputs.html` draws this panel and says
 * what it is for: "the product's answer to every count a gardener owns".
 *
 * It decides nothing. `questions.ts` holds the floor, the ceiling and the clamp,
 * and `onboarding/space.ts` holds the noun, which is the same noun the phrase
 * the gardener confirms two screens later is built from.
 */

/**
 * One stylesheet rather than a pair, because nothing here carries a colour.
 *
 * Every colour on this surface belongs to the panel and to the card, and both
 * of those hold their own palettes. What is left is two gaps.
 */
const styles = StyleSheet.create({
  // The panel itself, at the same distance under the question as a list of
  // answers, so the two shapes of one screen sit on the same line.
  panel: {
    marginTop: tokens.space.md,
  },
});

/**
 * The panel, and the note the plan draws over it once its ceiling binds.
 *
 * `ui/container-room.tsx` is that note and holds the whole of when it is drawn,
 * because setting up and the flow that adds a container to a bed both reach it
 * through here and two drawings of one note is how two surfaces come to say
 * different things about the same ceiling. No plan sets a ceiling today.
 *
 * @param props.kind - What the container is, which names what is being counted,
 *        or null where the count is somehow reached before the kind is answered.
 * @param props.count - What the count stands at, or null before it is touched.
 * @param props.room - How many more containers the plan holds, or null for none.
 * @param props.onCount - What each press records.
 */
export function CountAnswer({
  kind,
  count,
  room,
  onCount,
}: {
  readonly kind: ContainerKind | null;
  readonly count: number | null;
  readonly room: number | null;
  readonly onCount: (count: number) => void;
}): React.JSX.Element {
  const value = countWithin(count ?? COUNT_OPENS_AT, room);
  const capped = countIsCapped(value, room);
  return (
    <>
      <ContainerRoom count={value} room={room} />
      <View style={styles.panel}>
        <CountedField
          fewerDisabled={value <= COUNT_OPENS_AT}
          fewerLabel={ONE_FEWER}
          moreDisabled={capped}
          moreLabel={ONE_MORE}
          noun={containerCountNoun(kind, value)}
          onFewer={() => {
            onCount(countWithin(value - 1, room));
          }}
          onMore={() => {
            onCount(countWithin(value + 1, room));
          }}
          value={value}
        />
      </View>
    </>
  );
}
