export interface StatusDiaryLines {
  readonly headline: string;
  readonly note: string;
}

export function cancelledLines(headline: string, said: string): StatusDiaryLines {
  return { headline: `We cancelled "${headline}"`, note: `${said}.` };
}

export function supersededLines(headline: string): StatusDiaryLines {
  return {
    headline: `We replaced "${headline}"`,
    note: 'The forecast moved, so a newer warning stands in its place. The plants still need covering.',
  };
}

export function assumedNotDoneLines(headline: string): StatusDiaryLines {
  return {
    headline: `We assumed "${headline}" did not happen`,
    note: 'The window closed with no answer. Tell us if we got that wrong.',
  };
}
