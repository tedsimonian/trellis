import { color, tokens } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { STATUS_INK_ROLE, type StatusMark, type StatusRole } from './card';
import { textStyle, useScheme } from '../ui/theme';
import {
  AlertIcon,
  BagIcon,
  BasketIcon,
  ClockIcon,
  DropIcon,
  EyeIcon,
  FrostIcon,
  HeatIcon,
  LeafIcon,
  QuestionIcon,
  SeedIcon,
  type IconProps,
} from '../ui/icons';

const STATUS_GLYPH_SIZE = tokens.icon.size.sm;

const STATUS_GLYPH: Readonly<Record<StatusMark, (props: IconProps) => React.JSX.Element>> = {
  alert: AlertIcon,
  frost: FrostIcon,
  heat: HeatIcon,
  clock: ClockIcon,
  leaf: LeafIcon,
  seed: SeedIcon,
  bag: BagIcon,
  drop: DropIcon,
  basket: BasketIcon,
  eye: EyeIcon,
  question: QuestionIcon,
};

const styles = StyleSheet.create({
  line: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: tokens.space.xs,
  },
  phrase: {
    ...textStyle('label'),
    flexShrink: 1,
  },
});

export function StatusLine({
  phrase,
  mark,
  role,
}: {
  readonly phrase: string;
  readonly mark: StatusMark;
  readonly role: StatusRole;
}): React.JSX.Element {
  const scheme = useScheme();
  const ink = color(STATUS_INK_ROLE[role], scheme);
  const Glyph = STATUS_GLYPH[mark];

  return (
    <View style={styles.line}>
      <Glyph color={ink} size={STATUS_GLYPH_SIZE} />
      <Text style={[styles.phrase, { color: ink }]}>{phrase}</Text>
    </View>
  );
}
