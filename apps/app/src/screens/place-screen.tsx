import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { textStyle, useThemed } from '../theme';
import { BackBar } from '../ui/app-bar';
import { ContentBlock } from '../ui/block';
import { useFootPadding } from '../ui/screen-edges';
import { OutlineButton } from '../ui/controls';
import { FailureCard } from '../ui/statements';
import type { AccountCity } from '../you/city';
import { FAILED_HEADING } from '../day/copy';
import { BACK_TO_YOU, CHANGE_MY_CITY, PLACE_TITLE, couldNotSaveCity } from '../you/copy';
import { placeDetail, type PlaceDetail } from '../you/place';

/**
 * The city screen: which city a new bed is planned against, the zone it is in,
 * and the way to change the city.
 *
 * **It states two things and offers one control**, on the captain's playtest of
 * 3 September 2026. It used to state what a city is for, which map named the
 * zone, the whole of both frost bands, the note the derivation wrote down, the
 * terrain guard's own caution and a disclosure naming where the figures were
 * read from, and the captain called every one of those unnecessary. So the
 * screen keeps the city, the zone as a bare figure, and the control, and the
 * sentence that used to sit under the control went with the rest: the captain
 * asked for the control rather than for prose around it.
 *
 * **It corrects as well as states, as of 24 August 2026.** Setting up promises
 * "Wrong city? You can change it any time" and nothing anywhere kept that
 * promise, so this screen carries the control `screens-your-city.html` draws.
 * What a change reaches is the captain's own decision: a new bed and no bed that
 * already stands.
 *
 * **It is drawn from the city and not from the garden.** `you/city.ts` answers
 * which city that is: the place the garden is in until a gardener changes it,
 * and the place they chose from then on.
 *
 * **It leads with the city, in the serif at `displayHeader`.** That is the
 * card's own arrangement, and it is the first of the three facts onboarding's
 * give-back hands over, so a gardener meets it a second time in an order they
 * have already read.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The whole of the screen's content, 8dp inside the scroll's own 12, which
    // is the edge the change-city screen this hands over to draws at as well.
    // It was the account screen's edge too until 5 September 2026, when that
    // screen's stated facts moved to `PICK_ROW_HEADING_INSET` along with the row
    // inset under them.
    //
    // Nothing here moved with it, and that is a decision rather than an
    // omission. `PICK_ROW_HEADING_INSET` is an alignment to a `PickRow`, so it
    // belongs where rows stand: the account screen's facts are the quiet word
    // over a list that holds one, and this screen holds no row at all. This
    // figure is not the same kind of value either, because it insets the whole
    // of the screen's content, the city in the serif included, rather than one
    // block inside a list. Reading the row heading's inset here would use a
    // constant outside the meaning its own name states, and would leave the next
    // reader looking for the rows it lines up with. So the two screens behind
    // the You tab no longer ink at one leading edge, and whether they should
    // share one of their own is the design system's question rather than this
    // screen's; it is staged in
    // `docs/design-requests/2026-09-05-a-row-in-line-with-the-controls-beside-it.md`.
    body: {
      gap: tokens.space.sm,
      paddingHorizontal: tokens.space.xs,
      paddingTop: tokens.space.xs,
    },
    // The card pads its scroll `0 12px 16px`, which is the list geometry both
    // the You tab and the account screen draw. The 16 at the foot is added to
    // whatever the phone reserved, because the tab bar is not drawn over this
    // screen. See `useFootPadding`.
    list: {
      paddingHorizontal: tokens.space.sm,
    },
    // The one block the screen is drawn in: the bar and everything under it take
    // the same left edge and the same width.
    block: {
      flex: 1,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    // The city itself, in the serif, at the step the card sets it. It is the
    // subject of the screen: the zone under it is true because a new bed would
    // be planned here and nowhere else.
    place: {
      ...textStyle('displayHeader'),
      color: color('text.primary', scheme),
    },
    // The zone, at the step the account screen states its one fact at. It is a
    // fact under the city rather than the screen's subject, which is why it is
    // not the serif.
    zoneLabel: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * Everything between the app bar and the foot of the scroll.
 *
 * @param props.detail - What the screen states.
 * @param props.failure - What to say over the control when the last change was
 *        not kept, or null where nothing failed.
 * @param props.onChange - Where the outlined control leads.
 * @returns The body.
 */
function PlaceBody({
  detail,
  failure,
  onChange,
}: {
  readonly detail: PlaceDetail;
  readonly failure: string | null;
  readonly onChange: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.body}>
      <View>
        <Text style={styles.place}>{detail.where}</Text>
        <Text style={styles.zoneLabel}>{detail.zone}</Text>
      </View>
      {/* Over the control and never under it, because that control is the retry
          it offers, and with none of its own for the same reason. The city above
          it has not moved, because nothing is stated until it is stored. */}
      {failure === null ? null : <FailureCard heading={FAILED_HEADING} sentence={failure} />}
      {/* The outline and not the filled control, which is what the card draws:
          this is a way out of the screen rather than the thing the screen exists
          to state, and the statement above it is what the gardener came for. */}
      <OutlineButton label={CHANGE_MY_CITY} onPress={onChange} />
    </View>
  );
}

/**
 * The city screen.
 *
 * Nothing here reads the clock any more: both figures are the city's own, and
 * neither is a day of the year that has to be placed into the year being lived
 * through.
 *
 * @param props.city - The city a new bed is planned against.
 * @param props.saveFailed - Whether the last change could not be kept, which is
 *        the one thing this screen says that is not read off the record.
 * @param props.onBack - The way back to the You tab.
 * @param props.onChange - The way to the location question.
 * @returns The screen.
 */
export function PlaceScreen({
  city,
  saveFailed,
  onBack,
  onChange,
}: {
  readonly city: AccountCity;
  readonly saveFailed: boolean;
  readonly onBack: () => void;
  readonly onChange: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const footPadding = useFootPadding(tokens.space.md);

  return (
    <View style={styles.page}>
      <ContentBlock style={styles.block}>
        <BackBar backLabel={BACK_TO_YOU} onBack={onBack} title={PLACE_TITLE} />
        <ScrollView contentContainerStyle={[styles.list, { paddingBottom: footPadding }]}>
          <PlaceBody
            detail={placeDetail(city)}
            failure={saveFailed ? couldNotSaveCity(city.location.label) : null}
            onChange={onChange}
          />
        </ScrollView>
      </ContentBlock>
    </View>
  );
}
