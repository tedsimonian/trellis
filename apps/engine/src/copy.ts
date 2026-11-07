export interface StatusDiaryLines {
  readonly headline: string;
  readonly note: string;
}

export function cancelledLines(headline: string, said: string): StatusDiaryLines {
  return { headline: `Cancelled: ${headline}`, note: `${said}.` };
}

export function supersededLines(headline: string): StatusDiaryLines {
  return {
    headline: `Updated: ${headline}`,
    note: 'The forecast changed, so a newer warning replaced this one. The plants still need covering.',
  };
}

export const UNSTATED_REASON = 'the weather that justified it has changed';

export const SUPERSEDED_REASON = 'the forecast moved, so a newer warning names the night';

export const SAID_DONE = 'You said you did it.';

export function saidNotDoneLines(headline: string): StatusDiaryLines {
  return { headline: `Not done: ${headline}`, note: "You said you didn't do it." };
}

export function assumedNotDoneLines(headline: string): StatusDiaryLines {
  return {
    headline: `Marked not done: ${headline}`,
    note: "You didn't answer before it was due. If you did it, tell me.",
  };
}
