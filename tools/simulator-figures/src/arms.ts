import type { WeeklyTimeBudget } from '@trellis/domain';
import type { BehaviourName } from '@trellis/simulate-season';

import {
  DAYS,
  heldIn,
  outcomeIn,
  outcomeOf,
  releasedIn,
  RELEASED,
  type FigureKey,
} from './ledger.js';

/**
 * The season-simulator runs this repository quotes a figure from.
 *
 * **The set is derived from the prose rather than chosen.** An arm is here
 * because some sentence in `docs/agents-md-long-form-2026-09-12.md`, in
 * `packages/domain/src/constants.ts` or in `tools/simulate-season/README.md`
 * states a figure about that run, or states that its whole report did not
 * move. Adding an arm nothing quotes would make the gate fail branches for
 * readings nobody relies on; leaving out an arm something quotes is the drift
 * this file exists to catch.
 *
 * `tools/simulate-season/README.md` names the set outright, as "every run
 * AGENTS.md's own figures rest on", and the count it states is the count of
 * `QUOTED_ARMS` below. Those figures moved out of `AGENTS.md` itself on
 * 12 September 2026 and are the same sentences where they are now.
 *
 * **Every arm is seeded and every input is committed**, so two runs of one arm
 * agree: the space fixture, the crop records, the climate cell and the weather
 * recording are all in this repository, and the scripted gardener's every
 * decision comes off `seed`. A figure that moved therefore moved because the
 * engine did.
 */

/**
 * The contributor notes as they stood on 12 September 2026, kept whole.
 *
 * `AGENTS.md` is attached in full to every agent session that opens a file
 * here, so the measurement narration these figures are quoted in moved out of
 * it that day rather than being carried on every session. See "Maintaining this
 * file" there.
 */
const LONG_FORM = 'docs/agents-md-long-form-2026-09-12.md';

/** Where a figure is quoted, so a failing number leads to the sentence. */
export interface Citation {
  /** The file, relative to the repository root. */
  readonly file: string;
  /**
   * A substring that locates the sentence in that file.
   *
   * Checked by `arms.test.ts` to appear exactly once, so a citation cannot rot
   * quietly when the prose around it is rewritten. It is not checked by the
   * generator, deliberately: a prose correction and a moved figure usually land
   * together, and a generator that threw on the anchor would refuse to print
   * the drift report that says which figure moved.
   */
  readonly anchor: string;
}

/** One quoted figure, and every sentence that states it. */
export interface QuotedFigure {
  /** The ledger key, from `./ledger.js`. */
  readonly figure: FigureKey;
  /** What the sentences claim about it, in a few words. */
  readonly claim: string;
  readonly quotedBy: readonly Citation[];
}

/** One run, its flags, and what the repository says about it. */
export interface Arm {
  /** A stable name for the run, used as the golden file's key. */
  readonly id: string;
  /** One path per garden space, resolved against `data/`. */
  readonly spaces: readonly string[];
  /** The committed season recording, under `data/fixtures/weather/seasons`. */
  readonly recording: string;
  readonly behaviour: BehaviourName;
  /** The band, or null for a run that names no `--time-budget`. */
  readonly timeBudget: WeeklyTimeBudget | null;
  readonly seed: string;
  /** Why this run is quoted at all, in one sentence. */
  readonly why: string;
  /** Where the run itself is described, as against one of its figures. */
  readonly describedBy: readonly Citation[];
  /** Every figure of this run some sentence states. */
  readonly figures: readonly QuotedFigure[];
}

/** The seed every quoted run uses, which is the command line's own default. */
const SEED = 'trellis';

/** The committed 2027 Minneapolis season, which every quoted figure rests on. */
const MINNEAPOLIS = '44.98_-93.26_2027-03-01.json';

const RAISED_BED = 'fixtures/minneapolis-raised-bed.yaml';
const GREENHOUSE = 'fixtures/minneapolis-greenhouse.yaml';
const NINE_CROP_BED = 'fixtures/minneapolis-nine-crop-bed.yaml';
const NINE_CROP_GREENHOUSE = 'fixtures/minneapolis-nine-crop-greenhouse.yaml';
const DIRECT_SOWN = 'fixtures/minneapolis-direct-sown.yaml';
const CHERRY_TOMATO_ALONE = 'fixtures/minneapolis-cherry-tomato-alone.yaml';
const AUBERGINE_ALONE = 'fixtures/minneapolis-aubergine-alone.yaml';
const MELON_BED = 'fixtures/minneapolis-melon-bed.yaml';

/**
 * A citation in the long-form contributor notes.
 *
 * These sentences were in `AGENTS.md` until 12 September 2026, when that file
 * was cut down to the durable half and its measurement narration moved to
 * `docs/agents-md-long-form-2026-09-12.md` whole. The prose did not change, so
 * every anchor still names the sentence it always did; only the file did.
 */
function agents(anchor: string): Citation {
  return { file: LONG_FORM, anchor };
}

/** A citation in the withholding note, which is the other prose that quotes runs. */
function withholding(anchor: string): Citation {
  return { file: 'packages/domain/src/constants.ts', anchor };
}

/** A citation in the simulator's own README. */
function readme(anchor: string): Citation {
  return { file: 'tools/simulate-season/README.md', anchor };
}

/**
 * The sentence that says these eight runs did not move when the heat readers
 * and then every window rule moved onto the garden's own calendar day.
 *
 * A claim about the whole report rather than about any one figure in it, which
 * is why it is a `describedBy` on each of the eight arms and not a
 * `QuotedFigure`. It is the strongest claim in the repository about this
 * instrument, and the only thing that can keep it true is a committed reading.
 */
const BYTE_IDENTICAL: readonly Citation[] = [
  agents('uncapped and at `thirty_minutes`: every report is byte-identical either side'),
  agents('all eight reports are byte-identical either side of the change'),
];

export const QUOTED_ARMS: readonly Arm[] = [
  {
    id: 'raised-bed-realistic-hour-plus',
    spaces: [RAISED_BED],
    recording: MINNEAPOLIS,
    behaviour: 'realistic',
    timeBudget: 'hour_plus',
    seed: SEED,
    why: 'The bare command, and the first of the three arms the shared-week claim rests on.',
    describedBy: [
      readme('over fifteen runs across'),
      readme('supersessions over the 2027 Minneapolis season on `minneapolis-raised-bed`'),
    ],
    figures: [
      {
        figure: RELEASED,
        claim: 'the raised bed alone releases this many jobs over the season',
        quotedBy: [
          agents('the raised bed alone releases'),
          agents('**The cost of adding the heat family is measured and is a real one.**'),
        ],
      },
      {
        figure: releasedIn('heat.protect'),
        claim: 'how much of that block the heat family is, after supersession arrived',
        quotedBy: [agents('**The cost of adding the heat family is measured and is a real one.**')],
      },
      {
        figure: outcomeOf('superseded'),
        claim: 'how many cards a fresher one replaced',
        quotedBy: [
          agents('**The cost of adding the heat family is measured and is a real one.**'),
          readme('supersessions over the 2027 Minneapolis season on `minneapolis-raised-bed`'),
        ],
      },
      {
        figure: outcomeIn('superseded', 'frost.protect'),
        claim:
          'the frost half of that block, a cited nought so that the day it stops being one this fails; the sweep behind the claim is wider than the quoted arms',
        quotedBy: [agents('nought frost supersessions')],
      },
      {
        figure: outcomeOf('withdrawn'),
        claim: 'a committed recording can barely reach a withdrawal',
        quotedBy: [readme('and nought in the other fourteen')],
      },
    ],
  },
  {
    id: 'greenhouse-realistic-hour-plus',
    spaces: [GREENHOUSE],
    recording: MINNEAPOLIS,
    behaviour: 'realistic',
    timeBudget: 'hour_plus',
    seed: SEED,
    why: 'The second arm of the shared-week claim: the same garden under glass.',
    describedBy: [readme('over fifteen runs across')],
    figures: [
      {
        figure: RELEASED,
        claim: 'the greenhouse alone releases this many jobs over the season',
        quotedBy: [agents('and the greenhouse alone')],
      },
      {
        figure: outcomeOf('withdrawn'),
        claim: 'a committed recording can barely reach a withdrawal',
        quotedBy: [readme('and nought in the other fourteen')],
      },
    ],
  },
  {
    id: 'shared-week-realistic-hour-plus',
    spaces: [RAISED_BED, GREENHOUSE],
    recording: MINNEAPOLIS,
    behaviour: 'realistic',
    timeBudget: 'hour_plus',
    seed: SEED,
    why: 'The two beds walked together, which is the only published demonstration that the weekly cap is shared across spaces rather than spent per space.',
    describedBy: [
      readme('over fifteen runs across'),
      readme('and 19 on that bed and the greenhouse walked together'),
    ],
    figures: [
      {
        figure: RELEASED,
        claim: 'the two beds together release this many, rather than the sum of the two arms above',
        quotedBy: [
          agents('and the two together release'),
          agents('**The cost of adding the heat family is measured and is a real one.**'),
          agents('the two shared-week beds under `hour_plus` still read'),
        ],
      },
      {
        figure: releasedIn('heat.protect'),
        claim: 'how much of that block the heat family is, after supersession arrived',
        quotedBy: [agents('**The cost of adding the heat family is measured and is a real one.**')],
      },
      {
        figure: outcomeOf('superseded'),
        claim: 'how many cards a fresher one replaced',
        quotedBy: [
          agents('**The cost of adding the heat family is measured and is a real one.**'),
          readme('and 19 on that bed and the greenhouse walked together'),
        ],
      },
      {
        figure: outcomeIn('superseded', 'frost.protect'),
        claim:
          'the frost half of that block, a cited nought so that the day it stops being one this fails; the sweep behind the claim is wider than the quoted arms',
        quotedBy: [agents('nought frost supersessions')],
      },
      {
        figure: outcomeOf('withdrawn'),
        claim: 'the one withdrawal in the whole quoted set',
        quotedBy: [
          readme('one withdrawal, in `minneapolis-raised-bed` and `minneapolis-greenhouse`'),
        ],
      },
    ],
  },
  {
    id: 'cherry-tomato-alone-diligent-hour-plus',
    spaces: [CHERRY_TOMATO_ALONE],
    recording: MINNEAPOLIS,
    behaviour: 'diligent',
    timeBudget: 'hour_plus',
    seed: SEED,
    why: 'One plant in one bed with the volume cap out of the way, which is how a one-time job is counted.',
    describedBy: [readme('over fifteen runs across')],
    figures: [
      {
        figure: releasedIn('support'),
        claim:
          'staking is asked for once over a whole season, where it used to be asked twenty-six times',
        quotedBy: [agents('staking was asked for twenty-six and forty-nine times over one season')],
      },
    ],
  },
  {
    id: 'aubergine-alone-diligent-hour-plus',
    spaces: [AUBERGINE_ALONE],
    recording: MINNEAPOLIS,
    behaviour: 'diligent',
    timeBudget: 'hour_plus',
    seed: SEED,
    why: 'The second of the one-plant beds, and the larger of the two counts before `REPEAT_BY_FAMILY`.',
    describedBy: [readme('over fifteen runs across')],
    figures: [
      {
        figure: releasedIn('support'),
        claim:
          'staking is asked for once over a whole season, where it used to be asked forty-nine times',
        quotedBy: [agents('staking was asked for twenty-six and forty-nine times over one season')],
      },
    ],
  },
  {
    id: 'melon-bed-diligent-hour-plus',
    spaces: [MELON_BED],
    recording: MINNEAPOLIS,
    behaviour: 'diligent',
    timeBudget: 'hour_plus',
    seed: SEED,
    why: 'The garden a crop with a three-day sowing window is measured in, where the soil gate holds the sowing on every day of the run.',
    describedBy: [readme('over fifteen runs across')],
    figures: [
      {
        figure: releasedIn('acquire'),
        claim: 'the two acquisition cards the bed gets over the season',
        quotedBy: [
          agents('which is the garden a crop with a three-day sowing window is measured in'),
          agents('gets one card in 245 days and a kale in the nine-crop bed gets none'),
        ],
      },
      {
        figure: heldIn('sow.direct'),
        claim: 'the sowing held on every candidate day of the run, correctly',
        quotedBy: [
          agents('which is the garden a crop with a three-day sowing window is measured in'),
        ],
      },
      {
        figure: DAYS,
        claim: 'the length of the run the two figures above are counted over',
        quotedBy: [
          agents('which is the garden a crop with a three-day sowing window is measured in'),
          agents('gets one card in 245 days and a kale in the nine-crop bed gets none'),
        ],
      },
    ],
  },
  {
    id: 'nine-crop-bed-diligent-hour-plus',
    spaces: [NINE_CROP_BED],
    recording: MINNEAPOLIS,
    behaviour: 'diligent',
    timeBudget: 'hour_plus',
    seed: SEED,
    why: 'Nine chosen crops in one open bed, which is the garden the volume cap used to starve, and the bed the kale claim is made about.',
    describedBy: [
      readme('over fifteen runs across'),
      agents('walk them with `pnpm simulate:season --behaviour diligent --time-budget hour_plus`'),
      agents('gets one card in 245 days and a kale in the nine-crop bed gets none'),
    ],
    figures: [],
  },
  {
    id: 'greenhouse-diligent-thirty-minutes',
    spaces: [GREENHOUSE],
    recording: MINNEAPOLIS,
    behaviour: 'diligent',
    timeBudget: 'thirty_minutes',
    seed: SEED,
    why: 'The capped half of the pair that declined the frost and heat withholding flip, and the fixture the pair drifted most on.',
    describedBy: BYTE_IDENTICAL,
    figures: [
      {
        figure: releasedIn('frost.protect'),
        claim: 'the frost cards a capped season hands over, which the flip would have raised',
        quotedBy: [
          agents('Its capped arm was re-taken on 25 August 2026 and again on 29 August'),
          agents('`minneapolis-greenhouse` at thirty minutes still reads'),
          withholding('**Two of those baseline figures have moved since'),
        ],
      },
      {
        figure: releasedIn('water.greenhouse'),
        claim:
          'the waterings the same season hands over, which the flip would have taken to nought',
        quotedBy: [
          agents('Its capped arm was re-taken on 25 August 2026 and again on 29 August'),
          agents('`minneapolis-greenhouse` at thirty minutes still reads'),
        ],
      },
      {
        figure: releasedIn('greenhouse.vent'),
        claim: 'the venting figure the withholding note carries',
        quotedBy: [withholding('venting 26 to')],
      },
      {
        figure: releasedIn('greenhouse.condition'),
        claim: 'the condition figure the withholding note carries',
        quotedBy: [withholding('condition 37 to')],
      },
      {
        figure: RELEASED,
        claim: 'the total the potting-on arrival left where it was',
        quotedBy: [
          agents('taking potting on back out puts the nineteenth frost card back in its place'),
        ],
      },
    ],
  },
  {
    id: 'nine-crop-greenhouse-diligent-thirty-minutes',
    spaces: [NINE_CROP_GREENHOUSE],
    recording: MINNEAPOLIS,
    behaviour: 'diligent',
    timeBudget: 'thirty_minutes',
    seed: SEED,
    why: 'The other capped half of the same pair, and the arm the kale insisted sowing moved twelve waterings on.',
    describedBy: BYTE_IDENTICAL,
    figures: [
      {
        figure: releasedIn('water.greenhouse'),
        claim:
          'the waterings the kale harvests displaced, then the potting-on arrival displaced two more of',
        quotedBy: [
          agents('moved on the same arm from 30 waterings to'),
          withholding('**Two of those baseline figures have moved since'),
        ],
      },
      {
        figure: releasedIn('frost.protect'),
        claim: 'the frost cards, unchanged across both of those steps',
        quotedBy: [agents('moved on the same arm from 30 waterings to')],
      },
      {
        figure: releasedIn('harvest'),
        claim:
          'the harvest block, which the sentence states as twenty cards more than the hundred it held before the kale was sown',
        quotedBy: [agents('after it the plant grows and its 20 harvest cards displace')],
      },
    ],
  },
  {
    id: 'direct-sown-diligent-thirty-minutes',
    spaces: [DIRECT_SOWN],
    recording: MINNEAPOLIS,
    behaviour: 'diligent',
    timeBudget: 'thirty_minutes',
    seed: SEED,
    why: 'The third capped half of the same pair, over the four crops that name both starting routes.',
    describedBy: BYTE_IDENTICAL,
    figures: [
      {
        figure: releasedIn('frost.protect'),
        claim: 'the frost cards a capped season hands over',
        quotedBy: [
          agents('Its capped arm was re-taken on 25 August 2026 and again on 29 August'),
          agents('at thirty minutes `minneapolis-direct-sown` still reads'),
        ],
      },
      {
        figure: releasedIn('harvest'),
        claim: 'the pickings the flip would have cost',
        quotedBy: [
          agents('Its capped arm was re-taken on 25 August 2026 and again on 29 August'),
          agents('at thirty minutes `minneapolis-direct-sown` still reads'),
        ],
      },
    ],
  },
  {
    id: 'raised-bed-diligent-thirty-minutes',
    spaces: [RAISED_BED],
    recording: MINNEAPOLIS,
    behaviour: 'diligent',
    timeBudget: 'thirty_minutes',
    seed: SEED,
    why: 'The fourth of the four fixtures the byte-identity claim covers at both budgets.',
    describedBy: BYTE_IDENTICAL,
    figures: [],
  },
  {
    id: 'greenhouse-diligent-uncapped',
    spaces: [GREENHOUSE],
    recording: MINNEAPOLIS,
    behaviour: 'diligent',
    timeBudget: null,
    seed: SEED,
    why: 'The uncapped arm the frost grouping was measured over, where the flip moves nothing at all.',
    describedBy: BYTE_IDENTICAL,
    figures: [
      {
        figure: releasedIn('frost.protect'),
        claim: 'the frost cards after one frosty night under one cover became one card',
        quotedBy: [agents('all uncapped, and `minneapolis-raised-bed` did not move at all')],
      },
    ],
  },
  {
    id: 'nine-crop-greenhouse-diligent-uncapped',
    spaces: [NINE_CROP_GREENHOUSE],
    recording: MINNEAPOLIS,
    behaviour: 'diligent',
    timeBudget: null,
    seed: SEED,
    why: 'The second uncapped arm of the grouping measurement, and the largest fall of the three.',
    describedBy: BYTE_IDENTICAL,
    figures: [
      {
        figure: releasedIn('frost.protect'),
        claim: 'the frost cards after the grouping, down from a hundred and twenty',
        quotedBy: [agents('all uncapped, and `minneapolis-raised-bed` did not move at all')],
      },
    ],
  },
  {
    id: 'direct-sown-diligent-uncapped',
    spaces: [DIRECT_SOWN],
    recording: MINNEAPOLIS,
    behaviour: 'diligent',
    timeBudget: null,
    seed: SEED,
    why: 'The third uncapped arm of the grouping measurement.',
    describedBy: BYTE_IDENTICAL,
    figures: [
      {
        figure: releasedIn('frost.protect'),
        claim: 'the frost cards after the grouping, down from a hundred and eight',
        quotedBy: [agents('all uncapped, and `minneapolis-raised-bed` did not move at all')],
      },
    ],
  },
  {
    id: 'raised-bed-diligent-uncapped',
    spaces: [RAISED_BED],
    recording: MINNEAPOLIS,
    behaviour: 'diligent',
    timeBudget: null,
    seed: SEED,
    why: 'The bed the shade fact was measured on, and the fourth arm of the grouping measurement, where the grouping moved nothing.',
    describedBy: BYTE_IDENTICAL,
    figures: [
      {
        figure: releasedIn('heat.protect'),
        claim:
          'the covers a diligent season asks for with `shade_up_until` in force, against seventy-eight without it',
        quotedBy: [
          agents(
            'Measured on `minneapolis-raised-bed` on 21 August 2026: a diligent season asked for cover',
          ),
        ],
      },
      {
        figure: releasedIn('frost.protect'),
        claim:
          'the frost cards the grouping did not move, because this bed holds one crop per container already',
        quotedBy: [agents('all uncapped, and `minneapolis-raised-bed` did not move at all')],
      },
    ],
  },
];
