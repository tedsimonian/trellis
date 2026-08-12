import { defaultUnitPreferences, type UnitPreferences } from '@trellis/domain';

import { loadSeason } from '../day/season';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { NO_ANSWERS, type OnboardingAnswers } from './answers';
import { depthBands, lengthBands } from './bands';
import { shortlistFrom } from './facts';
import { ONBOARDING_ROUTES, type OnboardingRoute } from './steps';
import {
  START,
  useOnboarding as useRealOnboarding,
  type OnboardingHandle,
  type OnboardingState,
} from './use-onboarding.ts';

/**
 * Onboarding, opened on any one of its screens, so the harness can photograph
 * them.
 *
 * `metro.config.js` resolves this file in place of `use-onboarding.ts` when the
 * visual harness asks it to, and never otherwise. Without it only the first
 * screen has a picture: every screen after it is behind a device location fix
 * and two network lookups, and a browser has neither.
 *
 * **It delegates unless it is asked not to.** Off the flag this is the real
 * hook with the real starting state, so a build without this file walks exactly
 * what a gardener walks.
 *
 * What it does not stand in for is the flow itself. The reducer, the route
 * table and every screen are the real ones: this changes only where the flow is
 * standing when the shutter opens.
 *
 * **The import above names its own file, and every stand-in does.** It is the
 * one request in this app that carries an extension, because it is the one
 * request the resolver must not redirect back to the file making it. See
 * `namesItsOwnFile` in `metro.config.js` for why the rule is written against
 * the request rather than against the file that wrote it.
 */

/** Where the harness names the screen it wants. Device storage, as the others are. */
export const HARNESS_ONBOARDING_KEY = 'trellis.harness.onboarding.v1';

/** What sits between a route and the question index in the flag's value. */
const FLAG_SEPARATOR = ':';

/** How many parts a flag has when it names a question of step three. */
const FLAG_PARTS_WITH_QUESTION = 2;

/**
 * The place the seeded season was derived for, which is a real derived cell.
 *
 * The same Minneapolis garden every other harness fixture stands on, so a
 * photograph of step 1c shows a zone and two frost dates that were derived from
 * the ERA5-Land archive rather than typed here.
 */
const SEEDED_PLACE = { location: loadSeason().spaces[0].location, climate: loadSeason().climate };

/**
 * Which band table the seeded answers are picked from.
 *
 * The seeded garden's own country decides it, by the same rule the app reads
 * when it opens: Minneapolis is in the United States, so the app draws feet and
 * inches, and an answer stored as a metric band's id would not be in the table
 * the app looks it up in.
 *
 * **That is not a cosmetic mismatch and it is why this is derived rather than
 * written.** `bandById` falls back to the first band when it does not recognise
 * an id, which is the shallowest one, so a metric depth read against the
 * imperial table becomes a bed under four inches deep and every crop in the
 * catalogue struggles. The shortlist screen photographed its own empty state on
 * 2026-08-12, and the picture was of a defect in this file rather than in the
 * screen. Nothing here may name a unit system directly.
 */
const SEEDED_UNITS = defaultUnitPreferences(SEEDED_PLACE.location.country);

/**
 * Which band each dimension is answered with, as an index into its own table.
 *
 * Indices rather than ids, because the table is chosen above and an index is
 * what "the second band" means in either of them. A bed of the second length,
 * the first width and the third depth: about a metre and a half by two thirds
 * of one, deep enough for everything the shortlist offers.
 */
const SEEDED_BANDS = { length: 1, width: 0, depth: 2 } as const;

/**
 * Everything a gardener would have said, up to the point of choosing crops.
 *
 * Two raised beds, open on one side and under open sky, facing south, for food,
 * with half an hour a week.
 */
const ANSWERED: OnboardingAnswers = {
  ...NO_ANSWERS,
  place: SEEDED_PLACE,
  exposure: 'outdoor',
  containerKind: 'raised_bed',
  count: 2,
  lengthBandId: lengthBands(SEEDED_UNITS.length)[SEEDED_BANDS.length]?.id ?? '',
  widthBandId: lengthBands(SEEDED_UNITS.length)[SEEDED_BANDS.width]?.id ?? '',
  depthBandId: depthBands(SEEDED_UNITS.length)[SEEDED_BANDS.depth]?.id ?? '',
  beside: 'one_side',
  above: 'open_sky',
  aspect: 'south',
  purpose: 'food',
  timeBudget: 'thirty_minutes',
};

/**
 * How many of the shortlist are already ticked when the shutter opens.
 *
 * Three, because both cards draw the flow that way: `scenario-onboarding.html`
 * shows step 7 with three of its four ticked and one not, and
 * `scenario-plant-list.html` heads its first group "Already ticked &middot; 3".
 * A picture with none ticked shows neither the chosen row nor that whole group,
 * so two surfaces would be photographs of a state no card draws.
 */
const SEEDED_PICKS = 3;

/**
 * Which crops those are, read off the shortlist rather than written here.
 *
 * The list is derived from the curated catalogue, so naming slugs would go
 * stale the moment a record lands that outranks one of them and the harness
 * would tick crops that are not on the list.
 *
 * @param answers - Everything answered before the shortlist.
 * @returns The slugs of the first few crops it offers.
 */
function pickedFrom(answers: OnboardingAnswers): readonly string[] {
  const shortlist = shortlistFrom(answers, SEEDED_UNITS, Object.values(CROP_CATALOGUE));
  return (shortlist?.offered ?? []).slice(0, SEEDED_PICKS).map((row) => row.crop.slug);
}

/** Everything a gardener would have said by the last screen. */
const SEEDED_ANSWERS: OnboardingAnswers = { ...ANSWERED, picks: pickedFrom(ANSWERED) };

/** Whether this is a route the flow has, so a mistyped flag draws nothing odd. */
function isRoute(name: string | undefined): name is OnboardingRoute {
  return name !== undefined && (ONBOARDING_ROUTES as readonly string[]).includes(name);
}

/**
 * What the harness wrote, or null where it wrote nothing.
 *
 * `localStorage` and not `AsyncStorage`, because this is answered while the
 * first state is being built and an asynchronous read would draw the first
 * screen for a frame first.
 */
function flagRead(): string | null {
  try {
    return globalThis.localStorage.getItem(HARNESS_ONBOARDING_KEY);
  } catch {
    return null;
  }
}

/** Which question of step three a flag names, which is the first unless it says. */
function questionIn(parts: readonly string[]): number {
  const asked = parts.length === FLAG_PARTS_WITH_QUESTION ? Number(parts[1]) : 0;
  return Number.isNaN(asked) ? 0 : asked;
}

/**
 * The screen the harness asked for, or null where it asked for none.
 *
 * @returns The state to open on, or null.
 */
function askedFor(): OnboardingState | null {
  const flag = flagRead();
  if (flag === null) return null;
  const parts = flag.split(FLAG_SEPARATOR);
  const [name] = parts;
  if (!isRoute(name)) return null;
  // The plant list is drawn over the shortlist rather than being a screen of
  // its own, which is what `onboarding-screen.tsx` reads `plantsOpen` for. So
  // asking for it stands the flow on the shortlist with the list open, which is
  // exactly where a gardener who pressed the escape route would be.
  const open = name === 'Plants';
  return {
    ...START,
    cursor: { route: open ? 'Shortlist' : name, question: questionIn(parts) },
    answers: SEEDED_ANSWERS,
    plantsOpen: open,
  };
}

/**
 * The flow, opened where the harness asked for.
 *
 * @param units - The gardener's own units.
 * @returns The real handle.
 */
export function useOnboarding(units: UnitPreferences): OnboardingHandle {
  return useRealOnboarding(units, askedFor() ?? START);
}

export type { OnboardingHandle };
