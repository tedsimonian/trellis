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

export function assumedNotDoneLines(headline: string): StatusDiaryLines {
  return {
    headline: `Marked not done: ${headline}`,
    note: "You didn't answer before it was due. If you did it, tell me.",
  };
}
