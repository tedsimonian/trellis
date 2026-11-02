import { color, tokens } from '@trellis/design-tokens';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useScheme } from '../../ui/theme';
import type { StageShape } from './stage-shape';

const VIEW_BOX = '0 0 24 24';
const STROKE = 1.5;

type Fill = 'tint' | 'leaf' | 'line';

interface Mark {
  readonly fill: Fill;
  readonly d: string;
}

const GROUND: Mark = { fill: 'line', d: 'M3 21h18' };
const STEM_LOW: Mark = { fill: 'line', d: 'M12 21v-7' };
const STEM_TALL: Mark = { fill: 'line', d: 'M12 21V8' };

const MARKS: Readonly<Record<StageShape, readonly Mark[]>> = {
  seed: [
    GROUND,
    { fill: 'tint', d: 'M12 18.5c-2.5 0-3.5-1.5-3.5-2.5s1.5-2 3.5-2 3.5 1 3.5 2-1 2.5-3.5 2.5z' },
  ],
  sprout: [
    GROUND,
    STEM_LOW,
    { fill: 'leaf', d: 'M12 14c-3.5 0-5-2-5-4.5 3 0 5 1.5 5 4.5z' },
    { fill: 'leaf', d: 'M12 14c3.5 0 5-2 5-4.5-3 0-5 1.5-5 4.5z' },
  ],
  leafy: [
    GROUND,
    STEM_TALL,
    { fill: 'leaf', d: 'M12 8C8 8 6 5.5 6.5 2.5c3.5 0 5.5 2 5.5 5.5z' },
    { fill: 'leaf', d: 'M12 8c4 0 6-2.5 5.5-5.5-3.5 0-5.5 2-5.5 5.5z' },
    { fill: 'leaf', d: 'M12 16c-4 0-6-2-5.5-5 3.5 0 5.5 1.5 5.5 5z' },
    { fill: 'leaf', d: 'M12 16c4 0 6-2 5.5-5-3.5 0-5.5 1.5-5.5 5z' },
  ],
  fruit: [
    GROUND,
    STEM_TALL,
    { fill: 'leaf', d: 'M12 9C8 9 6 6.5 6.5 3.5c3.5 0 5.5 2 5.5 5.5z' },
    { fill: 'leaf', d: 'M12 9c4 0 6-2.5 5.5-5.5-3.5 0-5.5 2-5.5 5.5z' },
    { fill: 'tint', d: 'M7.5 16.5a3 3 0 1 0 6 0 3 3 0 1 0-6 0z' },
    { fill: 'tint', d: 'M13 14.5a3 3 0 1 0 6 0 3 3 0 1 0-6 0z' },
  ],
  picked: [
    GROUND,
    STEM_LOW,
    { fill: 'leaf', d: 'M12 18c-3 0-4.5-1.5-4.5-3.5 2.5 0 4.5 1 4.5 3.5z' },
    { fill: 'tint', d: 'M16 20.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0z' },
  ],
};

export function StageDrawing({
  shape,
  tint,
  size,
  faded = false,
}: {
  readonly shape: StageShape;
  readonly tint: string;
  readonly size: number;
  readonly faded?: boolean;
}): React.JSX.Element {
  const scheme = useScheme();
  const ink = color(faded ? 'text.muted' : 'text.secondary', scheme);
  const fills: Readonly<Record<Fill, string>> = {
    tint: faded ? 'none' : tint,
    leaf: faded ? 'none' : tokens.color.earth.leaf2,
    line: 'none',
  };
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg height={size} viewBox={VIEW_BOX} width={size}>
        {MARKS[shape].map((mark) => (
          <Path
            d={mark.d}
            fill={fills[mark.fill]}
            key={mark.d}
            stroke={ink}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={STROKE}
          />
        ))}
      </Svg>
    </View>
  );
}
