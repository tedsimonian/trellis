import type {
  Container,
  ContainerDepthBand,
  ContainerLengthBand,
  GardenSpace,
  GreenhouseThermometer,
  GreenhouseVentilation,
  Planting,
  PlantingStatus,
  ReadinessMark,
  ShadeLevel,
  StageKey,
  SupplyKind,
} from '@trellis/domain';

/**
 * Everything about a garden the gardener already has that the account has not
 * heard yet, and how the app knows which of it that is.
 *
 * Every other write in this folder adds something: a garden, a bed, a plant.
 * These change a row that is already there. Three of them are answers the
 * gardener corrects: what they call a bed and what they call each thing in it
 * are given at setting up and corrected from the bed's own settings, and how
 * many plants stand in one group is added to on the `Add more` form a plant's
 * own screen opens; see `naming.ts` and `group.ts`. There was a fourth until 11
 * September 2026, which was what a bed is for, and it went with the row that
 * answered it; `add-planting.ts` carries the captain's ruling. Each is stored on
 * the device the moment it is pressed, and until
 * `0022_changing_a_bed_and_its_plants.sql` and
 * `0025_what_a_gardener_calls_a_bed.sql` none of them reached the account, so a
 * reinstall lost the lot.
 *
 * **A name is the one answer something else reads.** `link-space.ts` recognises
 * a garden written before the identities existed by four columns it argued
 * nothing in the app could change, and one of them is the space's own name. So
 * the record of what the account is known to call a bed is what that recognition
 * now fingerprints against, and `space-identity.ts` is where the two meet. See
 * the note there.
 *
 * A seed going into the ground is the third, and it arrived by a different road.
 * It is not something the gardener corrects: it is what answering a sowing job
 * Done means, derived from the append-only answer log by `season/sown.ts` and
 * folded into the season the moment the answer is given. All this module sees is
 * the planting standing `active` where it stood `planned`.
 *
 * A plant reaching its next stage is the sixth, and it came by that same road.
 * Every curated record gates its second stage on something only a person
 * standing in the garden can know, so the gardener answering a question about
 * the plant is the only event that can move one; `season/observed.ts` folds it
 * into the season and all this module sees is the stage the planting stands on.
 * See `0026_what_a_plant_looks_like.sql`.
 *
 * A job that only ever happens once being finished is the seventh, and it came
 * by that same road again. Driving a stake in changes nothing a rule reads, so
 * the record on the plant is the only thing that stops the card coming back
 * every seven days; `season/once.ts` folds it into the season and all this
 * module sees is the row it left on the planting. Until it reached the account a
 * stake settled on one handset was asked for again on the next and after a
 * reinstall, which is the same defect a supply mark had before
 * `0028_what_the_gardener_already_has.sql`. See
 * `0030_a_job_done_once_stays_done.sql`.
 *
 * **What the gardener did on the day is the eighth, and it is two answers.** The day a plant got water is what both watering rules hold the next
 * card back on, and how far a hardening-off run has come is what decides the
 * next day of it and the day the plants can go out. `season/watered.ts` and
 * `season/worked.ts` fold each into the season and all this module sees is what
 * they left on the planting. Until they reached the account a gardener who
 * reinstalled mid-season was asked to water everything on the first morning back
 * and to start a fortnight of hardening off again. See
 * `0031_what_the_gardener_did_on_the_day.sql`.
 *
 * **The day the shade over a bed is standing until is the last of them.** Shade
 * cloth goes up before a hot run and stays up until the heat breaks, so the
 * useful fact is how long it is up for rather than the day it went up, and
 * `ruleHeatProtect` reads it back before it raises another card.
 * `season/shaded.ts` folds the answer into the season and all this module sees
 * is the day it left on the planting. Until it reached the account a scheduled
 * pass asked the gardener to shade a bed they already shaded every morning of
 * the spell. See `0032_what_the_shade_is_standing_until.sql`.
 *
 * **A change is a value that moved, never a value that appeared.** A bed or a
 * plant the app has not seen before was written whole by the flow that added it,
 * which is `add_space` or `add_planting`, so restating its answers here would be
 * a second write of something the account already holds. That is the whole of
 * why `editsOwed` says nothing about a space or a planting the record below has
 * never held.
 *
 * **Where a seed went is the other answer that appears rather than moves.** A
 * plant of a crop that can be sown either way is written into the account with
 * nothing said about it, because nothing knew, and it gains the answer the
 * moment the gardener presses Done on one of its two sowing jobs. That is an
 * answer appearing on a row the account already holds, so `isKnownPlanting`
 * tells it apart from a plant the account has never been told about at all; see
 * `0024_how_a_planting_was_started.sql`.
 *
 * **A seed in the ground and the stage a plant stands on are the two answers
 * that are never taken as read**, and the reason is the sentence above. Every planting is written into the account
 * `planned`, whichever flow wrote it, because that is the status it carries at
 * the moment it is written. So the account holding one as `active` is something
 * only a send can establish, and `knownAfter` never seeds it from the garden.
 *
 * That costs one request per plant in the ground on each run that has never
 * sent one, which is each launch, and it is worth every one of them. What it
 * buys is that no answer is ever lost: a gardener who answers a sowing job with
 * no signal and then closes the app still has it in the append-only log and in
 * the season the app draws, and the next launch is what carries it to the
 * account rather than quietly deciding it has already been carried. The request
 * itself writes nothing where the account already holds the plant in the
 * ground, because `set_planting_sown` moves a `planned` planting and leaves any
 * other exactly as it is, and a run with no signal stops at the first one
 * rather than paying for the rest. It also heals a garden the two copies had
 * already drifted apart on, which every garden a phone answered before this
 * existed has.
 *
 * The stage pays the same price for the same reason, and one more besides. A
 * plant is written into the account standing on the stage it stood on when the
 * row was written, so the account's copy is right at that moment and says
 * nothing about what the gardener has seen since. Taking it as read would mean
 * a garden that came back after a reinstall put a fruiting tomato back on
 * `sown` and asked whether its shoots were up, which is the product forgetting
 * something the gardener told it. So the account holding a plant anywhere but
 * where it was written is something only a send can establish, and a plant that
 * has not moved costs one request that writes nothing;
 * `advance_planting_stage` answers a claim at or behind where the plant already
 * stands rather than refusing it.
 *
 * **What the account is known to hold is what was sent, not what was read.**
 * Nothing polls, and a change that could not be sent stays owed rather than
 * being marked as sent, so the next change to any answer carries it too.
 *
 * The identifiers here are the device's own throughout. Turning one into the row
 * the account holds is `identities.ts` and `space-identity.ts`, and it happens
 * in `publish-edit.ts` where the write is made.
 */

/**
 * The three terminal values, which are what an ending may write.
 *
 * `data/enums/planting_status.yaml` declares five values past `planned` and only
 * these three are endings. `overwintering` "generates protection tasks" and
 * `dormant` is "alive, above-ground growth gone", so both are plants that are
 * still there, both are declared for the post-v1 perennial pass, and neither is
 * something to tell the account a plant is over about.
 */
const TERMINAL_STATUSES: readonly PlantingStatus[] = ['harvested', 'failed', 'removed'];

/** One thing about a garden that has changed since the account last heard it. */
export type GardenEdit =
  | {
      readonly kind: 'name';
      /** The space it is about, by the identifier the device knows it by. */
      readonly spaceId: string;
      /** What the gardener calls it, trimmed, which is what the account is told. */
      readonly name: string;
    }
  | {
      readonly kind: 'label';
      /** The space that holds it, which is what names the row. */
      readonly spaceId: string;
      /** The container the name lives on, by the identifier the device knows it by. */
      readonly containerId: string;
      /** What the gardener calls it, trimmed. */
      readonly label: string;
    }
  | {
      readonly kind: 'filled';
      /** The space that holds it, which is what names the row. */
      readonly spaceId: string;
      /** The container the answer lives on, by the identifier the device knows it by. */
      readonly containerId: string;
      /** Whether it already holds its fill. */
      readonly filled: boolean;
    }
  | {
      readonly kind: 'count';
      /** The space the group stands in, which is what names the row. */
      readonly spaceId: string;
      /** The planting the count lives on, by the identifier the device knows it by. */
      readonly plantingId: string;
      readonly count: number;
    }
  | {
      readonly kind: 'moved';
      /** The space the plant stands in, which is what names the row. */
      readonly spaceId: string;
      /** The plant that moved, by the identifier the device knows it by. */
      readonly plantingId: string;
      /**
       * The container it now stands in, by the identifier the device knows it by.
       *
       * A container of the same space and never another one, which the account
       * checks for itself: `set_planting_container` finds the destination
       * through the space that already holds the plant, so a plant cannot be
       * moved into another bed by a request that names one.
       */
      readonly containerId: string;
    }
  | {
      readonly kind: 'cover';
      /** The space the plant stands in, which is what names the row. */
      readonly spaceId: string;
      /** The planting the answer lives on, by the identifier the device knows it by. */
      readonly plantingId: string;
      /** Whether it was raised under cover rather than sown where it grows. */
      readonly raisedUnderCover: boolean;
    }
  | {
      readonly kind: 'sown';
      /** The space the plant stands in, which is what names the row. */
      readonly spaceId: string;
      /** The planting that went in, by the identifier the device knows it by. */
      readonly plantingId: string;
      /**
       * The day the seed went in, as `YYYY-MM-DD`.
       *
       * The gardener's own answer and never the day they gave it, which is the
       * day `season/sown.ts` already put on the planting.
       */
      readonly on: string;
    }
  | {
      readonly kind: 'mark';
      /** The space the plant stands in, which is what names the row. */
      readonly spaceId: string;
      /** The plant the answer is about, by the identifier the device knows it by. */
      readonly plantingId: string;
      /** Which kind of thing the gardener answered about. */
      readonly supply: SupplyKind;
      /** What they said, which is what stands. */
      readonly mark: ReadinessMark;
    }
  | {
      readonly kind: 'jobDone';
      /** The space the plant stands in, which is what names the row. */
      readonly spaceId: string;
      /** The one plant the work was done to, and never a group. */
      readonly plantingId: string;
      /**
       * The template the answered card was written from, which the record is keyed on.
       *
       * The template and not the family, because that is the rule the schema
       * already keeps; `0030_a_job_done_once_stays_done.sql` says so in full.
       */
      readonly templateId: string;
      /**
       * The day the work happened, as `YYYY-MM-DD`.
       *
       * The gardener's own answer and never the day the request left, which is
       * the same day `season/once.ts` already folded into their own garden. A
       * job answered after its window has closed is asked which day the work
       * happened on; see `day/completion.ts`.
       */
      readonly on: string;
    }
  | {
      readonly kind: 'watered';
      /** The space the plant stands in, which is what names the row. */
      readonly spaceId: string;
      /** The one plant the card named, and never the whole bed it spoke for. */
      readonly plantingId: string;
      /**
       * The day the plant got water, as `YYYY-MM-DD`.
       *
       * The gardener's own answer and never the day the request left, which is
       * the same day `season/watered.ts` already folded into their own garden.
       * The latest day stands, because the field answers "how long has it been".
       *
       * One plant and not the group, because `lastWateredAcross` reads the day
       * back across every plant of one crop in one container. So the bed the
       * water went over is covered by the one row the card named, and a batch
       * sown into it a week later is covered without anything reaching forward.
       */
      readonly on: string;
    }
  | {
      readonly kind: 'hardened';
      /** The space the plant stands in, which is what names the row. */
      readonly spaceId: string;
      /** The one plant the run is about, and never a group. */
      readonly plantingId: string;
      /**
       * How many days of the run the gardener has confirmed, in all.
       *
       * The count that stands rather than a day to add on. The device folds the
       * whole answer log, so it knows the settled figure; sending an increment
       * would leave the account a day behind for the rest of the run the first
       * time one send did not land, with nothing able to notice.
       */
      readonly days: number;
      /**
       * The day the most recent of them was confirmed, as `YYYY-MM-DD`.
       *
       * Paired with the count, because a run that has begun and says no day
       * could count the same day twice. `plantingAfterHardeningDay` writes both
       * or neither, and the column pair says so.
       */
      readonly on: string;
    }
  | {
      readonly kind: 'shaded';
      /** The space the plant stands in, which is what names the row. */
      readonly spaceId: string;
      /** The one plant the card named, and never the whole bed under the cloth. */
      readonly plantingId: string;
      /**
       * The last day the shade is standing, as `YYYY-MM-DD`.
       *
       * An until rather than an on, and the one date sent from here that is
       * deliberately in the future: it is the answered card's own last usable
       * day, which is the last day the forecast had this crop above its onset.
       * The furthest day stands, because a spell already covered to Friday is
       * not uncovered by a later answer about a card that only reached
       * Wednesday.
       *
       * One plant and not the group, because `shadeStandingUntil` reads the day
       * back across every plant of one crop in one container. So the bed under
       * the cloth is covered by the one row the card named, and a batch sown
       * into it a week later is covered without anything reaching forward.
       */
      readonly until: string;
    }
  | {
      readonly kind: 'emptyHanded';
      /** The space the plant stands in, which is what names the row. */
      readonly spaceId: string;
      /** The plant the picking jobs named. */
      readonly plantingId: string;
      /**
       * How many picking jobs in a row were answered *I did not*.
       *
       * The settled figure and never a step, which is what
       * `set_planting_empty_handed_pickings` takes and the same rule the
       * hardening-off count keeps: the device folds its whole answer log into one
       * number, so a send that did not land leaves the account behind by nothing
       * once the next one does.
       *
       * It is the one figure on this road that really does go down as well as up.
       * A run is in a row, so a picking that found something puts it back to
       * nought, and a guard refusing that would leave a crop between flushes
       * counted as a crop that had stopped.
       */
      readonly run: number;
    }
  | {
      readonly kind: 'stillPicking';
      /** The space the plant stands in, which is what names the row. */
      readonly spaceId: string;
      /** The plant the gardener answered about. */
      readonly plantingId: string;
      /**
       * The day they said there was more to come, as `YYYY-MM-DD`.
       *
       * Forward only, because saying no has to mean something: it is what stops
       * the same question coming back off the crop's own published picking
       * period, and a phone that was out of signal must not be able to re-open a
       * question the gardener has already answered.
       */
      readonly on: string;
    }
  | {
      readonly kind: 'stage';
      /** The space the plant stands in, which is what names the row. */
      readonly spaceId: string;
      /** The plant that moved on, by the identifier the device knows it by. */
      readonly plantingId: string;
      /** The stage it is standing on now. */
      readonly stageKey: StageKey;
      /**
       * The day it reached that stage, as `YYYY-MM-DD`.
       *
       * The day the gardener looked, which is the day `season/observed.ts` put
       * on the planting, and the day every `elapsed_days` gate on the rest of
       * its spine counts from.
       */
      readonly on: string;
    }
  | {
      readonly kind: 'ended';
      /** The space the plant stood in, which is what names the row. */
      readonly spaceId: string;
      /** The plant that is over, by the identifier the device knows it by. */
      readonly plantingId: string;
      /** Which of the three terminal values it ended at. */
      readonly status: PlantingStatus;
      /** The day it ended, as `YYYY-MM-DD`. */
      readonly on: string;
    }
  | {
      readonly kind: 'resting';
      /** The bed it is about, by the identifier the device knows it by. */
      readonly spaceId: string;
      /**
       * The day it was rested, as `YYYY-MM-DD`, or null where it is being
       * tended again.
       *
       * Both directions on one edit, because they are one answer to one
       * question and the row on the space screen is one press either way.
       */
      readonly since: string | null;
    }
  | {
      readonly kind: 'containerResting';
      /** The bed it stands in, which is what names the row. */
      readonly spaceId: string;
      /** The container it is about, by the identifier the device knows it by. */
      readonly containerId: string;
      /**
       * The day it was rested, as `YYYY-MM-DD`, or null where it is being
       * tended again.
       *
       * Both directions on one edit, for the reason the bed's own answer takes
       * one: they are one answer to one question and the row on the container's
       * settings is one press either way.
       */
      readonly since: string | null;
    }
  | {
      readonly kind: 'restedWhileAway';
      /** The bed it is about, by the identifier the device knows it by. */
      readonly spaceId: string;
      /**
       * The day the product rested it, as `YYYY-MM-DD`.
       *
       * One direction only, which is where this parts from `resting` beside it:
       * this edit is the product saying it rested a bed itself, and the way back
       * out of that is the gardener answering, which is a `resting` edit. So
       * there is no "not rested by the product" to send, and the account clears
       * its own mark when `set_space_resting` runs.
       */
      readonly on: string;
    }
  | {
      readonly kind: 'restOffered';
      /** The bed it is about, by the identifier the device knows it by. */
      readonly spaceId: string;
      /** The day the offer was drawn, as `YYYY-MM-DD`. */
      readonly on: string;
    }
  | {
      readonly kind: 'stillTending';
      /** The bed it is about, by the identifier the device knows it by. */
      readonly spaceId: string;
      /** The day the gardener said so, as `YYYY-MM-DD`. */
      readonly on: string;
    }
  | {
      readonly kind: 'sun';
      /** The bed it is about, by the identifier the device knows it by. */
      readonly spaceId: string;
      /** How many hours of sun it gets, or undefined where nobody has watched it. */
      readonly hours: number | undefined;
      /** What the gardener called that, which is the word the figure came from. */
      readonly shade: ShadeLevel;
    }
  | {
      readonly kind: 'thermometer';
      /** The house it is about, by the identifier the device knows it by. */
      readonly spaceId: string;
      /** What is fitted in there to read the temperature with. */
      readonly thermometer: GreenhouseThermometer;
    }
  | {
      readonly kind: 'vents';
      /** The house it is about, by the identifier the device knows it by. */
      readonly spaceId: string;
      /** How it lets the heat out. */
      readonly ventilation: GreenhouseVentilation;
    }
  | {
      readonly kind: 'containerSize';
      /** The space that holds it, which is what names the row. */
      readonly spaceId: string;
      /** The container that changed size, by the identifier the device knows it by. */
      readonly containerId: string;
      /** How big it is, which is the three answers and the volume they make. */
      readonly size: ContainerSize;
    }
  | {
      readonly kind: 'containerCount';
      /** The space that holds them, which is what names the row. */
      readonly spaceId: string;
      /** The container group, by the identifier the device knows it by. */
      readonly containerId: string;
      /** How many real containers this one record stands for. */
      readonly quantity: number;
    };

/** The answers a garden states about itself, which a row is written whole with. */
export interface GardenAnswers {
  /**
   * What each space and each container was last known to be called.
   *
   * One record for both, keyed by the device's own identifier, because it is one
   * fact about two kinds of thing and those identifiers never collide. It is
   * also read by `space-identity.ts` for a second job, which the note at the top
   * of this file explains: it is the name the account still knows a bed by, and
   * a garden written before the identities existed is recognised by it.
   */
  readonly names: Readonly<Record<string, string>>;
  /**
   * Whether each container was last known to be already filled, where anything
   * knew.
   *
   * A row really is written whole with this one, so it belongs beside `covers`
   * rather than among the answers only a send can establish: `add_space` carries
   * the field for every container whose gardener was asked. An entry is absent
   * on a container written before the question existed, which is silence rather
   * than an answer.
   */
  readonly filled: Readonly<Record<string, boolean>>;
  /** How many plants each group was last known to hold. */
  readonly counts: Readonly<Record<string, number>>;
  /**
   * Which container each plant was last known to stand in.
   *
   * A row really is written whole with this one, so it belongs beside `counts`
   * rather than among the answers only a send can establish: every flow that
   * writes a planting names the container it goes into, because the column is
   * not nullable. So a plant the record has never held owes nothing, and a plant
   * it has held owes one send the day a card moves it.
   */
  readonly containers: Readonly<Record<string, string>>;
  /**
   * Where each plant was last known to have been started, where anything knew.
   *
   * A row really is written whole with this one, so it belongs here rather than
   * beside `sown` below: `add_planting` and `add_space` both carry it, for every
   * crop whose own record settles the route. The four crops that can be started
   * either way are written with nothing, which is why an entry can be absent on
   * a plant the account already holds.
   */
  readonly covers: Readonly<Record<string, boolean>>;
  /**
   * How much sun each bed was last known to get, as the figure and the word
   * together.
   *
   * The pair rather than either half, because onboarding asks one question and
   * writes both, and a bed holding a figure and a word that disagree is a bed
   * whose settings screen argues with itself. `set_space_sun` writes both for
   * the same reason.
   */
  readonly sun: Readonly<Record<string, SunAnswer>>;
  /** What each house was last known to have fitted to read the temperature. */
  readonly thermometers: Readonly<Record<string, GreenhouseThermometer>>;
  /** How each house was last known to let the heat out. */
  readonly vents: Readonly<Record<string, GreenhouseVentilation>>;
  /** How big each container was last known to be. */
  readonly containerSizes: Readonly<Record<string, ContainerSize>>;
  /** How many real containers each record was last known to stand for. */
  readonly containerCounts: Readonly<Record<string, number>>;
}

/** How much sun a bed gets, as the two halves of the one answer. */
export interface SunAnswer {
  /**
   * The figure, in hours, or undefined where nobody has watched the bed.
   *
   * Undefined is what `not_sure` writes, and it has to travel here as well as
   * anywhere else: a bed the account holds as unwatched and a bed it holds at
   * six hours are two different beds, so the ledger that decides what the
   * account still owes has to tell them apart.
   */
  readonly hours: number | undefined;
  /** The word the gardener chose, which is where the figure came from. */
  readonly shade: ShadeLevel;
}

/**
 * How big a container is, as the answers a size is made of.
 *
 * **Each side is a figure and the answer it came from.** The band is what the
 * gardener pressed and the figure is what the product plans with, and both
 * travel because a size that carried only the figure could not be corrected when
 * the derivation behind it moved; see `container-size.ts`. A band is null where
 * the figure beside it is the answer, which is what a garden described outside
 * the app states.
 *
 * The volume is derived from three of them and a gardener corrects the answers
 * rather than the derivation. A container whose own shape is not a box carries
 * null for both sides: a pot and a grow bag are asked how deep they are and
 * nothing else.
 */
export interface ContainerSize {
  /** How deep a plant can root in it, in centimetres. */
  readonly depthCm: number;
  /** The band that depth was answered as, or null where the figure is the answer. */
  readonly depthBand: ContainerDepthBand | null;
  /** How long one of them is in centimetres, or null where nobody was asked. */
  readonly lengthCm: number | null;
  /** The band that length was answered as, or null where it was not answered as one. */
  readonly lengthBand: ContainerLengthBand | null;
  /** How wide one of them is in centimetres, or null where nobody was asked. */
  readonly widthCm: number | null;
  /** The band that width was answered as, or null where it was not answered as one. */
  readonly widthBand: ContainerLengthBand | null;
  /** How much it holds in litres, or null where its own shape states none. */
  readonly volumeL: number | null;
}

/**
 * How big one container the gardener holds is.
 *
 * @param container - The container.
 * @returns Its size.
 */
export function sizeOfContainer(container: Container): ContainerSize {
  return {
    depthCm: container.depth_cm,
    depthBand: container.depth_band ?? null,
    lengthCm: container.length_cm ?? null,
    lengthBand: container.length_band ?? null,
    widthCm: container.width_cm ?? null,
    widthBand: container.width_band ?? null,
    volumeL: container.volume_l ?? null,
  };
}

/**
 * Every field of a size, as a total record over them.
 *
 * A `Record` keyed on `keyof ContainerSize` rather than a list of names,
 * because a list only proves that each name it holds is a field and never that
 * every field is named: an eighth answer added to `ContainerSize` and forgotten
 * here would compile, and the comparison below would call two sizes equal while
 * the gardener's own answer differed. The compiler counts a total record, which
 * is the shape every other exhaustive table in this product is written as.
 */
const EVERY_SIZE_FIELD: Readonly<Record<keyof ContainerSize, true>> = {
  depthCm: true,
  depthBand: true,
  lengthCm: true,
  lengthBand: true,
  widthCm: true,
  widthBand: true,
  volumeL: true,
};

/** Those fields as the names a comparison walks, derived rather than written twice. */
const SIZE_FIELDS: readonly (keyof ContainerSize)[] = Object.keys(
  EVERY_SIZE_FIELD,
) as (keyof ContainerSize)[];

/**
 * Whether two sizes are the same size.
 *
 * Swept rather than written out, because the answers a size carries grew from
 * four to seven on 12 September 2026 and a comparison written out by hand is one
 * a field can be added without. A band that moved with no figure behind it is
 * still a difference the account owes: it is what the gardener said.
 *
 * @param one - One size.
 * @param other - The other.
 * @returns True where every figure and every answer agrees.
 */
function sameSize(one: ContainerSize, other: ContainerSize): boolean {
  return SIZE_FIELDS.every((field) => one[field] === other[field]);
}

/**
 * What the account is known to hold about one bed being at rest.
 *
 * A pair rather than one day, because two fields on `garden_spaces` carry it and
 * the two really do come apart. `since` is the day it has been resting from, and
 * `whileAway` is the day the product rested it itself and has not been told what
 * the gardener came back to. A gardener answering "leave it resting" moves the
 * second and not the first, so a single day would leave that answer owing
 * nothing and the account marked as the product's for good; see the migration.
 */
export interface RestingAnswer {
  /** The day the account holds it as resting since, or null where it is tended. */
  readonly since: string | null;
  /** The day the product rested it, or null where the rest is the gardener's. */
  readonly whileAway: string | null;
}

/** What the account is known to hold, by the device's own identifiers. */
export interface PublishedAnswers extends GardenAnswers {
  /**
   * What each bed's rest is known to be in the account, where anything is known.
   *
   * Never taken from the garden, only from a send that landed, and an entry that
   * is absent means the account holds the bed as being tended: every bed is
   * written into the account tended, whichever flow wrote it, so nothing but a
   * send can put one down. A pair holding two nulls is stored rather than
   * absent once a bed has been started again, because that too is something a
   * send established.
   */
  readonly resting: Readonly<Record<string, RestingAnswer>>;
  /**
   * The same, for each thing in a bed rather than for the bed.
   *
   * Never taken from the garden, for the reason above: a container is written
   * into the account being tended whichever flow wrote it, so nothing but a send
   * can put one down.
   */
  readonly containerResting: Readonly<Record<string, string | null>>;
  /**
   * The day the offer to rest was last known to have been recorded on, for each
   * bed it was made about.
   *
   * Never taken from the garden, for the reason above, and forward only on both
   * sides: `record_rest_offer` refuses to move the day backwards.
   */
  readonly restOffered: Readonly<Record<string, string>>;
  /** The same, for the day the gardener last said they are still tending it. */
  readonly stillTending: Readonly<Record<string, string>>;
  /**
   * The day each plant is known to have gone into the ground, where one has.
   *
   * Never taken from the garden, only from a send that landed; see the note at
   * the top of this file.
   */
  readonly sown: Readonly<Record<string, string>>;
  /**
   * The stage each plant is known to be standing on in the account.
   *
   * Never taken from the garden, only from a send that landed; see the note at
   * the top of this file. An entry is the last stage the account was told, so a
   * plant that has moved twice since is owed one send that carries the head of
   * the two rather than both.
   */
  readonly stages: Readonly<Record<string, StageKey>>;
  /**
   * What the account is known to have been told the gardener owns, keyed on the
   * plant and the supply together.
   *
   * Never taken from the garden, only from a send that landed, for the reason
   * the two above are not: a planting is written into the account with nothing
   * said about any supply, whichever flow wrote it, so the account holding one
   * is something only a send can establish.
   */
  readonly marks: Readonly<Record<string, ReadinessMark>>;
  /**
   * The day each finished one-time job is known to have been recorded on, keyed
   * on the plant and the template together.
   *
   * Never taken from the garden, only from a send that landed, for the reason
   * the marks above are not: a planting is written into the account with nothing
   * said about any job, whichever flow wrote it, so the account holding one is
   * something only a send can establish.
   *
   * An entry is the end of the matter for that job. The first answer about a day
   * that has already happened is the true one, so nothing here is ever amended
   * and `set_job_done` refuses a second claim with `ON CONFLICT DO NOTHING`.
   */
  readonly jobsDone: Readonly<Record<string, string>>;
  /**
   * The day each plant is known to have last been watered, where anything knows.
   *
   * Never taken from the garden, only from a send that landed, for the reason
   * the marks above are not: a planting is written into the account watered on
   * no day, whichever flow wrote it, so the account holding a day is something
   * only a send can establish.
   *
   * The latest day stands rather than the first. Watering happens again, so a
   * later answer replaces an earlier one on both sides; see `withWatering` in
   * the domain and `set_planting_watered` in
   * `0031_what_the_gardener_did_on_the_day.sql`.
   */
  readonly watered: Readonly<Record<string, string>>;
  /**
   * How many days of its hardening-off run each plant is known to have done.
   *
   * Never taken from the garden, only from a send that landed, for the reason
   * the day above is not: every planting is written into the account with none
   * of the run done, whichever flow wrote it.
   *
   * The count and not the day, because the count is what the send carries and
   * what the account guards on. The two move together on the device, so a count
   * the account already holds owes no day either.
   */
  readonly hardened: Readonly<Record<string, number>>;
  /**
   * The day the shade over each plant is known to be standing until.
   *
   * Never taken from the garden, only from a send that landed, for the reason
   * the two above are not: a planting is written into the account with no shade
   * over it, whichever flow wrote it, so the account holding a day is something
   * only a send can establish.
   *
   * The furthest day stands rather than the first, which is `withShadeUp` in the
   * domain and `set_planting_shade_up` in
   * `0032_what_the_shade_is_standing_until.sql` keeping the one rule.
   */
  readonly shaded: Readonly<Record<string, string>>;
  /**
   * How many picking jobs in a row each plant is known to have been answered
   * *I did not* on.
   *
   * Never taken from the garden, only from a send that landed, for the reason
   * the days above are not: every planting is written into the account with no
   * trips out counted, whichever flow wrote it.
   *
   * The settled figure stands, in both directions. See `withEmptyHandedRun` in
   * the domain and `set_planting_empty_handed_pickings` in
   * `0038_when_a_crop_is_finished.sql`.
   */
  readonly emptyHanded: Readonly<Record<string, number>>;
  /**
   * The day each plant is known to have last been said to have more to come.
   *
   * Never taken from the garden, only from a send that landed, for the same
   * reason. The furthest day stands, which is `withMorePickingToCome` in the
   * domain and `set_planting_still_picking` keeping one rule.
   */
  readonly stillPicking: Readonly<Record<string, string>>;
  /**
   * Which of the three terminal values each plant is known to have ended at.
   *
   * Never taken from the garden, only from a send that landed, for the reason
   * `sown` and `stages` are not: every planting is written into the account
   * `planned` whichever flow wrote it, so the account holding one as over is
   * something only a send can establish.
   *
   * An ending is never amended, so an entry here is the end of the matter: the
   * plant owes nothing further and `end_planting` answers a second claim as a
   * repeat rather than rewriting the first.
   */
  readonly endings: Readonly<Record<string, PlantingStatus>>;
}

/**
 * The key one mark is recorded under, which is the plant and the supply.
 *
 * A plant carries an answer per kind of supply, so a key of the plant alone
 * would let saying the pot is here be read as saying the seed is. That was the
 * exact shape of the store this replaced.
 *
 * @param plantingId - The plant.
 * @param supply - The kind of thing.
 * @returns The key.
 */
function markKey(plantingId: string, supply: SupplyKind): string {
  return `${plantingId}:${supply}`;
}

/**
 * The key one finished job is recorded under, which is the plant and the template.
 *
 * A plant carries an answer per job, so a key of the plant alone would let a
 * stake going in be read as a thinning already done. It is the template rather
 * than the family for the reason the record itself is: `tasks` stores a template
 * and `familyOf` derives the family from it.
 *
 * @param plantingId - The plant.
 * @param templateId - The template the answered card was written from.
 * @returns The key.
 */
function jobDoneKey(plantingId: string, templateId: string): string {
  return `${plantingId}:${templateId}`;
}

/** Nothing known, which is what a run that has never seen the garden starts with. */
export const NOTHING_PUBLISHED: PublishedAnswers = {
  names: {},
  filled: {},
  counts: {},
  containers: {},
  covers: {},
  sun: {},
  thermometers: {},
  vents: {},
  containerSizes: {},
  containerCounts: {},
  resting: {},
  containerResting: {},
  restOffered: {},
  stillTending: {},
  sown: {},
  stages: {},
  marks: {},
  jobsDone: {},
  watered: {},
  hardened: {},
  shaded: {},
  emptyHanded: {},
  stillPicking: {},
  endings: {},
};

/**
 * Every answer the garden states about itself.
 *
 * @param spaces - The garden, as the device's own copy holds it.
 * @returns The answers.
 */
export function answersIn(spaces: readonly GardenSpace[]): GardenAnswers {
  return {
    names: Object.fromEntries(
      spaces.flatMap((space) => [
        [space.id, space.name] as const,
        ...space.containers.map((container) => [container.id, container.label] as const),
      ]),
    ),
    filled: Object.fromEntries(
      spaces.flatMap((space) =>
        space.containers.flatMap((container) =>
          container.already_filled === undefined
            ? []
            : [[container.id, container.already_filled] as const],
        ),
      ),
    ),
    counts: Object.fromEntries(
      spaces.flatMap((space) =>
        space.plantings.map((planting) => [planting.id, planting.quantity] as const),
      ),
    ),
    containers: Object.fromEntries(
      spaces.flatMap((space) =>
        space.plantings.map((planting) => [planting.id, planting.container_id] as const),
      ),
    ),
    covers: Object.fromEntries(
      spaces.flatMap((space) =>
        space.plantings.flatMap((planting) =>
          planting.raised_under_cover === undefined
            ? []
            : [[planting.id, planting.raised_under_cover] as const],
        ),
      ),
    ),
    sun: Object.fromEntries(
      spaces.map(
        (space) =>
          [space.id, { hours: space.sun_hours_estimate, shade: space.shade_level }] as const,
      ),
    ),
    thermometers: Object.fromEntries(
      spaces.flatMap((space) =>
        space.greenhouse === undefined ? [] : [[space.id, space.greenhouse.thermometer] as const],
      ),
    ),
    vents: Object.fromEntries(
      spaces.flatMap((space) =>
        space.greenhouse === undefined ? [] : [[space.id, space.greenhouse.ventilation] as const],
      ),
    ),
    containerSizes: Object.fromEntries(
      spaces.flatMap((space) =>
        space.containers.map((container) => [container.id, sizeOfContainer(container)] as const),
      ),
    ),
    containerCounts: Object.fromEntries(
      spaces.flatMap((space) =>
        space.containers.map((container) => [container.id, container.quantity] as const),
      ),
    ),
  };
}

/**
 * Whether the account has ever been told about this plant.
 *
 * Read off `counts`, which carries an entry for every planting a garden holds,
 * so it is the record of which plants the account has seen rather than of one
 * answer about them. Nothing else can stand in for it: an answer that appears
 * where there was none looks exactly like a plant nobody has told the account
 * about.
 *
 * @param known - What the account is known to hold.
 * @param plantingId - The plant, by the identifier the device knows it by.
 * @returns Whether it has been written.
 */
function isKnownPlanting(known: PublishedAnswers, plantingId: string): boolean {
  return known.counts[plantingId] !== undefined;
}

/**
 * The name this space owes the account, or nothing.
 *
 * A bed the record has never held was written whole by the flow that added it,
 * so restating its name here would be a second write of something the account
 * already carries.
 *
 * @param space - The space.
 * @param known - What the account is known to hold.
 * @returns The edit, or null.
 */
function nameOwed(space: GardenSpace, known: PublishedAnswers): GardenEdit | null {
  const held = known.names[space.id];
  if (held === undefined || held === space.name) return null;
  return { kind: 'name', spaceId: space.id, name: space.name };
}

/**
 * The name one container owes the account, or nothing.
 *
 * @param space - The space that holds it, which is what names the row.
 * @param container - The container.
 * @param known - What the account is known to hold.
 * @returns The edit, or null.
 */
function labelOwed(
  space: GardenSpace,
  container: Container,
  known: PublishedAnswers,
): GardenEdit | null {
  const held = known.names[container.id];
  if (held === undefined || held === container.label) return null;
  return { kind: 'label', spaceId: space.id, containerId: container.id, label: container.label };
}

/**
 * Whether one container is filled, where the account has not heard the answer
 * that stands.
 *
 * Two refusals, and each has a reason of its own. A container the record has
 * never held was written whole by the flow that added it, so restating its
 * answer here would be a second write of something the account
 * already carries. And a container the gardener has never been asked
 * about owes nothing at all: silence is not an answer, and sending one would be
 * the app deciding on their behalf.
 *
 * @param space - The space that holds it, which is what names the row.
 * @param container - The container.
 * @param known - What the account is known to hold.
 * @returns The edit, or null.
 */
function filledOwed(
  space: GardenSpace,
  container: Container,
  known: PublishedAnswers,
): GardenEdit | null {
  const answer = container.already_filled;
  if (answer === undefined) return null;
  const held = known.filled[container.id];
  if (held === answer) return null;
  // Unseen is a container that has just appeared, which was written whole. It is
  // told apart from unanswered by the names record, which carries an entry for
  // every container the account has been told about.
  if (known.names[container.id] === undefined) return null;
  return { kind: 'filled', spaceId: space.id, containerId: container.id, filled: answer };
}

/**
 * The count this group owes the account, or nothing.
 *
 * @param space - The space it stands in.
 * @param planting - The group, which is the record the count lives on.
 * @param known - What the account is known to hold.
 * @returns The edit, or null.
 */
function countOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedAnswers,
): GardenEdit | null {
  const held = known.counts[planting.id];
  if (held === undefined || held === planting.quantity) return null;
  return {
    kind: 'count',
    spaceId: space.id,
    plantingId: planting.id,
    count: planting.quantity,
  };
}

/**
 * The container this plant owes the account, or nothing.
 *
 * The same refusal `countOwed` makes, and for the same reason: a plant the
 * record has never held was written whole by the flow that added it, and every
 * one of those names the container the plant goes into.
 *
 * @param space - The space it stands in.
 * @param planting - The plant.
 * @param known - What the account is known to hold.
 * @returns The edit, or null.
 */
function movedOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedAnswers,
): GardenEdit | null {
  const held = known.containers[planting.id];
  if (held === undefined || held === planting.container_id) return null;
  return {
    kind: 'moved',
    spaceId: space.id,
    plantingId: planting.id,
    containerId: planting.container_id,
  };
}

/**
 * The seed in the ground this plant owes the account, or nothing.
 *
 * A planting the account has never been told about is owed, unlike the two
 * answers above: `active` is never the status a planting is written with, so
 * nothing but a send can put it there. See the note at the top of this file.
 *
 * A planting still standing `planned` owes nothing, and neither does one whose
 * day the account already holds.
 *
 * @param space - The space it stands in.
 * @param planting - The plant.
 * @param known - What the account is known to hold.
 * @returns The edit, or null.
 */
function sownOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedAnswers,
): GardenEdit | null {
  // A plant nobody has started, rather than a plant that is not growing right
  // now. A finished plant went into the ground on a real day and the account
  // needs that day for two reasons: it is true, and `end_planting` refuses a
  // plant the account still holds as only chosen, so the seed has to land before
  // the ending can.
  if (planting.status === 'planned' || planting.started_on === undefined) return null;
  if (known.sown[planting.id] !== undefined) return null;
  return { kind: 'sown', spaceId: space.id, plantingId: planting.id, on: planting.started_on };
}

/**
 * The stage this plant owes the account, or nothing.
 *
 * A plant that is not in the ground owes nothing, because it has not reached
 * anything and `advance_planting_stage` refuses a claim about one. Nor does a
 * plant already standing where the account was last told it stands.
 *
 * Everything else is owed, including a plant that has never moved off the stage
 * it was written on. That costs one request that writes nothing and it buys the
 * thing the note at the top of this file is about: the account holding a plant
 * anywhere is something a send said rather than something this file assumed.
 *
 * @param space - The space it stands in.
 * @param planting - The plant.
 * @param known - What the account is known to hold.
 * @returns The edit, or null.
 */
function stageOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedAnswers,
): GardenEdit | null {
  if (planting.status !== 'active') return null;
  if (known.stages[planting.id] === planting.current_stage_key) return null;
  return {
    kind: 'stage',
    spaceId: space.id,
    plantingId: planting.id,
    stageKey: planting.current_stage_key,
    on: planting.stage_entered_on,
  };
}

/**
 * Where this plant was started, if the account has not heard it yet.
 *
 * A plant the account has never been told about owes nothing, because it was
 * written whole by the flow that added it and carries whatever was known then.
 * A plant it already holds is the other case: a crop that can be sown either way
 * is written with nothing, and the answer appears when the gardener presses Done
 * on one of its two sowing jobs. That is what puts the tray back on the
 * windowsill after a reinstall instead of out in the frost.
 *
 * @param space - The space it stands in.
 * @param planting - The plant, which is the record the answer lives on.
 * @param known - What the account is known to hold.
 * @returns The edit, or null.
 */
function coverOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedAnswers,
): GardenEdit | null {
  if (!isKnownPlanting(known, planting.id)) return null;
  const answer = planting.raised_under_cover;
  if (answer === undefined || known.covers[planting.id] === answer) return null;
  return { kind: 'cover', spaceId: space.id, plantingId: planting.id, raisedUnderCover: answer };
}

/**
 * Whatever this plant owes the account about what the gardener already has.
 *
 * One per supply the plant carries an answer for, and none for a plant nobody
 * has said anything about, which is every plant until the gardener marks one off
 * or answers the job asking them to get it.
 *
 * Never taken as read from the garden, for the reason a seed in the ground is
 * not: a planting is written into the account with nothing said about any
 * supply, so the account holding a mark is something only a send establishes.
 * That costs one request per answer on the first run that has never sent one,
 * and it buys the thing this whole road is for: a gardener who marks a seed job
 * off with no signal still has the answer in their garden, and the next launch
 * carries it rather than quietly deciding it has already been carried.
 *
 * @param space - The space it stands in.
 * @param planting - The plant, which is the record the answers live on.
 * @param known - What the account is known to hold.
 * @returns The edits, or nothing.
 */
function marksOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedAnswers,
): readonly (GardenEdit | null)[] {
  return planting.supply_marks.map((row) =>
    known.marks[markKey(planting.id, row.supply)] === row.mark
      ? null
      : {
          kind: 'mark' as const,
          spaceId: space.id,
          plantingId: planting.id,
          supply: row.supply,
          mark: row.mark,
        },
  );
}

/**
 * Whatever this plant owes the account about a job that only ever happens once.
 *
 * One per job the plant records as finished, and none for a plant nothing has
 * been done to, which is every plant until the gardener answers a staking or a
 * thinning card Done. `season/once.ts` is what puts the record on the plant.
 *
 * Never taken as read from the garden, for the reason a supply mark is not: a
 * planting is written into the account with nothing said about any job, so the
 * account holding one is something only a send establishes.
 *
 * An entry the account already holds owes nothing further, whatever day it
 * carries. The first answer about a day that has already happened is the true
 * one, so there is no second send here to correct a first: `withJobDone` in the
 * domain hands the same planting back and `set_job_done` does nothing.
 *
 * @param space - The space it stands in.
 * @param planting - The plant, which is the record the answers live on.
 * @param known - What the account is known to hold.
 * @returns The edits, or nothing.
 */
function jobsDoneOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedAnswers,
): readonly (GardenEdit | null)[] {
  return planting.jobs_done.map((row) =>
    known.jobsDone[jobDoneKey(planting.id, row.template_id)] !== undefined
      ? null
      : {
          kind: 'jobDone' as const,
          spaceId: space.id,
          plantingId: planting.id,
          templateId: row.template_id,
          on: row.on,
        },
  );
}

/**
 * The day this plant was last watered, where the account has not heard it.
 *
 * Nothing for a plant that has never been watered, which is every plant until
 * the gardener answers a watering card Done. `season/watered.ts` is what puts
 * the day on the plant.
 *
 * Never taken as read from the garden, for the reason a supply mark is not: a
 * planting is written into the account watered on no day, so the account holding
 * one is something only a send establishes.
 *
 * The day the account already holds owes nothing further, and any other day is
 * owed. The device only ever moves this forward, so "any other day" is always a
 * later one; `set_planting_watered` refuses an earlier one anyway.
 *
 * @param space - The space it stands in.
 * @param planting - The plant, which is the record the answer lives on.
 * @param known - What the account is known to hold.
 * @returns The edit, or null.
 */
function wateredOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedAnswers,
): GardenEdit | null {
  const on = planting.last_watered_on;
  if (on === undefined || known.watered[planting.id] === on) return null;
  return { kind: 'watered', spaceId: space.id, plantingId: planting.id, on };
}

/**
 * How far this plant's hardening-off run has got, where the account is behind.
 *
 * Nothing for a run that has not begun, which is every plant until the gardener
 * answers the first day of it. `season/worked.ts` is what counts a day onto the
 * plant, through `plantingAfterHardeningDay`.
 *
 * The count is what is compared, because the count is what the send carries and
 * what the account guards on. A plant carrying a count and no day is a pair the
 * domain cannot write and the column pair refuses, so it is owed nothing rather
 * than sent half an answer.
 *
 * @param space - The space it stands in.
 * @param planting - The plant, which is the record the run lives on.
 * @param known - What the account is known to hold.
 * @returns The edit, or null.
 */
function hardeningOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedAnswers,
): GardenEdit | null {
  const days = planting.hardening_off_days_done;
  const on = planting.last_hardened_off_on;
  if (days === 0 || on === undefined) return null;
  if (known.hardened[planting.id] === days) return null;
  return { kind: 'hardened', spaceId: space.id, plantingId: planting.id, days, on };
}

/**
 * The day the shade over this plant is standing until, where the account is behind.
 *
 * Nothing for a plant with no shade over it, which is every plant until the
 * gardener answers a cover card Done. `season/shaded.ts` is what puts the day on
 * the plant, off the card's own last usable day.
 *
 * Never taken as read from the garden, for the reason a supply mark is not: a
 * planting is written into the account with no shade over it, so the account
 * holding a day is something only a send establishes.
 *
 * The day the account already holds owes nothing further, and any other day is
 * owed. The device only ever moves this forward, so "any other day" is always a
 * further one; `set_planting_shade_up` refuses a nearer one anyway.
 *
 * @param space - The space it stands in.
 * @param planting - The plant the card named, which is where the day lives.
 * @param known - What the account is known to hold.
 * @returns The edit, or null.
 */
function shadedOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedAnswers,
): GardenEdit | null {
  const until = planting.shade_up_until;
  if (until === undefined || known.shaded[planting.id] === until) return null;
  return { kind: 'shaded', spaceId: space.id, plantingId: planting.id, until };
}

/**
 * The run of empty-handed pickings this plant owes the account, or nothing.
 *
 * Never taken as read from the garden, for the reason a shade day is not: every
 * planting is written into the account with no trips out counted, so the account
 * holding a figure is something only a send establishes.
 *
 * Nought is owed as readily as three, and that is the point: a picking that
 * found something is what ends a run, and an account left holding the old figure
 * would go on asking whether a crop that is still producing is finished.
 *
 * @param space - The space it stands in.
 * @param planting - The plant the picking jobs named.
 * @param known - What the account is known to hold.
 * @returns The edit, or null.
 */
function emptyHandedOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedAnswers,
): GardenEdit | null {
  const run = planting.empty_handed_pickings;
  const held = known.emptyHanded[planting.id];
  // Nought on a plant the account has never been told about owes nothing, because
  // that is the figure every planting is written with. Anything else is owed.
  if (held === undefined ? run === 0 : held === run) return null;
  return { kind: 'emptyHanded', spaceId: space.id, plantingId: planting.id, run };
}

/**
 * The day the gardener said there was more to come, or nothing.
 *
 * The same shape as `shadedOwed` above, and forward only for the same reason:
 * the device only ever moves this on, so any day the account does not hold is a
 * later one, and `set_planting_still_picking` refuses a nearer one anyway.
 *
 * @param space - The space it stands in.
 * @param planting - The plant the gardener answered about.
 * @param known - What the account is known to hold.
 * @returns The edit, or null.
 */
function stillPickingOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedAnswers,
): GardenEdit | null {
  const on = planting.still_picking_said_on;
  if (on === undefined || known.stillPicking[planting.id] === on) return null;
  return { kind: 'stillPicking', spaceId: space.id, plantingId: planting.id, on };
}

/**
 * The ending this plant owes the account, or nothing.
 *
 * Only a plant that is really over, which is one of the three terminal values
 * `data/enums/planting_status.yaml` declares. `overwintering` and `dormant` are
 * alive and are not endings; `0029_a_planting_can_end.sql` refuses either.
 *
 * A plant the account already holds as over owes nothing, because an ending is
 * never amended: the first answer was the one made while the gardener was
 * standing over the plant.
 *
 * @param space - The space it stands in.
 * @param planting - The plant.
 * @param known - What the account is known to hold.
 * @returns The edit, or null.
 */
function endedOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedAnswers,
): GardenEdit | null {
  if (!TERMINAL_STATUSES.includes(planting.status)) return null;
  if (known.endings[planting.id] !== undefined) return null;
  return {
    kind: 'ended',
    spaceId: space.id,
    plantingId: planting.id,
    status: planting.status,
    on: planting.stage_entered_on,
  };
}

/**
 * What one plant owes: the seed going in, where it went, how far it has got,
 * the count, what the gardener already has, each job that is finished for good,
 * the day it was last watered, how far its hardening-off run has come, and how
 * long the shade over it is standing.
 *
 * The seed first, because it is the thing that happened; where it went beside
 * it, because the same answer establishes both; the stage after them, because
 * the account refuses a stage on a plant it still holds as only chosen, so the
 * seed has to land first; and the count after that, because it is a correction
 * to a plant that is already there. What the gardener did on the day comes last
 * of the answers about a living plant, because each of the three is something
 * they did to a plant already standing where the four above say it is. Answers about
 * one plant reach the account in the order they are listed here, and the order
 * they are listed in is the order they happened in.
 *
 * @param space - The space it stands in.
 * @param planting - The plant.
 * @param known - What the account is known to hold.
 * @returns The edits, or nothing.
 */
function plantOwes(
  space: GardenSpace,
  planting: Planting,
  known: PublishedAnswers,
): readonly (GardenEdit | null)[] {
  return [
    sownOwed(space, planting, known),
    coverOwed(space, planting, known),
    stageOwed(space, planting, known),
    countOwed(space, planting, known),
    // Where it is standing, beside the count and for the same reason: both are
    // corrections to a plant the account already holds rather than news about
    // one. It comes after the count because a card that moves a plant is
    // answered about a plant that is already there, and before what the
    // gardener did on the day because those three are things done to a plant
    // standing where this says it is.
    movedOwed(space, planting, known),
    ...marksOwed(space, planting, known),
    ...jobsDoneOwed(space, planting, known),
    wateredOwed(space, planting, known),
    hardeningOwed(space, planting, known),
    shadedOwed(space, planting, known),
    // What the gardener said about picking it, ahead of the ending because the
    // ending is what one of those answers produced: a run of trips out with
    // nothing to pick is what raised the question, and the day they said there
    // was more to come is what silenced it. Both are true of a plant that has
    // finished as much as of one still producing.
    emptyHandedOwed(space, planting, known),
    stillPickingOwed(space, planting, known),
    // Last of all, because it is the last thing that happened to the plant and
    // because the account refuses an ending on a plant it still holds as only
    // chosen. Everything above it is true of a plant that has finished as much
    // as of one still growing, so the whole of its history lands before the end
    // of it does.
    endedOwed(space, planting, known),
  ];
}

/**
 * How much sun this bed owes the account, or nothing.
 *
 * Both halves are compared, because both are written by the one call and a bed
 * whose word moved without its figure is still a bed the account has wrong.
 *
 * @param space - The space.
 * @param known - What the account is known to hold.
 * @returns The edit, or null.
 */
function sunOwed(space: GardenSpace, known: PublishedAnswers): GardenEdit | null {
  const held = known.sun[space.id];
  if (held === undefined) return null;
  if (held.hours === space.sun_hours_estimate && held.shade === space.shade_level) return null;
  return {
    kind: 'sun',
    spaceId: space.id,
    hours: space.sun_hours_estimate,
    shade: space.shade_level,
  };
}

/**
 * What the gardener has fitted in this house, or nothing.
 *
 * Two edits rather than one, because a thermometer and a set of vents really are
 * two pieces of hardware fitted on two different days, and the two setters that
 * take them are separate for the same reason.
 *
 * @param space - The space.
 * @param known - What the account is known to hold.
 * @returns The edits, or nothing.
 */
function fittingsOwed(space: GardenSpace, known: PublishedAnswers): readonly (GardenEdit | null)[] {
  const glass = space.greenhouse;
  if (glass === undefined) return [];
  const thermometer = known.thermometers[space.id];
  const vents = known.vents[space.id];
  return [
    thermometer === undefined || thermometer === glass.thermometer
      ? null
      : { kind: 'thermometer', spaceId: space.id, thermometer: glass.thermometer },
    vents === undefined || vents === glass.ventilation
      ? null
      : { kind: 'vents', spaceId: space.id, ventilation: glass.ventilation },
  ];
}

/**
 * What this container owes the account about its own size and count.
 *
 * The same refusal every answer written whole makes: a container the record has
 * never held was written by the flow that added it, so restating either figure
 * would be a second write of something the account already carries.
 *
 * @param space - The space that holds it.
 * @param container - The container.
 * @param known - What the account is known to hold.
 * @returns The edits, or nothing.
 */
function containerOwes(
  space: GardenSpace,
  container: Container,
  known: PublishedAnswers,
): readonly (GardenEdit | null)[] {
  const known_size = known.containerSizes[container.id];
  const count = known.containerCounts[container.id];
  const size = sizeOfContainer(container);
  return [
    known_size === undefined || sameSize(known_size, size)
      ? null
      : { kind: 'containerSize', spaceId: space.id, containerId: container.id, size },
    count === undefined || count === container.quantity
      ? null
      : {
          kind: 'containerCount',
          spaceId: space.id,
          containerId: container.id,
          quantity: container.quantity,
        },
  ];
}

/**
 * The pair of dates on a bed, as the record states them.
 *
 * Both are stated as null rather than left absent, because that is what the
 * record holds for a bed nobody has rested, and the two answers have to be
 * comparable before either can be said to be owed.
 *
 * @param space - The space.
 * @returns The pair.
 */
function restingAnswerOf(space: GardenSpace): RestingAnswer {
  return {
    since: space.resting_since ?? null,
    whileAway: space.rested_while_away_on ?? null,
  };
}

/**
 * What the account holds for a bed no send has said anything about.
 *
 * Every flow that writes a bed writes it being tended, so an entry the record
 * does not hold is the account holding it that way rather than the account
 * holding nothing. Stated as a value so the comparison below has two answers of
 * one shape to put side by side, which is the same `?? null` this function
 * replaced, one field wider.
 */
const ACCOUNT_HOLDS_IT_TENDED: RestingAnswer = { since: null, whileAway: null };

/**
 * Whether the account already holds this answer about a bed at rest.
 *
 * @param held - What the account is known to hold, or undefined for nothing.
 * @param answer - What the bed says now.
 * @returns Whether the two agree.
 */
function restingIsPublished(held: RestingAnswer | undefined, answer: RestingAnswer): boolean {
  const account = held ?? ACCOUNT_HOLDS_IT_TENDED;
  return account.since === answer.since && account.whileAway === answer.whileAway;
}

/**
 * Whether this bed is resting, where the account has that wrong.
 *
 * **Which of two calls it owes is read off the bed rather than passed in**,
 * which is the device's half of the rule the migration keeps with two write
 * doors: who rested a bed is a property of the write path, so a bed carrying the
 * product's own mark is sent through `record_rest_while_away` and one carrying
 * none through `set_space_resting`, which clears that mark as it writes. There
 * is no way for the device to claim the product rested a bed the gardener
 * rested, or the reverse.
 *
 * @param space - The space.
 * @param known - What the account is known to hold.
 * @returns The edit, or null.
 */
function restingOwed(space: GardenSpace, known: PublishedAnswers): GardenEdit | null {
  const answer = restingAnswerOf(space);
  if (restingIsPublished(known.resting[space.id], answer)) return null;
  return answer.whileAway === null
    ? { kind: 'resting', spaceId: space.id, since: answer.since }
    : { kind: 'restedWhileAway', spaceId: space.id, on: answer.whileAway };
}

/**
 * Whether this thing in a bed is resting, where the account has that wrong.
 *
 * The same rule `restingOwed` keeps one level up, and for the same reason: every
 * flow that writes a container writes it being tended, so an entry the record
 * does not hold is the account holding it that way.
 *
 * @param space - The space that holds it.
 * @param container - The container.
 * @param known - What the account is known to hold.
 * @returns The edit, or null.
 */
function containerRestingOwed(
  space: GardenSpace,
  container: Container,
  known: PublishedAnswers,
): GardenEdit | null {
  const since = container.resting_since ?? null;
  const held = known.containerResting[container.id] ?? null;
  if (held === since) return null;
  return { kind: 'containerResting', spaceId: space.id, containerId: container.id, since };
}

/**
 * The two dates the offer to rest keeps, where the account has either behind.
 *
 * Both move one way, so an account already holding the same day or a later one
 * is owed nothing.
 *
 * @param space - The space.
 * @param known - What the account is known to hold.
 * @returns The edits, or nothing.
 */
function offerDatesOwed(
  space: GardenSpace,
  known: PublishedAnswers,
): readonly (GardenEdit | null)[] {
  const offered = space.rest_offered_on;
  const tending = space.still_tending_said_on;
  const heldOffer = known.restOffered[space.id];
  const heldTending = known.stillTending[space.id];
  return [
    offered === undefined || (heldOffer !== undefined && heldOffer >= offered)
      ? null
      : { kind: 'restOffered', spaceId: space.id, on: offered },
    tending === undefined || (heldTending !== undefined && heldTending >= tending)
      ? null
      : { kind: 'stillTending', spaceId: space.id, on: tending },
  ];
}

/**
 * Whichever of them a space owes, in the order a garden is read in.
 *
 * What the gardener calls the bed first, then what they call each thing in it,
 * then what stands around the bed, then the plants. The two names lead because
 * they are the gardener's own words about the thing itself rather than an answer
 * about what happens in it, and because naming the bed is what the account has
 * to be told before anything else on it can be recognised again; see `nameOwed`
 * and `space-identity.ts`.
 */
function owedBy(space: GardenSpace, known: PublishedAnswers): readonly (GardenEdit | null)[] {
  return [
    nameOwed(space, known),
    ...space.containers.flatMap((one) => [
      labelOwed(space, one, known),
      filledOwed(space, one, known),
      ...containerOwes(space, one, known),
      // Last of the four a container owes, because resting it is an answer about
      // the whole of it and the three above are answers about what it is. It is
      // the same order the bed's own answers are read in one level up.
      containerRestingOwed(space, one, known),
    ]),
    sunOwed(space, known),
    ...fittingsOwed(space, known),
    ...space.plantings.flatMap((one) => plantOwes(space, one, known)),
    // Last of all, because resting a bed is an answer about the whole of it and
    // everything above is an answer about something inside it. The two dates the
    // offer keeps go with it for the same reason.
    restingOwed(space, known),
    ...offerDatesOwed(space, known),
  ];
}

/**
 * Every answer that has moved since the account last heard it.
 *
 * @param spaces - The garden, as the device's own copy holds it.
 * @param known - What the account is known to hold.
 * @returns The edits, in the order the garden is read in.
 */
export function editsOwed(
  spaces: readonly GardenSpace[],
  known: PublishedAnswers,
): readonly GardenEdit[] {
  return spaces
    .flatMap((space) => owedBy(space, known))
    .flatMap((edit) => (edit === null ? [] : [edit]));
}

/**
 * How one kind of landed answer is written into the record.
 *
 * @typeParam K - The kind of edit this write is for.
 */
type Recorded<K extends GardenEdit['kind']> = (
  known: PublishedAnswers,
  edit: Extract<GardenEdit, { kind: K }>,
) => PublishedAnswers;

/**
 * Where each kind of landed answer goes.
 *
 * One short write per kind, each the same sentence with three words changed, so
 * they are a table rather than a switch with an arm for every one of them. The
 * mapped key is what keeps it exhaustive: a new kind of edit with no entry here fails to compile,
 * which is the job the switch's own exhaustive return was doing.
 */
const RECORDED_BY_KIND: { readonly [K in GardenEdit['kind']]: Recorded<K> } = {
  name: (known, edit) => ({ ...known, names: { ...known.names, [edit.spaceId]: edit.name } }),
  label: (known, edit) => ({ ...known, names: { ...known.names, [edit.containerId]: edit.label } }),
  filled: (known, edit) => ({
    ...known,
    filled: { ...known.filled, [edit.containerId]: edit.filled },
  }),
  count: (known, edit) => ({
    ...known,
    counts: { ...known.counts, [edit.plantingId]: edit.count },
  }),
  moved: (known, edit) => ({
    ...known,
    containers: { ...known.containers, [edit.plantingId]: edit.containerId },
  }),
  cover: (known, edit) => ({
    ...known,
    covers: { ...known.covers, [edit.plantingId]: edit.raisedUnderCover },
  }),
  sown: (known, edit) => ({ ...known, sown: { ...known.sown, [edit.plantingId]: edit.on } }),
  stage: (known, edit) => ({
    ...known,
    stages: { ...known.stages, [edit.plantingId]: edit.stageKey },
  }),
  mark: (known, edit) => ({
    ...known,
    marks: { ...known.marks, [markKey(edit.plantingId, edit.supply)]: edit.mark },
  }),
  jobDone: (known, edit) => ({
    ...known,
    jobsDone: {
      ...known.jobsDone,
      [jobDoneKey(edit.plantingId, edit.templateId)]: edit.on,
    },
  }),
  watered: (known, edit) => ({
    ...known,
    watered: { ...known.watered, [edit.plantingId]: edit.on },
  }),
  emptyHanded: (known, edit) => ({
    ...known,
    emptyHanded: { ...known.emptyHanded, [edit.plantingId]: edit.run },
  }),
  stillPicking: (known, edit) => ({
    ...known,
    stillPicking: { ...known.stillPicking, [edit.plantingId]: edit.on },
  }),
  hardened: (known, edit) => ({
    ...known,
    hardened: { ...known.hardened, [edit.plantingId]: edit.days },
  }),
  shaded: (known, edit) => ({
    ...known,
    shaded: { ...known.shaded, [edit.plantingId]: edit.until },
  }),
  ended: (known, edit) => ({
    ...known,
    endings: { ...known.endings, [edit.plantingId]: edit.status },
  }),
  // Both of these record the pair, because each names one of the two write doors
  // and each door writes both columns: `set_space_resting` takes the day and
  // clears the product's mark, and `record_rest_while_away` sets both to the day
  // it is given. So what the account holds after either is known exactly.
  resting: (known, edit) => ({
    ...known,
    resting: { ...known.resting, [edit.spaceId]: { since: edit.since, whileAway: null } },
  }),
  restedWhileAway: (known, edit) => ({
    ...known,
    resting: { ...known.resting, [edit.spaceId]: { since: edit.on, whileAway: edit.on } },
  }),
  containerResting: (known, edit) => ({
    ...known,
    containerResting: { ...known.containerResting, [edit.containerId]: edit.since },
  }),
  restOffered: (known, edit) => ({
    ...known,
    restOffered: { ...known.restOffered, [edit.spaceId]: edit.on },
  }),
  stillTending: (known, edit) => ({
    ...known,
    stillTending: { ...known.stillTending, [edit.spaceId]: edit.on },
  }),
  sun: (known, edit) => ({
    ...known,
    sun: { ...known.sun, [edit.spaceId]: { hours: edit.hours, shade: edit.shade } },
  }),
  thermometer: (known, edit) => ({
    ...known,
    thermometers: { ...known.thermometers, [edit.spaceId]: edit.thermometer },
  }),
  vents: (known, edit) => ({
    ...known,
    vents: { ...known.vents, [edit.spaceId]: edit.ventilation },
  }),
  containerSize: (known, edit) => ({
    ...known,
    containerSizes: { ...known.containerSizes, [edit.containerId]: edit.size },
  }),
  containerCount: (known, edit) => ({
    ...known,
    containerCounts: { ...known.containerCounts, [edit.containerId]: edit.quantity },
  }),
};

/**
 * The same record with one edit's answer marked as the account's own.
 *
 * @param known - What the account was known to hold.
 * @param edit - The edit that landed.
 * @returns What the account is known to hold now.
 */
function withPublishedEdit(known: PublishedAnswers, edit: GardenEdit): PublishedAnswers {
  // The table is keyed on the edit's own discriminant, so the write and the
  // answer handed to it always belong to the same kind. TypeScript cannot narrow
  // a lookup and its argument together, and widening the parameter is the whole
  // of what this says.
  const record = RECORDED_BY_KIND[edit.kind] as Recorded<GardenEdit['kind']>;
  return record(known, edit);
}

/**
 * Where a plant the account has never been told about was started.
 *
 * Only those. A plant written whole by the flow that added it carries whatever
 * was known then, so marking it costs no request. A plant the account already
 * holds is the other case, because an answer that appears on one of those is a
 * change it has to be told about. Taking the whole of `now` here would mark a
 * tray of broccoli as known the moment the gardener sowed it and send nothing.
 *
 * @param now - Every answer the garden states about itself.
 * @param known - What the account was known to hold before the run.
 * @returns The answers that need no sending.
 */
function coversOfUnseenPlants(
  now: GardenAnswers,
  known: PublishedAnswers,
): Record<string, boolean> {
  return Object.fromEntries(
    Object.entries(now.covers).filter(([plantingId]) => !isKnownPlanting(known, plantingId)),
  );
}

/**
 * What the account is known to hold once one run has finished.
 *
 * Whatever was already known stands, so an answer that could not be sent is
 * still owed on the next run. Anything the record has never held takes the
 * garden's own answer without being sent, because a bed or a plant that has just
 * appeared was written whole by the flow that added it. A seed in the ground is
 * the exception and never arrives that way, for the reason at the top of this
 * file, and where a seed went arrives that way only for a plant the account has
 * never held. Then each edit that landed is marked.
 *
 * A space or a plant the garden no longer holds keeps its entry, which costs a
 * key and nothing else: nothing is ever sent for a row the garden cannot name.
 *
 * @param spaces - The garden, as the device's own copy holds it.
 * @param known - What the account was known to hold before the run.
 * @param sent - The edits that reached the account.
 * @returns What the account is known to hold now.
 */
export function knownAfter(
  spaces: readonly GardenSpace[],
  known: PublishedAnswers,
  sent: readonly GardenEdit[],
): PublishedAnswers {
  const now = answersIn(spaces);
  return sent.reduce(withPublishedEdit, {
    names: { ...now.names, ...known.names },
    filled: { ...now.filled, ...known.filled },
    counts: { ...now.counts, ...known.counts },
    // Written whole by the flow that added the plant, for the reason above:
    // every one of them names the container the plant goes into.
    containers: { ...now.containers, ...known.containers },
    covers: { ...coversOfUnseenPlants(now, known), ...known.covers },
    // Written whole by the flow that added the bed, so a bed the record has
    // never held needs no send to be known: `add_space` carries the sun, the
    // greenhouse profile and every container's size and count.
    sun: { ...now.sun, ...known.sun },
    thermometers: { ...now.thermometers, ...known.thermometers },
    vents: { ...now.vents, ...known.vents },
    containerSizes: { ...now.containerSizes, ...known.containerSizes },
    containerCounts: { ...now.containerCounts, ...known.containerCounts },
    // Never seeded from the garden. Every bed is written into the account being
    // tended, whichever flow wrote it, so the account holding one at rest, or
    // holding either of the two dates the offer keeps, is something only a send
    // says.
    resting: known.resting,
    containerResting: known.containerResting,
    restOffered: known.restOffered,
    stillTending: known.stillTending,
    // Never seeded from the garden, only from a send that landed. A plant is
    // written into the account `planned` whichever flow wrote it, so the
    // account holding a seed in the ground is something only a send says.
    sown: known.sown,
    // The same, and for the second reason the note at the top of this file
    // gives: a plant is written into the account standing where it stood then,
    // which says nothing about what the gardener has seen since.
    stages: known.stages,
    // The same again. A plant is written into the account with nothing said
    // about any supply, so the account holding an answer about one is something
    // only a send says.
    marks: known.marks,
    // The same again. A plant is written into the account with nothing said
    // about any one-time job, so the account holding one is something only a
    // send says. It is also what keeps the answer owed on the next launch when
    // this one had no signal, which is the whole of why the gardener's own fold
    // is left standing whatever the network did.
    jobsDone: known.jobsDone,
    // And again, for both of the answers a gardener gives standing over the
    // plant. A plant is written into the account watered on no day and with none
    // of its run done, so the account holding either is something only a send
    // says.
    watered: known.watered,
    hardened: known.hardened,
    // And again, for the day the shade over a plant is standing until. A plant
    // is written into the account with no shade over it, so the account holding
    // a day is something only a send says.
    shaded: known.shaded,
    // And again, for what the gardener said about picking it. A plant is written
    // into the account with no trips out counted and nothing said about there
    // being more to come, so the account holding either is something only a send
    // says. It is what keeps a run owed on the next launch when this one had no
    // signal, which is the same reason `jobsDone` is never seeded.
    emptyHanded: known.emptyHanded,
    stillPicking: known.stillPicking,
    // And again. A plant is written into the account `planned`, so the account
    // holding one as over is something only a send says.
    endings: known.endings,
  });
}
