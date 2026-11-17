import type { GardenSpace } from '@trellis/domain';
import { useState } from 'react';

import type { PickedCount } from './add-planting';
import { countFormFor, type CountForm } from './count-ask';
import { countAfterStep } from './group';

const FIRST_PICK = 0;

const NO_STEP = 0;

export interface CountAsk extends CountForm {
  readonly lastAsk: boolean;
  readonly step: (step: number) => void;
  readonly type: (count: number) => void;
  readonly next: () => void;
  readonly back: () => void;
}

export interface Counting {
  readonly counts: ReadonlyMap<string, number>;
  readonly open: boolean;
  readonly toAsk: boolean;
  readonly ask: CountAsk | null;
  readonly start: () => void;
  readonly leave: () => void;
  readonly forget: () => void;
}

export interface CountingInput {
  readonly space: GardenSpace;
  readonly toCount: readonly PickedCount[];
  readonly lastIsPlanting: boolean;
  readonly onDone: (counts: ReadonlyMap<string, number>) => void;
}

interface CountStep {
  readonly space: GardenSpace;
  readonly toCount: readonly PickedCount[];
  readonly counts: ReadonlyMap<string, number>;
  readonly at: number | null;
  readonly lastIsPlanting: boolean;
  readonly say: (slug: string, count: number) => void;
  readonly go: (index: number | null) => void;
}

function pickAt(
  toCount: readonly PickedCount[],
  at: number | null,
): { readonly pick: PickedCount; readonly at: number } | null {
  const pick = at === null ? undefined : toCount[at];
  return at === null || pick === undefined ? null : { pick, at };
}

export function stepBack(at: number): number | null {
  return at > FIRST_PICK ? at - 1 : null;
}

function askFor(step: CountStep): CountAsk | null {
  const picked = pickAt(step.toCount, step.at);
  if (picked === null) return null;
  const { pick, at } = picked;
  const slug = pick.crop.slug;
  const form = countFormFor(step.space, pick, step.counts.get(slug));
  return {
    ...form,
    lastAsk: step.lastIsPlanting && at + 1 >= step.toCount.length,
    step: (by) => {
      step.say(slug, countAfterStep(form.total, by));
    },
    type: (count) => {
      step.say(slug, countAfterStep(count, NO_STEP));
    },
    next: () => {
      step.go(at + 1);
    },
    back: () => {
      step.go(stepBack(at));
    },
  };
}

export function useCounting(input: CountingInput): Counting {
  const { space, toCount, lastIsPlanting, onDone } = input;
  const [counts, setCounts] = useState<ReadonlyMap<string, number>>(new Map());
  const [at, setAt] = useState<number | null>(null);
  const ask = askFor({
    space,
    toCount,
    counts,
    at,
    lastIsPlanting,
    say: (slug, count) => {
      setCounts(new Map(counts).set(slug, count));
    },
    go: (index) => {
      if (index !== null && index >= toCount.length) onDone(counts);
      else setAt(index);
    },
  });
  return {
    counts,
    open: at !== null,
    toAsk: toCount.length > 0,
    ask,
    start: () => {
      setAt(FIRST_PICK);
    },
    leave: () => {
      setAt(null);
    },
    forget: () => {
      setCounts(new Map());
    },
  };
}
