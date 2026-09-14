import { color, tokens, type ColorRole, type ColorScheme } from '@trellis/design-tokens';
import type { ReadinessMark } from '@trellis/domain';

export type MarkShape = 'tick' | 'box' | 'dashedBox';

export type MarkBoxShape = Exclude<MarkShape, 'tick'>;

export const MARK_SHAPE = {
  have_it: 'tick',
  need_it: 'box',
  not_said: 'dashedBox',
} as const satisfies Readonly<Record<ReadinessMark, MarkShape>>;

export const MARK_LABEL_ROLE: Readonly<Record<ReadinessMark, ColorRole>> = {
  have_it: 'status.growth.ink',
  need_it: 'text.secondary',
  not_said: 'text.muted',
};

export const MARK_SHAPE_SIZE = tokens.icon.size.sm;

export interface MarkBoxStyle {
  readonly borderColor: string;
  readonly borderRadius: number;
  readonly borderStyle: 'dashed' | 'solid';
  readonly borderWidth: number;
  readonly height: number;
  readonly width: number;
}

export function markBoxStyle(shape: MarkBoxShape, scheme: ColorScheme): MarkBoxStyle {
  return {
    borderColor: color('action.outline', scheme),
    borderRadius: tokens.radius.xs,
    borderStyle: shape === 'dashedBox' ? 'dashed' : 'solid',
    borderWidth: tokens.border.meaningful,
    height: MARK_SHAPE_SIZE,
    width: MARK_SHAPE_SIZE,
  };
}
