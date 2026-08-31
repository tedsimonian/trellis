import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CropRecord } from '@trellis/crop-schema/pure';
import type {
  Container,
  Forecast,
  GardenSpace,
  GreenhouseThermometer,
  GreenhouseVentilation,
  Planting,
  ReadinessMark,
  ShadeLevel,
  SpacePurpose,
  SupplyKind,
} from '@trellis/domain';
import { createContext, useContext, useEffect, useRef, useState } from 'react';

import {
  seasonFromWire,
  storedSeasonFrom,
  withContainerAdded,
  withContainerFilled,
  withContainerLabel,
  withContainerQuantity,
  withContainerResting,
  withContainerSize,
  withGreenhouseFitting,
  withPlanMovedSaid,
  withPlantingCount,
  withPlantingMoved,
  withRestedWhileAway,
  withRestOffered,
  withSpaceName,
  withSpacePurpose,
  withSpaceResting,
  withSpaceSun,
  withStillTending,
  withSupplyMarked,
  type Season,
} from './day/season';
import { SEASON_KEY } from './device-keys';
import { useSettledJobs } from './record/provider';
import type { WireSeededSeason } from './generated/seeded-season';
import { withGrowth } from './season/grown';
import { withObservations, type Observation } from './season/observed';
import { withOneTimeJobs, type OneTimeJob } from './season/once';
import { withPickingAnswers, type PickingAnswers } from './season/picking';
import type { Removal } from './removal/ask';
import { withoutRemoved } from './removal/gone';
import type { ContainerSize } from './garden/edits';
import {
  recontainedSeason,
  refittedSeason,
  reforecastSeason,
  removedSeason,
  repickedSeason,
  replannedSeason,
  resettledSeason,
  resownSeason,
  restagedSeason,
  restedSeason,
  restockedSeason,
  reshadedSeason,
  rewateredSeason,
  reworkedSeason,
  type ReplanInput,
} from './season/replan';
import { withStockings, type Stocking } from './season/stocked';
import { forecastStillReaches, withSowings, type Sown } from './season/sown';
import { withShadings, type Shading } from './season/shaded';
import { withWaterings, type Watering } from './season/watered';
import { withWorkDone, type WorkDone } from './season/worked';

/**
 * The gardener's own season, read from the device once and held for the life of
 * the app.
 *
 * Onboarding is what writes it. Until a gardener has been through onboarding
 * there is nothing here, which is what `app.tsx` gates on: no season means the
 * gardener has not told the product where they live, and every screen behind
 * the tab bar would have nothing true to draw.
 *
 * The seeded season is not the fallback. It is one committed Minneapolis garden
 * and showing it to somebody in Seville would be the product inventing a
 * garden, which is the one thing it must never do. `loadSeason` still exists and
 * has one caller: the visual harness's own stand-in, which photographs the app's
 * surfaces without walking eleven screens first.
 *
 * A season is stored in the wire shape rather than the drawn one, because a
 * `Date` does not survive `JSON.stringify` and back. That is the same shape
 * `tools/season-seed` writes and the same shape Supabase will hand over, so
 * `seasonFromWire` is the only place any of the three becomes a drawn season.
 */

/** What every screen behind the tab bar can read, and what onboarding writes. */
export interface SeasonHandle {
  /**
   * The gardener's season, or null.
   *
   * Null means two different things and `reading` tells them apart: before the
   * device has answered nothing is known, and after it has, null means there is
   * no garden yet.
   */
  readonly season: Season | null;
  /** True until device storage has answered. */
  readonly reading: boolean;
  /** Writes the season onboarding just built, and opens the app on it. */
  readonly plant: (season: WireSeededSeason) => void;
  /**
   * Records what the gardener said one of their spaces is for.
   *
   * Purpose is read by the crop shortlist and by nothing else, so this moves no
   * task, no planting and no diary entry: a bed that was for food and is now
   * for flowers keeps all three. See `withSpacePurpose`.
   */
  readonly setPurpose: (spaceId: string, purpose: SpacePurpose) => void;
  /**
   * Records what the gardener calls one of their spaces.
   *
   * A name is the gardener's own word for a place and is read by no rule in the
   * engine, so this moves nothing else at all: every task, planting and diary
   * entry names a space by its identifier. See `withSpaceName`.
   */
  readonly setSpaceName: (spaceId: string, name: string) => void;
  /**
   * Records what the gardener calls one thing in one of their spaces.
   *
   * The container record and not one of the beds inside it: a record carries a
   * quantity and one name for all of them, which is what the drawing captions.
   * See `withContainerLabel`.
   */
  readonly setContainerLabel: (spaceId: string, containerId: string, label: string) => void;
  /**
   * Records how many plants the gardener says one group holds.
   *
   * The group, meaning one planting, is the unit a count is changed on. See
   * `garden/group.ts` for why it is that and not a crop or a plant, and
   * `withPlantingCount` for what the change touches, what it leaves, and why the
   * new count arrives as a function of the old one.
   */
  readonly setCount: (spaceId: string, plantingId: string, next: (count: number) => number) => void;
  /**
   * Adds a space the gardener just described, and rebuilds the plan around it.
   *
   * The whole garden and not the new bed alone. A gardener has one hour a week
   * rather than one hour per space, so the plan is rebuilt from today across
   * every space under the one shared weekly budget, which the captain settled
   * on 12 August 2026. Work already promised can move, and what moved is
   * recorded on the season so the day can say so. See `season/replan.ts`.
   */
  readonly addSpace: (added: AddedSpace) => void;
  /**
   * Adds plants to a space the gardener already has, and rebuilds the plan.
   *
   * The same rebuild adding a space makes, for the same reason: a new planting
   * brings jobs with it and the week those jobs are released against belongs to
   * the gardener rather than to a bed. `scenario-add-planting.html` calls it
   * "one of its five states rather than a sixth", so what the day says is the
   * settled sentence with one word moved. See `season/replan.ts`.
   */
  readonly addPlanting: (added: AddedPlantings) => void;
  /**
   * Puts plants the gardener has just sown into the ground, and rebuilds the plan.
   *
   * The one event in the product that can honestly say a seed went in is the
   * gardener answering their sowing job Done, and a planting that has gone in is
   * `active`, which is the state the engine generates almost everything from. So
   * this is the plainest rebuild of the three: the garden did not change shape
   * and the weather did not move, but the plan was built for a bed with nothing
   * in it and there is now something in it.
   *
   * A succession answer is the one that does change the shape of the garden: it
   * sows a batch nobody had chosen, so the space comes back carrying one more
   * plant than it went in with. See `season/sown.ts`.
   *
   * The stored forecast rather than a fresh one, because a sowing is answered in
   * the garden and a garden is where the signal is worst. Where that forecast no
   * longer reaches today the plantings still go in and the plan is left standing:
   * the next fresh forecast rebuilds around them, and a plan replayed against
   * weather that has run out would be no plan at all. See `season/sown.ts`.
   *
   * `season/use-sown.ts` is the only caller.
   */
  readonly sow: (sown: Sown, today: string) => void;
  /**
   * Records that the gardener now has what a job was asking them to get, and
   * rebuilds the plan without it.
   *
   * The one write in the product that can close an acquisition job for good. The
   * card says "mark it off once it is here, and this job closes" and nothing
   * wrote the mark, so the job was re-released every morning its window covered.
   * The engine has read the mark since the family was built; this is the answer
   * reaching it. See `season/stocked.ts`.
   *
   * The stored forecast rather than a fresh one, for the reason `sow` takes one:
   * a seed job is answered in a shed or a shop rather than at a desk.
   *
   * `season/use-stocked.ts` is the only caller.
   */
  readonly stock: (stockings: readonly Stocking[], today: string) => void;
  /**
   * Records what the gardener said about owning one thing for one plant.
   *
   * The have-or-need mark from the container spec card, which used to be kept in
   * a store of its own on the device and keyed on the plant alone. The engine
   * reads a mark per plant *and per supply*, off the planting, so the store was a
   * second answer to a question the garden was already holding, in a shape the
   * engine could not read. There is one now, and this is the write to it.
   *
   * The plan is deliberately not rebuilt. The only supply the Garden tab marks is
   * the container, no rule in the engine reads that one, and rebuilding a whole
   * season on each tap of a card would replay the summer a dozen times over for
   * a plan that cannot change. A mark that does move the plan arrives through
   * `stock` instead, which rebuilds.
   */
  readonly setSupplyMark: (
    spaceId: string,
    plantingId: string,
    supply: SupplyKind,
    mark: ReadinessMark,
  ) => void;
  /**
   * Moves plants the gardener has just looked at on to their next stage, and
   * rebuilds the plan around them.
   *
   * The one thing in the product that can move a plant past its first stage.
   * Every curated record gates its second stage on a `user_observation`, so time
   * alone carries a planting to `sown` and no further: until the gardener answers
   * a question about the plant, sixteen of the engine's nineteen rules have no
   * stage to fire on. Their answer is what opens them.
   *
   * The same two steps `sow` takes, in the same order and for the same reasons:
   * the plants move first because that is a fact about the garden the gardener
   * has just stated, and the rebuild is second because it needs weather reaching
   * forward from today. See `season/observed.ts` and `restagedSeason`.
   *
   * `season/use-observed.ts` is the only caller.
   */
  readonly observe: (observations: readonly Observation[], today: string) => void;
  /**
   * Applies what the gardener's finished jobs say about their plants, and
   * rebuilds the plan around them.
   *
   * Two facts rather than one, and the family decides which. A job of the family
   * a stage is waiting for moves the plant onto that stage, which for nine of
   * the thirty-five curated records is planting out and `vegetative`. A day of a
   * hardening-off run counts one day onto every plant that goes out with it,
   * which is what lets the run finish rather than re-offering its first day all
   * summer.
   *
   * The same two steps `sow` takes, in the same order and for the same reasons.
   * See `season/worked.ts` and `reworkedSeason`.
   *
   * `season/use-worked.ts` is the only caller.
   */
  readonly work: (work: readonly WorkDone[], today: string) => void;
  /**
   * Records that a job which only ever happens once is finished, and rebuilds
   * the plan without it.
   *
   * The one write in the product that can retire a card for the rest of the
   * season. A stake goes in once and a bed is thinned once, and neither act
   * moves the plant's stage, so `ruleSupport` and `ruleThin` fire on the same
   * stage on the same cadence however many times the gardener answers them: a
   * cherry tomato walked alone through the committed recording was handed
   * twenty-two staking cards on this path. The engine has read `jobs_done` since
   * 21 August 2026 and nothing wrote it; this is the answer reaching it.
   *
   * The same two steps `sow` takes, in the same order and for the same reasons.
   * See `season/once.ts` and `resettledSeason`.
   *
   * `season/use-once.ts` is the only caller.
   */
  readonly settle: (jobs: readonly OneTimeJob[], today: string) => void;
  /**
   * Records what the gardener's picking answers settled, and rebuilds the plan.
   *
   * The write behind the question that ends a crop nothing else can end. Three
   * things reach the garden through it: how many trips out in a row found
   * nothing to pick, the day the gardener last said there was more to come, and
   * the crop being over. Until it existed nothing anywhere in the product could
   * end a plant picked again and again, so two radish sowings from April 2027
   * were still being watered and asked about in April 2028.
   *
   * The same two steps `sow` takes, in the same order and for the same reasons.
   * See `season/picking.ts` and `repickedSeason`.
   *
   * `season/use-picking.ts` is the only caller.
   */
  readonly pick: (answers: readonly PickingAnswers[], today: string) => void;
  /**
   * Records the day a plant was watered, and rebuilds the plan around it.
   *
   * The one write behind the largest family in the product. Both watering rules
   * hold their card back while the plant was watered fewer days ago than its own
   * stage's `task_cadence_days`, and both read `planting.last_watered_on`;
   * nothing in the app wrote it until 21 August 2026, so a bush bean whose record
   * asks for water every three days was handed a card on four consecutive
   * mornings and answered all four.
   *
   * The same two steps `sow` takes, in the same order and for the same reasons.
   * See `season/watered.ts` and `rewateredSeason`.
   *
   * `season/use-watered.ts` is the only caller.
   */
  readonly water: (waterings: readonly Watering[], today: string) => void;
  /**
   * Records how long the shade over a bed is up for, and rebuilds the plan
   * around it.
   *
   * The one write behind the heat interrupt. `ruleHeatProtect` holds its card
   * back while the shade over the crop in that container is still standing and
   * reads `planting.shade_up_until`; nothing in the app wrote it until 21 August
   * 2026, so one radish batch was handed eighteen cards asking it to shade a bed
   * it had already shaded.
   *
   * The same two steps `sow` takes, in the same order and for the same reasons.
   * See `season/shaded.ts` and `reshadedSeason`.
   *
   * `season/use-shaded.ts` is the only caller.
   */
  readonly shade: (shadings: readonly Shading[], today: string) => void;
  /**
   * Moves every plant to the stage the day has brought it to.
   *
   * The plan is not rebuilt, and that is the whole difference between this and
   * every other write on this handle. `replaySeason` already advanced each
   * planting as it walked the days of the plan, so the work a later stage asks
   * for is on the day the gardener opens before this runs. What this settles is
   * what the garden says about itself and where the next rebuild starts
   * counting from. See `season/grown.ts`.
   *
   * `season/use-growth.ts` is the only caller.
   */
  readonly grow: (today: string) => void;
  /**
   * Takes a fresher forecast and rebuilds the plan on it.
   *
   * The whole garden again, for the same reason adding a space rebuilds the
   * whole garden: one forecast covers the gardener's place and one week is
   * shared across every bed in it. Nothing is said about what moved, because
   * the weather arriving is not something the gardener did; see
   * `reforecastSeason`.
   *
   * Called only when the day turns over and when the app comes back to the
   * gardener's hand, which are the two triggers the captain settled on
   * 14 August 2026. `season/use-forecast-refresh.ts` is the only caller and it
   * is where both of those events reach the app.
   */
  readonly refreshForecast: (refreshed: RefreshedForecast) => void;
  /**
   * Takes something out of the garden, and rebuilds the plan without it.
   *
   * The one write on this handle that makes a garden smaller, and the one the
   * caller must not reach until the account has answered:
   * `component-confirm-destructive.html` refuses an optimistic update here,
   * because a deletion that stands on the phone and never reached the account is
   * a garden that comes back on the next handset. See `removal/write.ts`, which
   * is what waits, and `removal/use-removal.ts`, which is the only caller.
   *
   * The whole garden is replanned, for the reason adding a space replans the
   * whole garden: the hour a week is the gardener's rather than the bed's. The
   * stored forecast rather than a fresh one, for the reason `sow` takes one.
   *
   * The account is not one of the four here. Deleting it takes the session with
   * it, and the third act of `performSignOut` is what clears this handset.
   */
  readonly remove: (removal: Removal, today: string) => void;
  /**
   * Rests one of the gardener's beds, or starts planning for it again.
   *
   * The captain settled it on 24 August 2026: a resting space generates nothing
   * and spends none of the weekly time budget. Both halves are the engine's
   * already, so this is the answer reaching it, and the plan is rebuilt across
   * the whole garden because the hour a week is the gardener's rather than the
   * bed's. See `garden/resting.ts` and `restedSeason`.
   *
   * One setter for both directions, because they are one answer to one question
   * and the row that opens the screen is one press either way.
   *
   * The stored forecast rather than a fresh one, for the reason `sow` takes one.
   */
  readonly rest: (spaceId: string, since: string | null, today: string) => void;
  /**
   * Rests one thing in one of the gardener's beds, or starts planning for it
   * again.
   *
   * The captain settled it on 25 August 2026: resting reaches a container as
   * well as a bed, because a gardener who has finished with two of eight
   * containers had no way to say so at all. `resolvePlantings` in the engine is
   * the one seam behind it, so both halves the bed already has hold one level
   * down: a plant in a resting container proposes nothing, and the weekly cap
   * counts what was released, so none of the week is spent on it.
   *
   * The whole garden is rebuilt, for the reason resting a bed rebuilds it: the
   * hour a week is the gardener's rather than the bed's, so work the container
   * stops asking for is work the rest of the garden can now be offered.
   *
   * The bed's own answer is untouched. A bed whose every container is resting is
   * not a resting bed; see `garden/resting.ts`.
   */
  readonly restContainer: (
    spaceId: string,
    containerId: string,
    since: string | null,
    today: string,
  ) => void;
  /**
   * Rests every bed the gardener was still tending, because they have been away
   * a whole growing season.
   *
   * The captain asked for it on 25 August 2026: the product can put a garden
   * down itself where nobody has answered for a long time. `rest-while-away.ts`
   * is the whole of the judgement, including where the threshold comes from, and
   * it is deliberately not the same act as `rest` above: this rest is the
   * product's rather than the gardener's, it leaves the product's own mark on
   * each bed, and the same morning asks the gardener what they came back to.
   *
   * The whole garden in one call rather than one bed at a time, because that is
   * one answer about the garden and one rebuild rather than one per bed.
   *
   * A garden where no bed moved leaves the season exactly as it stands and
   * nothing is rebuilt, which is what makes this safe to run on the morning the
   * gardener opens the app twice.
   */
  readonly restWhileAway: (spaceIds: readonly string[], today: string) => void;
  /**
   * Records that the product offered to rest a bed, on the day it offered.
   *
   * The plan is not rebuilt, because nothing about the garden moved: the offer
   * is the product accounting for itself, and this is the day it did so. What it
   * buys is that a gardener asked once is not asked again until another whole
   * four weeks of silence have gone by. See `garden/offer-to-rest.ts`.
   */
  readonly sayRestOffered: (spaceId: string, today: string) => void;
  /**
   * Records that the gardener said they are still tending a bed the product
   * offered to rest.
   *
   * A separate answer from the offer above, because only one of the two is the
   * gardener's, and the plan is not rebuilt for the same reason: the bed was
   * never rested, so nothing about it changed.
   */
  readonly sayStillTending: (spaceId: string, today: string) => void;
  /**
   * Records how much sun the gardener says one of their beds really gets.
   *
   * The plan is deliberately not rebuilt, and that is a fact about what reads
   * this rather than a limit: no rule in `packages/task-engine` reads either
   * column, and the crop shortlist, which does, reads it off the season every
   * time it is drawn. A rebuild would replay the whole summer to produce the
   * same plan.
   *
   * Both fields together, because onboarding writes both and a bed holding a
   * figure and a word that disagree is a bed neither surface can state. See
   * `withSpaceSun`.
   */
  readonly setSun: (spaceId: string, hours: number, shade: ShadeLevel) => void;
  /**
   * Records what the gardener has fitted in one of their greenhouses.
   *
   * Hardware arrives after the house does, and both fittings are read by the
   * engine: a house with a thermometer gets the cautious end of the published
   * rise because the gardener can correct it, and the ventilation answer is what
   * the venting card tells them to open. So the plan is rebuilt. See
   * `refittedSeason`.
   */
  readonly setFitting: (
    spaceId: string,
    fitted:
      | { readonly thermometer: GreenhouseThermometer }
      | { readonly ventilation: GreenhouseVentilation },
    today: string,
  ) => void;
  /**
   * Records how big one container really is, and rebuilds the plan around it.
   *
   * A depth decides which crops the bed can hold and a length and a width decide
   * how many plants a sowing card hands out, so this is a change to what the
   * garden can grow. See `recontainedSeason`.
   */
  readonly setContainerSize: (
    spaceId: string,
    containerId: string,
    size: ContainerSize,
    today: string,
  ) => void;
  /**
   * Records how many containers one group stands for, and rebuilds the plan.
   *
   * A group of identical containers is one record with a count on it, so a
   * gardener who takes one of two beds away changes this rather than removing
   * anything. See `garden-containers.html` and `recontainedSeason`.
   */
  readonly setContainerCount: (
    spaceId: string,
    containerId: string,
    quantity: number,
    today: string,
  ) => void;
  /**
   * Records whether one container already holds its fill, and rebuilds the plan.
   *
   * `fillVolume` in the engine raises no filling job for a container answering
   * either way, so this is the one answer on that screen that can take a job off
   * the gardener's list outright. See `recontainedSeason`.
   */
  readonly setContainerFilled: (
    spaceId: string,
    containerId: string,
    filled: boolean,
    today: string,
  ) => void;
  /**
   * Adds one more thing to plant in, to a bed that already exists.
   *
   * The container arrives already carrying its identity, because the account is
   * what mints one and the device writes down what it turned out to be called.
   * The plan is rebuilt for the reason `setContainerSize` rebuilds it: there is
   * more growing here than there was. See `recontainedSeason`.
   *
   * The plants the gardener says are already in it arrive with it rather than
   * through `addPlanting`, because they are one fact about one bed and two calls
   * would rebuild the plan twice, the first of them for a bed the product had
   * just been told is empty. See `withContainerAdded`.
   */
  readonly addContainer: (added: AddedContainer) => void;
  /**
   * Records that a plant now stands in a different container, and rebuilds.
   *
   * The captain's instruction of 24 August 2026: a card that calls for a move
   * offers the move, and everything downstream follows the crop to its new home.
   * The rebuild is what makes that true rather than a claim: the container is
   * what a watering depth is measured over, what the plant counts are drawn from
   * and what the filling job is raised against, so a move that left the plan
   * alone would go on watering the bed the plant has left. See
   * `recontainedSeason`, which is the same rebuild every other change to what a
   * space holds takes.
   */
  readonly movePlanting: (
    spaceId: string,
    plantingId: string,
    containerId: string,
    today: string,
  ) => void;
  /**
   * Records the day the plan-moved line was first said.
   *
   * The one value behind that line, and it moves one way: never said, then said
   * on this date, and never rewritten. `scenario-add-space.html` states it as
   * "said once, on the first day it is seen, and then never", so a rebuild that
   * has reported itself cannot report itself again and there is nothing to
   * clear. `day/use-plan-moved.ts` is the only caller.
   */
  readonly sayPlanMoved: (today: string) => void;
  /** True when the last write could not be stored. */
  readonly saveFailed: boolean;
}

/** A fresher forecast for a garden that already exists. */
export interface RefreshedForecast {
  /** A fresh forecast for the garden, reaching forward from today. */
  readonly forecast: Forecast;
  /** Today, as the phone's own calendar states it. */
  readonly today: string;
}

/** Plants the gardener has just chosen for a space they already have. */
export interface AddedPlantings {
  /** Which of their spaces the plants are going into. */
  readonly spaceId: string;
  /** The plantings, one per crop ticked, already resolved to a container. */
  readonly plantings: readonly Planting[];
  /** The curated record behind every crop they name, keyed by slug. */
  readonly crops: ReadonlyMap<string, CropRecord>;
  /** A fresh forecast for the garden, reaching forward from today. */
  readonly forecast: Forecast;
  /** Today, as the phone's own calendar states it. */
  readonly today: string;
}

/** One more thing to plant in, and whatever the gardener says is already in it. */
export interface AddedContainer {
  /** Which of their spaces it is joining. */
  readonly spaceId: string;
  /** The container, already carrying the identity it was minted with. */
  readonly container: Container;
  /**
   * What the gardener says is already growing in it, which is usually nothing.
   *
   * Already `active`, because a plant somebody can see is not a plant anybody is
   * going to sow. `garden/already-growing.ts` holds that reading and what it
   * costs.
   */
  readonly growing: readonly Planting[];
  /** The curated record behind each of those crops, keyed by slug. */
  readonly crops: ReadonlyMap<string, CropRecord>;
  /** Today, as the phone's own calendar states it. */
  readonly today: string;
}

/** A space the gardener has just finished describing, and what it needs planning. */
export interface AddedSpace {
  readonly space: GardenSpace;
  /** The curated record behind every crop it plants, keyed by slug. */
  readonly crops: ReadonlyMap<string, CropRecord>;
  /** A fresh forecast for the garden, reaching forward from today. */
  readonly forecast: Forecast;
  /** Today, as the phone's own calendar states it. */
  readonly today: string;
}

const SeasonContext = createContext<SeasonHandle | null>(null);

/**
 * The context itself, for a test that has to stand a screen on a season.
 *
 * Exported because the alternative is a test provider that re-implements the
 * real one, and two providers is how the tested one and the shipped one drift.
 * Nothing in the app reads this; `useSeason` is the door.
 */
export const SeasonContextForTests = SeasonContext;

/**
 * Reads what is stored, or nothing.
 *
 * A malformed value is discarded rather than repaired. It can only come from a
 * hand-edited store or a shape this version no longer speaks, and onboarding is
 * always a safe place to land.
 *
 * The wire and not the drawn season, because the wire is the shape written back
 * to the device and the season is derived from it on every render. Reviving is
 * still what proves the value is readable: `seasonFromWire` throws on a shape
 * this version cannot speak, which is the check this function is here to make.
 *
 * @returns The stored season in the shape it was stored in, or null.
 */
async function readStored(): Promise<WireSeededSeason | null> {
  try {
    const raw = await AsyncStorage.getItem(SEASON_KEY);
    if (raw === null) return null;
    return storedSeasonFrom(JSON.parse(raw));
  } catch {
    return null;
  }
}

/**
 * Holds the gardener's season for everything under it.
 *
 * The wire React holds is the only copy and the drawn season is derived from
 * it, rather than the two being kept side by side: two shapes of one season is
 * how the drawn one and the written one come to disagree.
 *
 * The write follows the settled value rather than being computed beside it,
 * which is the rule `useGarden` and `RecordProvider` are both built on. What
 * the device already had is held in a ref so the read is not written straight
 * back, and every value after that one is something the gardener did. A failed
 * write leaves the season on screen and says so, because a gardener who has
 * just answered eleven questions must not be sent back through them.
 *
 * @param props.children - Onboarding, or the tab shell.
 */
export function SeasonProvider({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const [wire, setWire] = useState<WireSeededSeason | null>(null);
  const [reading, setReading] = useState(true);
  const [saveFailed, setSaveFailed] = useState(false);
  // What the gardener has already finished with, which every rebuild below is
  // handed. It is read here rather than folded, because it is an input to the
  // plan and not part of it: the season is what this provider holds, and what
  // was answered belongs to the log above it.
  const settled = useSettledJobs();
  // The same reading, through a ref, because a fold can run long after the
  // render that handed it out. A forecast refresh is three attempts at a five
  // second ceiling, and its two triggers are the day turning over and the app
  // coming back to the gardener's hand, which is the moment a gardener answers
  // the card they opened the app for; the hook that starts it calls back with
  // the function it captured when the fetch began. A fold reading the render's
  // own set would rebuild the plan as though that card were still open, and
  // both guards that keep an answered card on the day it was released on read
  // this one value. See `withoutTheCardsTakenBack` in `season/replan.ts`.
  const answered = useRef(settled);
  useEffect(() => {
    answered.current = settled;
  }, [settled]);
  // What was on the device when the app opened. Everything after it is a season
  // somebody wrote, which is the only thing worth storing again.
  const opened = useRef<WireSeededSeason | null>(null);

  useEffect(() => {
    let alive = true;
    void readStored().then((stored) => {
      if (!alive) return;
      opened.current = stored;
      setWire(stored);
      setReading(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (reading || wire === null || wire === opened.current) return;
    let alive = true;
    void AsyncStorage.setItem(SEASON_KEY, JSON.stringify(wire))
      .then(() => {
        if (alive) setSaveFailed(false);
      })
      .catch(() => {
        if (alive) setSaveFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [reading, wire]);

  const plant = (planted: WireSeededSeason): void => {
    setWire(planted);
    setReading(false);
  };

  // Folded into whatever React holds rather than into the season this render was
  // drawn from, so two answers landing in one tick keep both.
  const setPurpose = (spaceId: string, purpose: SpacePurpose): void => {
    setWire((current) =>
      current === null ? current : withSpacePurpose(current, spaceId, purpose),
    );
  };

  // Folded the same way, so a gardener who names a bed and then names what is in
  // it inside one tick keeps both answers.
  const setSpaceName = (spaceId: string, name: string): void => {
    setWire((current) => (current === null ? current : withSpaceName(current, spaceId, name)));
  };

  const setContainerLabel = (spaceId: string, containerId: string, label: string): void => {
    setWire((current) =>
      current === null ? current : withContainerLabel(current, spaceId, containerId, label),
    );
  };

  // Folded the same way. Two presses of the counted field inside one tick are
  // two plants, and building the next season from the one this render was drawn
  // with would keep only the second of them.
  const setCount = (spaceId: string, plantingId: string, next: (count: number) => number): void => {
    setWire((current) =>
      current === null ? current : withPlantingCount(current, spaceId, plantingId, next),
    );
  };

  // Folded in the same way, and for a harder reason than the answer above: the
  // rebuild is a function of the whole season, so building it from the season
  // this render was drawn with would plan against a garden that had already
  // moved on.
  const addSpace = (added: AddedSpace): void => {
    setWire((current) =>
      current === null ? current : withSpace(current, added, answered.current),
    );
  };

  const addPlanting = (added: AddedPlantings): void => {
    setWire((current) =>
      current === null ? current : withPlantings(current, added, answered.current),
    );
  };

  // Folded in the same way, and this is the one where the fold does the work
  // twice over: the rebuild is a function of the whole season, and the sowings
  // were worked out from the season the render was drawn with, so a planting
  // that crossed in an earlier tick has to be left alone here rather than moved
  // again. `withSowings` is what refuses it. See `season/sown.ts`.
  const sow = (sown: Sown, today: string): void => {
    setWire((current) =>
      current === null ? current : withSown(current, sown, today, answered.current),
    );
  };

  // Folded in the same way, and for the reason `sow` is: the stockings were
  // worked out from the season the render was drawn with, so a plant already
  // carrying the mark has to be left alone here rather than re-marked and
  // re-planned. `withStockings` is what hands the same season back.
  const stock = (stockings: readonly Stocking[], today: string): void => {
    setWire((current) =>
      current === null ? current : withStocked(current, stockings, today, answered.current),
    );
  };

  // Folded in the same way, and for the reason `sow` is: the removal was decided
  // from the season this render was drawn with, so a thing an earlier tick has
  // already taken out has to leave the season alone here rather than be taken
  // out twice. `withoutRemoved` is what hands the same season back.
  const remove = (removal: Removal, today: string): void => {
    setWire((current) =>
      current === null ? current : withRemoved(current, removal, today, answered.current),
    );
  };

  // Folded in the same way, and for the reason `sow` is: the answer was decided
  // from the season this render was drawn with, so a bed an earlier tick has
  // already rested has to leave the season alone here rather than be rested
  // twice. `withSpaceResting` is what hands the same season back.
  const rest = (spaceId: string, since: string | null, today: string): void => {
    setWire((current) =>
      current === null
        ? current
        : rebuiltAround(current, withSpaceResting(current, spaceId, since), today, restedSeason),
    );
  };

  // Folded and rebuilt exactly as `rest` is, and through the same rebuild: what
  // stops a container being planned for is a field on the container, and this is
  // the plan being drawn on the garden as it now stands.
  const restContainer = (
    spaceId: string,
    containerId: string,
    since: string | null,
    today: string,
  ): void => {
    setWire((current) =>
      current === null
        ? current
        : rebuiltAround(
            current,
            withContainerResting(current, spaceId, containerId, since),
            today,
            restedSeason,
          ),
    );
  };

  // Folded and rebuilt exactly as `rest` is. `withRestedWhileAway` hands the
  // same season back where no bed moved, which is what stops the morning back
  // rebuilding the plan a second time when the app is opened again before lunch.
  const restWhileAway = (spaceIds: readonly string[], today: string): void => {
    setWire((current) => {
      if (current === null) return current;
      const rested = withRestedWhileAway(current, spaceIds, today);
      return rested === current ? current : rebuiltAround(current, rested, today, restedSeason);
    });
  };

  // No rebuild: the offer is the product accounting for itself and the garden
  // did not move. Folded the same way so a second bed offered in the same tick
  // keeps its own day too.
  const sayRestOffered = (spaceId: string, today: string): void => {
    setWire((current) => (current === null ? current : withRestOffered(current, spaceId, today)));
  };

  const sayStillTending = (spaceId: string, today: string): void => {
    setWire((current) => (current === null ? current : withStillTending(current, spaceId, today)));
  };

  // No rebuild either, and for a different reason: no rule in the engine reads
  // the sun, and the one surface that does reads it off the season each time it
  // is drawn.
  const setSun = (spaceId: string, hours: number, shade: ShadeLevel): void => {
    setWire((current) =>
      current === null ? current : withSpaceSun(current, spaceId, hours, shade),
    );
  };

  const setFitting = (
    spaceId: string,
    fitted:
      | { readonly thermometer: GreenhouseThermometer }
      | { readonly ventilation: GreenhouseVentilation },
    today: string,
  ): void => {
    setWire((current) =>
      current === null
        ? current
        : rebuiltAround(
            current,
            withGreenhouseFitting(current, spaceId, fitted),
            today,
            refittedSeason,
          ),
    );
  };

  const setContainerSize = (
    spaceId: string,
    containerId: string,
    size: ContainerSize,
    today: string,
  ): void => {
    setWire((current) =>
      current === null
        ? current
        : rebuiltAround(
            current,
            withContainerSize(current, spaceId, containerId, size),
            today,
            recontainedSeason,
          ),
    );
  };

  const setContainerCount = (
    spaceId: string,
    containerId: string,
    quantity: number,
    today: string,
  ): void => {
    setWire((current) =>
      current === null
        ? current
        : rebuiltAround(
            current,
            withContainerQuantity(current, spaceId, containerId, quantity),
            today,
            recontainedSeason,
          ),
    );
  };

  const setContainerFilled = (
    spaceId: string,
    containerId: string,
    filled: boolean,
    today: string,
  ): void => {
    setWire((current) =>
      current === null
        ? current
        : rebuiltAround(
            current,
            withContainerFilled(current, spaceId, containerId, filled),
            today,
            recontainedSeason,
          ),
    );
  };

  const addContainer = (added: AddedContainer): void => {
    setWire((current) =>
      current === null
        ? current
        : rebuiltAround(
            current,
            withContainerAdded(current, added.spaceId, added.container, added.growing, added.crops),
            added.today,
            recontainedSeason,
          ),
    );
  };

  const movePlanting = (
    spaceId: string,
    plantingId: string,
    containerId: string,
    today: string,
  ): void => {
    setWire((current) =>
      current === null
        ? current
        : rebuiltAround(
            current,
            withPlantingMoved(current, spaceId, plantingId, containerId),
            today,
            recontainedSeason,
          ),
    );
  };

  // Folded in the same way, so a gardener who marks two cards inside one tick
  // keeps both answers rather than only the second.
  const setSupplyMark = (
    spaceId: string,
    plantingId: string,
    supply: SupplyKind,
    mark: ReadinessMark,
  ): void => {
    setWire((current) =>
      current === null ? current : withSupplyMarked(current, spaceId, plantingId, supply, mark),
    );
  };

  // Folded in the same way, and for the reason `sow` is: the observations were
  // worked out from the season the render was drawn with, so a plant that has
  // already moved on has to be left alone here rather than moved twice.
  // `withObservations` is what refuses it. See `season/observed.ts`.
  const observe = (observations: readonly Observation[], today: string): void => {
    setWire((current) =>
      current === null ? current : withObserved(current, observations, today, answered.current),
    );
  };

  // Folded in the same way, and for the reason `observe` is: the work was read
  // off the season this render was drawn with, so a plant an earlier tick already
  // moved has to be left alone here rather than moved twice. `withWorkDone` is
  // what refuses it. See `season/worked.ts`.
  const work = (done: readonly WorkDone[], today: string): void => {
    setWire((current) =>
      current === null ? current : withWorked(current, done, today, answered.current),
    );
  };

  // Folded in the same way, and for the reason `stock` is: the jobs were read
  // off the season this render was drawn with, so one an earlier tick already
  // recorded has to be left alone here rather than re-recorded and re-planned.
  // `withOneTimeJobs` is what hands the same season back. See `season/once.ts`.
  const settle = (jobs: readonly OneTimeJob[], today: string): void => {
    setWire((current) =>
      current === null ? current : withSettled(current, jobs, today, answered.current),
    );
  };

  // Folded in the same way, and for the reason `settle` is: the answers were read
  // off the season this render was drawn with, so a plant an earlier tick already
  // moved has to be left alone here rather than moved twice. `withPickingAnswers`
  // is what hands the same season back, and every figure it writes is the settled
  // one rather than a step, so a log read twice lands in one place. See
  // `season/picking.ts`.
  const pick = (answers: readonly PickingAnswers[], today: string): void => {
    setWire((current) =>
      current === null ? current : withPicked(current, answers, today, answered.current),
    );
  };

  // Folded in the same way, and for the reason `settle` is: the waterings were
  // read off the season this render was drawn with, so a plant an earlier tick
  // already recorded has to be left alone here rather than re-recorded and
  // re-planned. `withWaterings` is what hands the same season back, because
  // `withWatering` in the domain only ever moves the day forward. See
  // `season/watered.ts`.
  const water = (waterings: readonly Watering[], today: string): void => {
    setWire((current) =>
      current === null ? current : withWatered(current, waterings, today, answered.current),
    );
  };

  // Folded in the same way, and for the reason `water` is: the cover jobs were
  // read off the season this render was drawn with, so a bed an earlier tick
  // already recorded has to be left alone here rather than re-recorded and
  // re-planned. `withShadings` is what hands the same season back, because
  // `withShadeUp` in the domain only ever moves the day forward. See
  // `season/shaded.ts`.
  const shade = (shadings: readonly Shading[], today: string): void => {
    setWire((current) =>
      current === null ? current : withShaded(current, shadings, today, answered.current),
    );
  };

  // Folded in the same way, so a plant crossing a stage in the same tick a
  // gardener answers something keeps both. A day that moved nothing hands the
  // same season back, which is what stops a write firing every morning.
  const grow = (today: string): void => {
    setWire((current) => (current === null ? current : withGrowth(current, today)));
  };

  // Folded in the same way, and for the same reason the rebuild above is: the
  // plan is a function of the whole season, and a fetch takes long enough that
  // the gardener can have answered something while it was in the air.
  const refreshForecast = (refreshed: RefreshedForecast): void => {
    setWire((current) =>
      current === null ? current : withForecast(current, refreshed, answered.current),
    );
  };

  // Folded in the same way, though this one is a date rather than a garden: the
  // rebuild it writes against may have arrived in the same tick, and the fold is
  // what puts the two in order. A season whose line has already been said comes
  // back unchanged, so nothing is written twice.
  const sayPlanMoved = (today: string): void => {
    setWire((current) => (current === null ? current : withPlanMovedSaid(current, today)));
  };

  const season = wire === null ? null : seasonFromWire(wire);

  return (
    <SeasonContext.Provider
      value={{
        season,
        reading,
        plant,
        setPurpose,
        setSpaceName,
        setContainerLabel,
        rest,
        restContainer,
        restWhileAway,
        sayRestOffered,
        sayStillTending,
        setSun,
        setFitting,
        setContainerSize,
        setContainerCount,
        setContainerFilled,
        addContainer,
        movePlanting,
        setCount,
        addSpace,
        addPlanting,
        sow,
        stock,
        setSupplyMark,
        observe,
        work,
        settle,
        pick,
        water,
        shade,
        remove,
        grow,
        refreshForecast,
        sayPlanMoved,
        saveFailed,
      }}
    >
      {children}
    </SeasonContext.Provider>
  );
}

/**
 * The season with one more space in it, replanned from today.
 *
 * @param current - The season as it stands.
 * @param added - The space, its crops, a fresh forecast and today.
 * @returns The season to store.
 */
function withSpace(
  current: WireSeededSeason,
  added: AddedSpace,
  answered: ReadonlySet<string>,
): WireSeededSeason {
  return replannedSeason({
    wire: current,
    spaces: [...current.spaces, added.space],
    // The crops the garden already grows, and the ones the new bed brings. A
    // slug both spaces plant resolves to one record either way, because the
    // catalogue is keyed on the slug.
    crops: new Map([...Object.entries(current.crops), ...added.crops]),
    forecast: added.forecast,
    today: added.today,
    answered,
    added: { noun: 'space', count: 1 },
  });
}

/**
 * The season with new plants standing in one space, and the plan rebuilt.
 *
 * The whole garden again, and not the space that grew. The weekly budget is the
 * gardener's rather than the bed's, so a sowing dropped into a full week has to
 * be able to move work in another bed, which is the same decision adding a space
 * rests on.
 *
 * A space the identifier no longer names leaves the season exactly as it is. It
 * is a race rather than a fault, and rebuilding a plan around plants that reach
 * nothing would be worse than doing nothing at all.
 *
 * @param current - The season as it stands.
 * @param added - The plants, their records, a fresh forecast and today.
 * @returns The season to store.
 */
function withPlantings(
  current: WireSeededSeason,
  added: AddedPlantings,
  answered: ReadonlySet<string>,
): WireSeededSeason {
  const spaces = current.spaces.map((space) =>
    space.id === added.spaceId
      ? { ...space, plantings: [...space.plantings, ...added.plantings] }
      : space,
  );
  if (spaces.every((space, at) => space === current.spaces[at])) return current;
  return replannedSeason({
    wire: current,
    spaces,
    crops: new Map([...Object.entries(current.crops), ...added.crops]),
    forecast: added.forecast,
    today: added.today,
    answered,
    added: { noun: 'plant', count: added.plantings.length },
  });
}

/**
 * The season with plants in the ground, and the plan rebuilt around them.
 *
 * Two steps rather than one, and the second is allowed to fail to happen. The
 * plantings go in first, because that is a fact about the garden the gardener
 * has just stated and it must survive whatever else is true; the plan is rebuilt
 * second, because a rebuild needs weather reaching forward from today and the
 * season carries only the weather it last fetched. A season whose forecast has
 * run out therefore comes back with its plants in the ground and its old plan
 * still standing, and the next fresh forecast rebuilds around them.
 *
 * Nothing to do leaves the season exactly as it was, which is what stops a write
 * and a rebuild firing on an answer that moved nothing.
 *
 * @param current - The season as it stands.
 * @param sown - What the answer log says has just gone into the ground: the
 *        plantings that have started, and the batches a succession answer sowed.
 * @param today - Today, as the phone's own calendar states it.
 * @returns The season to store.
 */
function withSown(
  current: WireSeededSeason,
  sown: Sown,
  today: string,
  answered: ReadonlySet<string>,
): WireSeededSeason {
  const planted = withSowings(current, sown);
  if (planted === current || !forecastStillReaches(planted, today)) return planted;
  return resownSeason({
    wire: planted,
    spaces: planted.spaces,
    crops: new Map(Object.entries(planted.crops)),
    forecast: planted.forecast,
    today,
    answered,
  });
}

/**
 * The season with the gardener's answer on it, and the plan rebuilt without the
 * job that answer closed.
 *
 * The same two steps `withSown` takes and the same order, for the same reasons:
 * what the gardener said they have is a fact about their shed and survives
 * whatever else is true, while a rebuild needs weather reaching forward from
 * today. A season whose forecast has run out therefore comes back marked with
 * its old plan still standing, and the next fresh forecast rebuilds around it.
 *
 * Nothing to do leaves the season exactly as it was, which is what stops a write
 * and a rebuild firing on an answer that moved nothing.
 *
 * @param current - The season as it stands.
 * @param stockings - What the answer log says the gardener now has.
 * @param today - Today, as the phone's own calendar states it.
 * @returns The season to store.
 */
function withStocked(
  current: WireSeededSeason,
  stockings: readonly Stocking[],
  today: string,
  answered: ReadonlySet<string>,
): WireSeededSeason {
  const stocked = withStockings(current, stockings);
  if (stocked === current || !forecastStillReaches(stocked, today)) return stocked;
  return restockedSeason({
    wire: stocked,
    spaces: stocked.spaces,
    crops: new Map(Object.entries(stocked.crops)),
    forecast: stocked.forecast,
    today,
    answered,
  });
}

/**
 * The season with its plants at the stages the gardener says they are at, and
 * the plan rebuilt around them.
 *
 * The same two steps `withSown` takes, and the second is allowed to fail to
 * happen for the same reason: what the gardener saw is a fact about their garden
 * and survives whatever else is true, while a rebuild needs weather reaching
 * forward from today. A season whose forecast has run out therefore comes back
 * with its plants moved on and its old plan still standing, and the next fresh
 * forecast rebuilds around them.
 *
 * Nothing to do leaves the season exactly as it was, which is what stops a write
 * and a rebuild firing on an answer that moved nothing.
 *
 * @param current - The season as it stands.
 * @param observations - What the answer log says the gardener saw.
 * @param today - Today, as the phone's own calendar states it.
 * @returns The season to store.
 */
function withObserved(
  current: WireSeededSeason,
  observations: readonly Observation[],
  today: string,
  answered: ReadonlySet<string>,
): WireSeededSeason {
  const moved = withObservations(current, observations);
  if (moved === current || !forecastStillReaches(moved, today)) return moved;
  return restagedSeason({
    wire: moved,
    spaces: moved.spaces,
    crops: new Map(Object.entries(moved.crops)),
    forecast: moved.forecast,
    today,
    answered,
  });
}

/**
 * The season with what the gardener's finished jobs said about their plants, and
 * the plan rebuilt around them.
 *
 * The same two steps `withSown` takes, and the second is allowed to fail to
 * happen for the same reason: what the gardener did is a fact about their garden
 * and survives whatever else is true, while a rebuild needs weather reaching
 * forward from today. A season whose forecast has run out therefore comes back
 * with its plants moved on and its old plan still standing, and the next fresh
 * forecast rebuilds around them.
 *
 * Nothing to do leaves the season exactly as it was, which is what stops a write
 * and a rebuild firing on an answer that moved nothing. That is most answers: a
 * watering job settles nothing about the plant at all.
 *
 * @param current - The season as it stands.
 * @param done - What the answer log says the gardener did.
 * @param today - Today, as the phone's own calendar states it.
 * @returns The season to store.
 */
function withWorked(
  current: WireSeededSeason,
  done: readonly WorkDone[],
  today: string,
  answered: ReadonlySet<string>,
): WireSeededSeason {
  const moved = withWorkDone(current, done);
  if (moved === current || !forecastStillReaches(moved, today)) return moved;
  return reworkedSeason({
    wire: moved,
    spaces: moved.spaces,
    crops: new Map(Object.entries(moved.crops)),
    forecast: moved.forecast,
    today,
    answered,
  });
}

/**
 * The season with the jobs the gardener has finished for good written on it, and
 * the plan rebuilt without them.
 *
 * The same two steps `withSown` takes, and the second is allowed to fail to
 * happen for the same reason: a job the gardener has done is a fact about a day
 * that has already happened and survives whatever else is true, while a rebuild
 * needs weather reaching forward from today. A season whose forecast has run out
 * therefore comes back with the record on the plant and its old plan still
 * standing, and the next fresh forecast rebuilds around it.
 *
 * Nothing to do leaves the season exactly as it was, which is what stops a write
 * and a rebuild firing on an answer that settled nothing. That is most answers:
 * a watering and a picking are new jobs every time they are asked for.
 *
 * @param current - The season as it stands.
 * @param jobs - What the answer log says is finished for good.
 * @param today - Today, as the phone's own calendar states it.
 * @returns The season to store.
 */
function withSettled(
  current: WireSeededSeason,
  jobs: readonly OneTimeJob[],
  today: string,
  answered: ReadonlySet<string>,
): WireSeededSeason {
  const settled = withOneTimeJobs(current, jobs);
  if (settled === current || !forecastStillReaches(settled, today)) return settled;
  return resettledSeason({
    wire: settled,
    spaces: settled.spaces,
    crops: new Map(Object.entries(settled.crops)),
    forecast: settled.forecast,
    today,
    answered,
  });
}

/**
 * The season with everything the picking answers settled on it, and the plan
 * rebuilt around it.
 *
 * The same two steps `withSettled` takes, and the second is allowed to fail to
 * happen for the same reason: what the gardener answered is a fact about a day
 * that has already happened and survives whatever else is true, while a rebuild
 * needs weather reaching forward from today. A season whose forecast has run out
 * therefore comes back with the answers on the plants and its old plan still
 * standing, and the next fresh forecast rebuilds around it.
 *
 * Nothing to do leaves the season exactly as it was, which is what stops a write
 * and a rebuild firing on an answer that settled nothing. That is every answer
 * about a job that is not a picking and is not the question.
 *
 * @param current - The season as it stands.
 * @param answers - What the answer log says about picking each plant.
 * @param today - Today, as the phone's own calendar states it.
 * @returns The season to store.
 */
function withPicked(
  current: WireSeededSeason,
  answers: readonly PickingAnswers[],
  today: string,
  answered: ReadonlySet<string>,
): WireSeededSeason {
  const picked = withPickingAnswers(current, answers);
  if (picked === current || !forecastStillReaches(picked, today)) return picked;
  return repickedSeason({
    wire: picked,
    spaces: picked.spaces,
    crops: new Map(Object.entries(picked.crops)),
    forecast: picked.forecast,
    today,
    answered,
  });
}

/**
 * The season with the day each plant was last watered on it, and the plan
 * rebuilt around it.
 *
 * The same two steps `withSown` takes, and the second is allowed to fail to
 * happen for the same reason: a plant having been watered is a fact about a day
 * that has already happened and survives whatever else is true, while a rebuild
 * needs weather reaching forward from today. A season whose forecast has run out
 * therefore comes back with the day on the plant and its old plan still
 * standing, and the next fresh forecast rebuilds around it.
 *
 * Nothing to do leaves the season exactly as it was, which is what stops a write
 * and a rebuild firing on an answer that changed nothing. That is every answer
 * except a watering, and it is also a watering the plant already knew a later
 * day than.
 *
 * @param current - The season as it stands.
 * @param waterings - What the answer log says the gardener watered.
 * @param today - Today, as the phone's own calendar states it.
 * @returns The season to store.
 */
function withWatered(
  current: WireSeededSeason,
  waterings: readonly Watering[],
  today: string,
  answered: ReadonlySet<string>,
): WireSeededSeason {
  const watered = withWaterings(current, waterings);
  if (watered === current || !forecastStillReaches(watered, today)) return watered;
  return rewateredSeason({
    wire: watered,
    spaces: watered.spaces,
    crops: new Map(Object.entries(watered.crops)),
    forecast: watered.forecast,
    today,
    answered,
  });
}

/**
 * The season with the day each bed's shade is up until on it, and the plan
 * rebuilt around it.
 *
 * The same two steps `withWatered` above takes, and the second is allowed to
 * fail to happen for the same reason: a cloth already over a bed is a fact that
 * survives whatever else is true, while a rebuild needs weather reaching forward
 * from today.
 *
 * Nothing to do leaves the season exactly as it was, which is every answer
 * except a cover job, and also a cover job the bed already knew a further day
 * than.
 *
 * @param current - The season as it stands.
 * @param shadings - What the answer log says the gardener shaded.
 * @param today - Today, as the phone's own calendar states it.
 * @returns The season to store.
 */
function withShaded(
  current: WireSeededSeason,
  shadings: readonly Shading[],
  today: string,
  answered: ReadonlySet<string>,
): WireSeededSeason {
  const shaded = withShadings(current, shadings);
  if (shaded === current || !forecastStillReaches(shaded, today)) return shaded;
  return reshadedSeason({
    wire: shaded,
    spaces: shaded.spaces,
    crops: new Map(Object.entries(shaded.crops)),
    forecast: shaded.forecast,
    today,
    answered,
  });
}

/**
 * The season with a fresher forecast under it, replanned from today.
 *
 * Every space and every crop the season already holds, unchanged: the garden
 * has not moved, only the weather has. The stored forecast's days behind today
 * are kept by `reforecastSeason`, so a diary entry already filed keeps the
 * weather it was filed under.
 *
 * @param current - The season as it stands.
 * @param refreshed - The fresh forecast and today.
 * @returns The season to store.
 */
function withForecast(
  current: WireSeededSeason,
  refreshed: RefreshedForecast,
  answered: ReadonlySet<string>,
): WireSeededSeason {
  return reforecastSeason({
    wire: current,
    spaces: current.spaces,
    crops: new Map(Object.entries(current.crops)),
    forecast: refreshed.forecast,
    today: refreshed.today,
    answered,
  });
}

/**
 * The season the app is drawing, for a screen behind the gate.
 *
 * @returns The season.
 * @throws {Error} When called outside the provider, or before there is one,
 *         which is a wiring defect rather than a state a gardener can reach.
 */
export function useSeason(): Season {
  const handle = useContext(SeasonContext);
  if (handle === null) throw new Error('useSeason outside SeasonProvider.');
  if (handle.season === null) throw new Error('useSeason before there is a season.');
  return handle.season;
}

/**
 * The whole handle, for the gate and for onboarding.
 *
 * @returns The handle.
 * @throws {Error} When called outside the provider.
 */
export function useSeasonStore(): SeasonHandle {
  const handle = useContext(SeasonContext);
  if (handle === null) throw new Error('useSeasonStore outside SeasonProvider.');
  return handle;
}

/**
 * The season with one thing out of the garden, and the plan rebuilt without it.
 *
 * The same two steps `withStocked` takes, and the second is allowed not to
 * happen for the same reason: what the gardener took out is a fact about their
 * garden and survives whatever else is true, while a rebuild needs weather
 * reaching forward from today. A season whose forecast has run out therefore
 * comes back smaller with its old plan still standing, and the next fresh
 * forecast rebuilds around it.
 *
 * Nothing to take out leaves the season exactly as it was, which is what stops a
 * write and a rebuild firing on a thing the garden had already lost.
 *
 * @param current - The season as it stands.
 * @param removal - What the gardener took out.
 * @param today - Today, as the phone's own calendar states it.
 * @param answered - The jobs the gardener has already settled.
 * @returns The season to store.
 */
function withRemoved(
  current: WireSeededSeason,
  removal: Removal,
  today: string,
  answered: ReadonlySet<string>,
): WireSeededSeason {
  const left = withoutRemoved(current, removal);
  if (left === current || !forecastStillReaches(left, today)) return left;
  return removedSeason({
    wire: left,
    spaces: left.spaces,
    crops: new Map(Object.entries(left.crops)),
    forecast: left.forecast,
    today,
    answered,
  });
}

/**
 * The season with one change folded in, and the plan drawn on the garden that
 * change made.
 *
 * The two steps every write on this road takes, and the second is allowed not to
 * happen for the reason `withRemoved` states: what the gardener answered is a
 * fact about their garden and survives whatever else is true, while a rebuild
 * needs weather reaching forward from today. A season whose forecast has run out
 * therefore keeps the answer and keeps its old plan, and the next fresh forecast
 * rebuilds around it.
 *
 * A change that changed nothing hands the same season back, which is what stops
 * a write and a rebuild firing on an answer the garden already held.
 *
 * @param current - The season as it stands.
 * @param changed - The same season with the gardener's answer folded in.
 * @param today - Today, as the phone's own calendar states it.
 * @param rebuild - Which of the rebuilds in `season/replan.ts` this cause takes.
 * @returns The season to store.
 */
function rebuiltAround(
  current: WireSeededSeason,
  changed: WireSeededSeason,
  today: string,
  rebuild: (input: ReplanInput) => WireSeededSeason,
): WireSeededSeason {
  if (changed === current || !forecastStillReaches(changed, today)) return changed;
  return rebuild({
    wire: changed,
    spaces: changed.spaces,
    crops: new Map(Object.entries(changed.crops)),
    forecast: changed.forecast,
    today,
    answered: new Set<string>(),
  });
}
