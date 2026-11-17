export interface FrostCard {
  readonly today: number;
  readonly night: number;
  readonly life: string;
}

const FIRST_DAY = 1;

const LIFE_LABELS: Readonly<Record<string, string>> = {
  putOff: 'Put off until tomorrow',
  done: 'Done',
  cleared: 'Taken off, the night will be clear',
  swapped: 'Swapped for a card for the new frost night',
  dropped: 'Gone, though the forecast only went quiet',
  answerGone: 'Your answered card is gone',
  missed: 'The night passed with no answer',
};

const LIFE_GROUPS: Readonly<Record<string, string>> = {
  listed: 'waiting',
  putOff: 'waiting',
  done: 'answered',
  cleared: 'taken off',
  swapped: 'taken off',
  dropped: 'taken off',
  answerGone: 'taken off',
  missed: 'over',
};

const STEP_LABELS: Readonly<Record<string, string>> = {
  YouTapDone: 'you tap Done',
  YouTapNotToday: 'you tap Not today',
  AForecastSaysClear:
    'a new forecast says the night will be clear [unless it is the frost night and the card came on an earlier day]',
  AForecastSaysFrost: 'a new forecast still says frost',
  AForecastGoesQuiet: 'a new forecast says nothing about the night',
  AForecastMovesTheFrost: 'a new forecast moves the frost to another night',
  TheSeasonEnds: 'the season ends',
};

export const title = 'How a frost card moves through its life';

export const colors = { waiting: 'blue', answered: 'teal', 'taken off': 'orange', over: 'tan' };

/** Labels a card waiting on the list by whether today's forecast made it. */
export const state = (card: FrostCard): string => {
  if (card.life !== 'listed') return LIFE_LABELS[card.life] ?? card.life;
  return card.today === FIRST_DAY ? "New on today's list" : 'Still on the list from an earlier day';
};

export const group = (card: FrostCard): string | undefined => LIFE_GROUPS[card.life];

function dayLabel(from: FrostCard, to: FrostCard): string {
  return to.life === 'missed' && from.life !== 'missed' ? 'the night passes' : 'a new day comes';
}

function forecastEndedAnAnswer(from: FrostCard, to: FrostCard): boolean {
  return from.life === 'done' && to.life === 'answerGone';
}

/** Labels each step as the gardener sees it, so the three forecasts that end an answered card share one arrow. */
export const step = (action: string, from: FrostCard, to: FrostCard): string => {
  if (action === 'ANewDayComes') return dayLabel(from, to);
  if (forecastEndedAnAnswer(from, to))
    return 'a new forecast no longer says frost for that night [the card came today]';
  return STEP_LABELS[action] ?? action;
};
