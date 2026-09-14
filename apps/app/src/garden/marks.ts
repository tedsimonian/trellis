import type { ReadinessMark } from '@trellis/domain';

export function nextMark(mark: ReadinessMark): ReadinessMark {
  return mark === 'have_it' ? 'need_it' : 'have_it';
}
