/**
 * Which control a step names, out of what a page is offering.
 *
 * The rule, kept apart from the browser that reads the page, because it is the
 * one part of a step that can be wrong in a way a picture would not show. A step
 * that matches two controls presses whichever the snapshot happened to list
 * first, and a run that does that files a picture of the wrong screen under the
 * right name.
 *
 * `chrome.ts` is the edge that runs the browser. This file holds the reading.
 */

/** One control in the page's accessibility tree. */
export interface Control {
  /**
   * The reference the browser presses it by.
   *
   * It belongs to the snapshot it came out of and is retired by the next commit
   * the page makes, which is why a press can be refused as stale.
   */
  readonly uid: string;
  /** Its accessible name, as the tree reads it out. */
  readonly name: string;
}

/** Pulls `uid=<uid> button "<name>"` out of an accessibility snapshot. */
const BUTTON_PATTERN = /uid=(\S+) button "([^"]*)"/gu;

/**
 * Every button an accessibility snapshot lists.
 *
 * @param snapshot - What the browser printed.
 * @returns The buttons, in the order the snapshot listed them.
 */
export function parseControls(snapshot: string): readonly Control[] {
  return [...snapshot.matchAll(BUTTON_PATTERN)].map(([, uid, name]) => ({
    uid: uid ?? '',
    name: name ?? '',
  }));
}

/**
 * What a page offered when a step named a control.
 *
 * Three answers rather than two, because a step that matches nothing and a step
 * that matches several are different failures with different cures, and telling
 * them apart in the message is the difference between naming the cause and
 * sending the next person after the wrong one.
 */
export type ControlMatch =
  | { readonly kind: 'one'; readonly control: Control }
  | { readonly kind: 'none' }
  | { readonly kind: 'several'; readonly controls: readonly Control[] };

/**
 * The three readings of a name, narrowest first.
 *
 * A name matches exactly where a control carries only its own word. It matches
 * by its beginning where the control is a row: a row in this app is one control
 * with several lines of text on it, so its accessible name is the whole row read
 * out, and a step names the part a person would call it. And it matches anywhere
 * in the name for the one control whose first line is not what a person calls
 * it, which is the job card on the day: the status kicker is read out before the
 * headline, so the job's own words are in the middle of the name rather than at
 * the front of it.
 */
const READINGS: readonly ((name: string, wanted: string) => boolean)[] = [
  (name, wanted) => name === wanted,
  (name, wanted) => name.startsWith(wanted),
  (name, wanted) => name.includes(wanted),
];

/**
 * The one control a step names.
 *
 * A narrower reading that found exactly one is taken before a wider one is
 * tried, so a step that names a whole control keeps naming that control even
 * when another one quotes it.
 *
 * Compared without case, because a name comes out of the accessibility tree as
 * the text is drawn and this design system sets several labels in capitals.
 * Matching `Garden` against `GARDEN` is the same control, not a different one.
 *
 * @param offered - Every button the page is offering.
 * @param wanted - What the step named, in any case.
 * @returns The one match, or which of the two ways it failed.
 */
export function pickControl(offered: readonly Control[], wanted: string): ControlMatch {
  const sought = wanted.toLowerCase();
  let ambiguous: readonly Control[] = [];

  for (const reading of READINGS) {
    const matched = offered.filter((control) => reading(control.name.toLowerCase(), sought));
    const [first] = matched;
    if (matched.length === 1 && first !== undefined) return { kind: 'one', control: first };
    // The narrowest reading that matched anything is the most specific set the
    // step could have meant, so that is the one a failure reports.
    if (matched.length > 1 && ambiguous.length === 0) ambiguous = matched;
  }

  return ambiguous.length === 0 ? { kind: 'none' } : { kind: 'several', controls: ambiguous };
}

/**
 * Why a step never pressed anything, in words a person can act on.
 *
 * @param wanted - What the step named.
 * @param match - The last reading the page gave.
 * @param offered - Every button the page was offering when the wait gave up.
 * @returns The sentence to fail with.
 */
export function describeMiss(
  wanted: string,
  match: ControlMatch,
  offered: readonly Control[],
): string {
  if (match.kind === 'several') {
    const names = match.controls.map((control) => `"${control.name}"`).join(', ');
    return `The page kept offering ${String(match.controls.length)} buttons named ${wanted}: ${names}. A step has to name exactly one, so name more of the control or press it from a screen that draws only one.`;
  }
  const names = offered.map((control) => control.name).join(', ');
  return `The page never offered a button named ${wanted}. It offers: ${names}`;
}
