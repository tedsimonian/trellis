import { title as frostCardTitle } from '../models/frost-card/view.js';
import { title as journeyTitle } from '../models/gardener-journey/view.js';

export interface StateModel {
  readonly folder: string;
  readonly spec: string;
  readonly title: string;
  readonly about: string;
  readonly rules: Readonly<Record<string, string>>;
  readonly knownBreaks: Readonly<Record<string, string>>;
  readonly leftOut: readonly string[];
}

const GARDENER_JOURNEY: StateModel = {
  folder: 'gardener-journey',
  spec: 'GardenerJourney',
  title: journeyTitle,
  about:
    'Where a gardener lands, from the moment they open the app until they reach the four tabs. FEATURE-MAP.md shows every screen inside the tabs.',
  rules: {
    NeverAskedToSetUpAgain:
      'A gardener whose account already holds a garden is never asked to set one up again.',
    ASetUpIsNeverDroppedQuietly:
      'If you answer the setup questions and then sign in to an account that already has a garden, the app keeps that garden and tells you it set your new answers aside.',
    OnlyASignedInGardenerSeesAGarden:
      'Only a signed-in gardener reaches the tabs, and only with a garden on the phone.',
    NoDeadlock: 'A gardener is never stuck: every screen has a way on.',
  },
  knownBreaks: {},
  leftOut: [
    'Every screen inside the tabs. FEATURE-MAP.md has them.',
    'A sign-in that fails or that you cancel. You stay where you were.',
    'A sign-out or an account deletion that fails part way.',
    'The crash screen, and the blank moment while the phone reads what it stored.',
  ],
};

const FROST_CARD: StateModel = {
  folder: 'frost-card',
  spec: 'FrostCard',
  title: frostCardTitle,
  about:
    'One frost card for one plant, as the phone plans the season again each time a forecast comes in. The model runs four days, and the frost night is one of the first three. Only weather cards, like this one, can be swapped or taken off. Any other card is answered or missed.',
  rules: {
    AnAnsweredCardStays:
      'A card you have answered stays as you left it. It is never taken off or swapped for another.',
    NeverTakenOffOnItsLastDay:
      'A frost card is never taken off on its own last day, the day of the frost night.',
    SilenceIsNotAThaw:
      'A card leaves only when a forecast says the night will be clear or moves the frost to another night. A forecast that says nothing about the night is no reason to take it off.',
    NoDeadlock: 'A card is never stuck: until the season ends, something can always happen next.',
  },
  knownBreaks: {
    AnAnsweredCardStays:
      'Each new forecast makes the cards that came today again from scratch, and that step does not keep the ones you answered.',
    NeverTakenOffOnItsLastDay:
      'On this path the frost night is tonight and the card came today. Each new forecast makes the cards that came today again from scratch, and the guard for a card on its last day protects only cards from earlier days.',
    SilenceIsNotAThaw:
      'Each new forecast makes the cards that came today again from scratch. When the forecast says nothing about the night, the card is not made again, and nothing takes it off on purpose. It is simply gone.',
  },
  leftOut: [
    'Every card but the first. A forecast that moves the frost makes a new card for the new night, and the model does not follow it.',
    'Pick a day, and the check-ins after the night, such as Covered and Brought in.',
    'The seconds after you answer while you can still tap Undo. The phone does not count the answer until then, so a forecast in those seconds may treat the card as unanswered. Nobody has replayed this.',
    'A new card for another night that arrives already marked answered. `pnpm verify:frost-cards` checks for that.',
    'Cards the server makes. The model follows the phone, which plans the season again on its own.',
  ],
};

export const MODELS: readonly StateModel[] = [GARDENER_JOURNEY, FROST_CARD];
