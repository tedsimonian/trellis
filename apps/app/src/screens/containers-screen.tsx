import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type { ContainerGroup, ContainerList, ContainerRow } from '../garden/containers';
import { ADD_A_PLANT, BACK_FROM_CONTAINERS } from '../garden/copy';
import { textStyle, useThemed } from '../theme';
import { OutlineButton } from '../ui/controls';
import { PickGroup, PickRow, type PickRowProps } from '../ui/pick-row';
import { PushedScreen } from '../ui/pushed-screen';

/**
 * What there is in a bed to plant in, and what one of those things is.
 *
 * `garden-containers.html` draws both, and they are one file because they are
 * the same frame with the same row primitive in it: a list of what the bed
 * holds with the way in to adding one pinned under it, and one container's own
 * answers grouped the way the space's own settings group theirs.
 *
 * Neither decides anything. `garden/containers.ts` answers what every row says
 * and which of them open something, so whether a row leads anywhere is decided
 * there rather than in a branch here.
 *
 * **A row states its answer beside its name**, which is `PickRow`'s own `value`,
 * and the two rows that answer under their name instead hand it a `caption`.
 * Every row here was its own answer with the question under it until 6 September
 * 2026; `garden/containers.ts` says what changed and why.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The gap between one group and the next, which is the gap the space's own
    // settings draw between theirs. The first group pays none of it, so the
    // style is left off rather than overridden with a zero: nothing in the
    // design system names that figure, and a literal here is a size that cannot
    // move when the system moves.
    group: {
      paddingTop: tokens.space.md,
    },
    // The heading over the list, at the step this system gives the one thing a
    // screen exists to say.
    heading: {
      ...textStyle('actionTitle'),
      color: color('text.primary', scheme),
      paddingBottom: tokens.space.sm,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** What pressing each row of a container's own screen does. */
export interface ContainerActs {
  /** Opens the four counts, which is onboarding's own count question. */
  readonly onCount: () => void;
  /** Opens the naming screen for this container. */
  readonly onLabel: () => void;
  /** Opens the bands one of the three size answers is asked in. */
  readonly onSize: (dimension: 'length' | 'width' | 'depth') => void;
  /** Opens the three answers the fill question is asked in. */
  readonly onFilled: () => void;
  /** Opens whether the product is planning for this group at all. */
  readonly onResting: () => void;
  /** Opens the confirmation that takes the group out. */
  readonly onRemove: () => void;
}

/**
 * One row of a container's own screen.
 *
 * Every row that opens something is handed `onOpen` rather than `onPress`, which
 * is what draws the chevron: each of them is a question reopened on a screen of
 * its own, the fill answer included, which `ContainerRoute` opens as the
 * `alreadyFilled` question. A row that opens nothing is handed neither, which is
 * what draws it as a statement rather than as a control that answers a press
 * with silence. The two that do that are the kind, which is fixed for the life
 * of the container, and the last group in a bed, which cannot be taken out
 * because a bed with nothing to plant in is a bed the flows that add a plant
 * cannot use. That last one keeps its second line either way, because what it
 * says is what the act costs rather than what the answer is.
 *
 * @param row - What the pure module decided.
 * @param acts - What each kind of press does.
 * @returns The row.
 */
function rowFor(row: ContainerRow, acts: ContainerActs): PickRowProps {
  const { label } = row;
  switch (row.kind) {
    case 'stated':
      return { label, value: row.value };
    case 'count':
      return { label, value: row.value, onOpen: acts.onCount };
    case 'name':
      return { label, caption: row.caption, onOpen: acts.onLabel };
    case 'size':
      return {
        label,
        value: row.value,
        onOpen: () => {
          acts.onSize(row.dimension);
        },
      };
    case 'filled':
      return { label, value: row.value, onOpen: acts.onFilled };
    case 'resting':
      return { label, value: row.value, onOpen: acts.onResting };
    case 'remove':
      return row.canGo
        ? { label, caption: row.caption, onOpen: acts.onRemove }
        : { label, caption: row.caption };
  }
}

/**
 * The list of what a bed holds, with the way in to adding one under it.
 *
 * @param props.title - What the gardener calls the bed, which the bar carries.
 * @param props.list - What `containerList` decided.
 * @param props.onOpen - What pressing a row does, which is to open that container.
 * @param props.onAdd - What the control under the list does.
 * @param props.onBack - The way back to the space's own settings.
 */
export function ContainerListScreen({
  title,
  list,
  onOpen,
  onAdd,
  onBack,
}: {
  readonly title: string;
  readonly list: ContainerList;
  readonly onOpen: (containerId: string) => void;
  readonly onAdd: () => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <PushedScreen
      backLabel={BACK_FROM_CONTAINERS}
      foot={<OutlineButton label={list.add} onPress={onAdd} />}
      listed
      onBack={onBack}
      title={title}
    >
      <View>
        <Text style={styles.heading}>{list.heading}</Text>
        {list.rows.map((row, index) => (
          <PickRow
            caption={row.caption}
            divided={index > 0}
            key={row.containerId}
            label={row.label}
            onOpen={() => {
              onOpen(row.containerId);
            }}
          />
        ))}
      </View>
    </PushedScreen>
  );
}

/**
 * One container's own screen.
 *
 * **The control at its foot puts a plant in this container**, and it is the
 * captain's own ask of 11 September 2026: "then be able to add plants to that
 * container". It is at the foot rather than in a group because it is an act
 * rather than an answer, which is the same place and the same reasoning the list
 * one level up draws `Add a container` at, and the flow it opens is the one the
 * bed's own screen opens with the container carried into it.
 *
 * @param props.title - What the gardener calls the container, in the bar.
 * @param props.groups - What `containerScreen` decided.
 * @param props.acts - What each kind of press does.
 * @param props.onAddPlant - What the control at the foot opens.
 * @param props.onBack - The way back to the list.
 */
export function ContainerScreen({
  title,
  groups,
  acts,
  onAddPlant,
  onBack,
}: {
  readonly title: string;
  readonly groups: readonly ContainerGroup[];
  readonly acts: ContainerActs;
  readonly onAddPlant: () => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <PushedScreen
      backLabel={BACK_FROM_CONTAINERS}
      foot={<OutlineButton label={ADD_A_PLANT} onPress={onAddPlant} />}
      listed
      onBack={onBack}
      title={title}
    >
      <View>
        {groups.map((group, index) => (
          <View key={group.heading} style={index === 0 ? undefined : styles.group}>
            <PickGroup label={group.heading} rows={group.rows.map((row) => rowFor(row, acts))} />
          </View>
        ))}
      </View>
    </PushedScreen>
  );
}
