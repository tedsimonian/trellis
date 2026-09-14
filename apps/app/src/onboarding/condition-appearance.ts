import { color, tokens, type ColorRole, type ColorScheme } from '@trellis/design-tokens';

import type { ConditionMark } from './conditions';

type ConditionShape = 'tick' | 'cross' | 'dashedBox';

export const CONDITION_SHAPE = {
  met: 'tick',
  unmet: 'cross',
  not_said: 'dashedBox',
} as const satisfies Readonly<Record<ConditionMark, ConditionShape>>;

export const CONDITION_INK: Readonly<Record<ConditionMark, ColorRole>> = {
  met: 'status.growth.ink',
  unmet: 'status.late.ink',
  not_said: 'text.muted',
};

export const CONDITION_SHAPE_SIZE = tokens.icon.size.sm;

export const CONDITION_SHAPE_TO_WORD_GAP = 6;

export const CONDITION_MARK_GAP = tokens.space.sm;

export interface ConditionBoxStyle {
  readonly borderColor: string;
  readonly borderRadius: number;
  readonly borderStyle: 'dashed';
  readonly borderWidth: number;
  readonly height: number;
  readonly width: number;
}

export function conditionBoxStyle(scheme: ColorScheme): ConditionBoxStyle {
  return {
    borderColor: color('action.outline', scheme),
    borderRadius: tokens.radius.xs,
    borderStyle: 'dashed',
    borderWidth: tokens.border.meaningful,
    height: CONDITION_SHAPE_SIZE,
    width: CONDITION_SHAPE_SIZE,
  };
}
