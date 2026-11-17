import { tokens } from '@trellis/design-tokens';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

const VIEW_BOX_UNITS = 24;

const SUN_CENTRE = 12;

const CLOCK_RADIUS = 8.6;

// `react-native-svg` deprecates `x` and `y` on a shape in favour of a transform.
const BED_X = 2.4;
const BED_Y = 6.6;
const BED_WIDTH = 19.2;
const BED_HEIGHT = 11.4;
const BED_CORNER = 2.2;

const WINDOW_INSET = 3.4;
const WINDOW_WIDTH = 17.2;
const WINDOW_HEIGHT = 14.2;
const WINDOW_CORNER = 1.6;

const VIEW_BOX = `0 0 ${String(VIEW_BOX_UNITS)} ${String(VIEW_BOX_UNITS)}`;

// React Native SVG resolves `currentColor` only when a colour is passed explicitly on the element,
// so every icon here takes one.
export interface IconProps {
  readonly size: number;
  readonly color: string;
}

export function TasksIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M4 12.5l5.2 5.2L20 6.4"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

export function GardenIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Rect
        fill="none"
        height={6}
        rx={2}
        stroke={color}
        strokeWidth={tokens.icon.stroke}
        transform={[{ translateX: 3 }, { translateY: 5.2 }]}
        width={18}
      />
      <Rect
        fill="none"
        height={6}
        rx={2}
        stroke={color}
        strokeWidth={tokens.icon.stroke}
        transform={[{ translateX: 3 }, { translateY: 12.8 }]}
        width={18}
      />
      <Path d="M9 5.2v6M15 12.8v6" stroke={color} strokeWidth={tokens.icon.stroke} />
    </Svg>
  );
}

export function DiaryIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M4.4 5.6A2.4 2.4 0 016.8 3.2H19.6v14.4H6.8a2.4 2.4 0 00-2.4 2.4z"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
      <Path
        d="M4.4 20a2.4 2.4 0 012.4-2.4H19.6v3.2H6.8"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

export function YouIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Circle
        cx={12}
        cy={8.2}
        fill="none"
        r={3.7}
        stroke={color}
        strokeWidth={tokens.icon.stroke}
      />
      <Path
        d="M4.9 20.2c.7-4 3.7-6.2 7.1-6.2s6.4 2.2 7.1 6.2"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

const RINGED_CHECK_SIZE = tokens.icon.size['2xl'];

const RINGED_CHECK_CENTRE = RINGED_CHECK_SIZE / 2;

// A stroke straddles its own path, so the circle is struck half a stroke in from the edge.
const RINGED_CHECK_RADIUS = (RINGED_CHECK_SIZE - tokens.border.meaningful) / 2;

const RINGED_CHECK_GLYPH = RINGED_CHECK_SIZE / 2;

const RINGED_CHECK_GLYPH_INSET = (RINGED_CHECK_SIZE - RINGED_CHECK_GLYPH) / 2;

const RINGED_CHECK_GLYPH_TRANSFORM = [
  `translate(${String(RINGED_CHECK_GLYPH_INSET)} ${String(RINGED_CHECK_GLYPH_INSET)})`,
  `scale(${String(RINGED_CHECK_GLYPH / VIEW_BOX_UNITS)})`,
].join(' ');

const RINGED_CHECK_VIEW_BOX = `0 0 ${String(RINGED_CHECK_SIZE)} ${String(RINGED_CHECK_SIZE)}`;

export function CheckIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M4 12.5l5.2 5.2L20 6.4"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={tokens.icon.strokeHeavy}
      />
    </Svg>
  );
}

export function CrossIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M5.5 5.5l13 13M18.5 5.5l-13 13"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={tokens.icon.strokeHeavy}
      />
    </Svg>
  );
}

/**
 * Draws a glyph inside a ring. The ring is struck half a stroke in from the edge, because a stroke straddles its own path.
 */
function RingedGlyph({
  color,
  path,
}: {
  readonly color: string;
  readonly path: string;
}): React.JSX.Element {
  return (
    <Svg height={RINGED_CHECK_SIZE} viewBox={RINGED_CHECK_VIEW_BOX} width={RINGED_CHECK_SIZE}>
      <Circle
        cx={RINGED_CHECK_CENTRE}
        cy={RINGED_CHECK_CENTRE}
        fill="none"
        r={RINGED_CHECK_RADIUS}
        stroke={color}
        strokeWidth={tokens.border.meaningful}
      />
      <G transform={RINGED_CHECK_GLYPH_TRANSFORM}>
        <Path
          d={path}
          fill="none"
          stroke={color}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={tokens.icon.strokeHeavy}
        />
      </G>
    </Svg>
  );
}

export function RingedCheck({ color }: { readonly color: string }): React.JSX.Element {
  return <RingedGlyph color={color} path="M4 12.5l5.2 5.2L20 6.4" />;
}

export function RingedPause({ color }: { readonly color: string }): React.JSX.Element {
  return <RingedGlyph color={color} path="M8.5 5.5v13M15.5 5.5v13" />;
}

export function LeafIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M4.4 19.6C2.8 13.9 6 5.3 19.6 4.4 20 15 13.6 21.2 4.4 19.6z"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
      <Path
        d="M4.4 19.6C8 15.5 12 12.4 16.6 10.4"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

export function SeedIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M12 3.6c4 3.2 5.6 7.2 5.6 10.4a5.6 5.6 0 01-11.2 0C6.4 10.8 8 6.8 12 3.6z"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
      <Path
        d="M12 10.4v8"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

export function BagIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M5.6 8h12.8l1 12H4.6z"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
      <Path
        d="M9 8V6.6a3 3 0 016 0V8"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

export function DropIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M12 3.4c3.6 4.4 6 7.4 6 10.6a6 6 0 01-12 0c0-3.2 2.4-6.2 6-10.6z"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

export function BasketIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M3.4 10h17.2M8 10a4 4 0 018 0"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.stroke}
      />
      <Path
        d="M5 10l1.6 9.4h10.8L19 10"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

export function EyeIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M2.8 12C5.2 7.6 8.4 5.6 12 5.6s6.8 2 9.2 6.4c-2.4 4.4-5.6 6.4-9.2 6.4S5.2 16.4 2.8 12z"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
      <Circle cx={12} cy={12} fill="none" r={2.8} stroke={color} strokeWidth={tokens.icon.stroke} />
    </Svg>
  );
}

export function PotIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M4.6 8h14.8l-1.5 11.6a2.2 2.2 0 01-2.2 1.9H8.3a2.2 2.2 0 01-2.2-1.9z"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
      <Rect
        fill="none"
        height={3.4}
        rx={1.4}
        stroke={color}
        strokeWidth={tokens.icon.stroke}
        transform={[{ translateX: 3 }, { translateY: 4.8 }]}
        width={18}
      />
    </Svg>
  );
}

export function FrostIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M12 2.6v18.8M4 7.3l16 9.4M20 7.3L4 16.7"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.strokeHeavy}
      />
      <Path
        d="M9.4 4.3L12 6.7l2.6-2.4M9.4 19.7L12 17.3l2.6 2.4M4.4 11.1L5 8l3.1.5M19.6 12.9L19 16l-3.1-.5M4.4 12.9L5 16l3.1-.5M19.6 11.1L19 8l-3.1.5"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

export function HeatIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M9 21.8C4.8 19.9 3 16 4.9 11.6 6.9 7 7.6 4 6.6 1.4c4.9 2.3 8.1 5.9 8.7 9.9 1.2-1.2 1.9-3 2-5.3 3.1 3.2 4.3 7 3 10.8-1.3 3.5-4.1 5.3-7.9 5.6z"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.strokeHeavy}
      />
    </Svg>
  );
}

export function AlertIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M12 4.2l8.8 15.6H3.2z"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
      <Path
        d="M12 9.8v4.4M12 17v.2"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.strokeHeavy}
      />
    </Svg>
  );
}

export function PlusIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M12 4.6v14.8M4.6 12h14.8"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.strokeHeavy}
      />
    </Svg>
  );
}

export function MinusIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M4.6 12h14.8"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.strokeHeavy}
      />
    </Svg>
  );
}

const MORE_DOT_RADIUS = 1.8;

const MORE_DOT_CENTRES = [5.6, 12, 18.4] as const;

export function MoreIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      {MORE_DOT_CENTRES.map((centre) => (
        <Circle cx={SUN_CENTRE} cy={centre} fill={color} key={centre} r={MORE_DOT_RADIUS} />
      ))}
    </Svg>
  );
}

export function CloudIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M7 18a4.6 4.6 0 010-9.2 6 6 0 0111.5 1.6A3.9 3.9 0 0117.6 18z"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

export function ClockIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Circle
        cx={SUN_CENTRE}
        cy={SUN_CENTRE}
        fill="none"
        r={CLOCK_RADIUS}
        stroke={color}
        strokeWidth={tokens.icon.stroke}
      />
      <Path
        d="M12 7.2V12l3.2 2.1"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

export function BedIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Rect
        fill="none"
        height={BED_HEIGHT}
        rx={BED_CORNER}
        stroke={color}
        strokeWidth={tokens.icon.stroke}
        transform={[{ translateX: BED_X }, { translateY: BED_Y }]}
        width={BED_WIDTH}
      />
      <Path
        d="M2.4 10.4h19.2M8.6 6.6V18M15.4 6.6V18"
        stroke={color}
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

export function WindowIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Rect
        fill="none"
        height={WINDOW_HEIGHT}
        rx={WINDOW_CORNER}
        stroke={color}
        strokeWidth={tokens.icon.stroke}
        transform={[{ translateX: WINDOW_INSET }, { translateY: WINDOW_INSET }]}
        width={WINDOW_WIDTH}
      />
      <Path
        d="M12 3.4v14.2M3.4 10.5h17.2M2 20.6h20"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

export function BackIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M14.6 5.4L8 12l6.6 6.6"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={tokens.icon.strokeHeavy}
      />
    </Svg>
  );
}

const GEAR_CENTRE = 12;

const GEAR_HUB_RADIUS = 3.2;

export function GearIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M9.71 4.96L10.44 2.12 13.56 2.12 14.29 4.96 15.36 5.41 17.88 3.91 20.09 6.12 18.59 8.64 19.04 9.71 21.88 10.44 21.88 13.56 19.04 14.29 18.59 15.36 20.09 17.88 17.88 20.09 15.36 18.59 14.29 19.04 13.56 21.88 10.44 21.88 9.71 19.04 8.64 18.59 6.12 20.09 3.91 17.88 5.41 15.36 4.96 14.29 2.12 13.56 2.12 10.44 4.96 9.71 5.41 8.64 3.91 6.12 6.12 3.91 8.64 5.41z"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
      <Circle
        cx={GEAR_CENTRE}
        cy={GEAR_CENTRE}
        fill="none"
        r={GEAR_HUB_RADIUS}
        stroke={color}
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

export function EditIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M4.6 19.4L5.7 15.5 15.6 5.6l2.8 2.8L8.5 18.3z"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
      <Path d="M12.8 8.4l2.8 2.8" fill="none" stroke={color} strokeWidth={tokens.icon.stroke} />
    </Svg>
  );
}

export function QuestionIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Circle cx={12} cy={12} fill="none" r={9} stroke={color} strokeWidth={tokens.icon.stroke} />
      <Path
        d="M9.4 9.4a2.7 2.7 0 015.2.9c0 1.8-2.6 2.2-2.6 4"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.stroke}
      />
      <Path
        d="M12 17.2v.2"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.strokeHeavy}
      />
    </Svg>
  );
}

export function SeasonIcon({ size, color: stroke }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Circle cx={12} cy={12} fill="none" r={9} stroke={stroke} strokeWidth={tokens.icon.stroke} />
      <Circle
        cx={12}
        cy={12}
        fill="none"
        r={4.4}
        stroke={stroke}
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

export function ChevronIcon({ size, color: stroke }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M9 5l7 7-7 7"
        fill="none"
        stroke={stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

const SEARCH_LENS_CENTRE = 10.5;

const SEARCH_LENS_RADIUS = 6;

export function SearchIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Circle
        cx={SEARCH_LENS_CENTRE}
        cy={SEARCH_LENS_CENTRE}
        fill="none"
        r={SEARCH_LENS_RADIUS}
        stroke={color}
        strokeWidth={tokens.icon.stroke}
      />
      <Path
        d="M15 15l5.4 5.4"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={tokens.icon.strokeHeavy}
      />
    </Svg>
  );
}

const PIN_HOLE_RADIUS = 2.2;

export function PinIcon({ size, color }: IconProps): React.JSX.Element {
  return (
    <Svg height={size} viewBox={VIEW_BOX} width={size}>
      <Path
        d="M12 21s6.2-5.6 6.2-10.6a6.2 6.2 0 00-12.4 0C5.8 15.4 12 21 12 21z"
        fill="none"
        stroke={color}
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
      <Circle
        cx={SUN_CENTRE}
        cy={10.4}
        fill="none"
        r={PIN_HOLE_RADIUS}
        stroke={color}
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}
