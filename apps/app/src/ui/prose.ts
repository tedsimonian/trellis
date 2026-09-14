import { tokens } from '@trellis/design-tokens';
import type { TextStyle } from 'react-native';

export const PROSE_MEASURE: Readonly<Pick<TextStyle, 'maxWidth'>> = {
  maxWidth: tokens.layout.proseMeasureMax,
};
