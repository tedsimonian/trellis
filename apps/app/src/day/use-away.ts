import { useEffect, useState } from 'react';

import { openingRecord, type AwayRecord } from './away';
import { readAwayRecord, writeAwayRecord } from './away-store';

/**
 * The record of the gardener's last visit, brought up to date with this one.
 *
 * The edge, in the same shape `day/use-plan-moved.ts` is the edge for the
 * plan-moved line: the real store, with the rule in `away.ts`. Nothing is
 * decided here.
 *
 * **The device is read before it is written, and that ordering is the whole
 * feature.** The absence is the gap between the last visit and this one, so
 * writing today's visit down before the previous one has come back off the
 * device would erase the gap being measured. All three acts are inside one
 * effect for that reason: the read settles, the rule answers, and only then does
 * anything reach storage.
 *
 * The day is taken rather than read, because the wall clock is read at the edge
 * and nowhere else. It moves on the two events the app's one clock reads again
 * on, so a phone left open across midnight opens the day again without being
 * told twice, and the record is re-read rather than stepped on from memory.
 *
 * Nothing is written where the visit changes nothing, which `openingRecord`
 * says by handing its own argument back.
 *
 * @param today - Today, as the phone's own calendar states it.
 * @returns The record, or null until the device has answered.
 */
export function useAway(today: string): AwayRecord | null {
  const [record, setRecord] = useState<AwayRecord | null>(null);

  useEffect(() => {
    let live = true;
    void readAwayRecord().then((stored) => {
      if (!live) return;
      const opened = openingRecord(stored, today);
      if (opened !== stored) void writeAwayRecord(opened);
      setRecord(opened);
    });
    return () => {
      live = false;
    };
  }, [today]);

  return record;
}
