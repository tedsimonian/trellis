export interface AnswerRun {
  readonly text: string;
  readonly measured: boolean;
}

export interface TableFigure {
  readonly name: string;
  readonly answer: readonly AnswerRun[];
}

export function measured(text: string): AnswerRun {
  return { text, measured: true };
}

export function words(text: string): AnswerRun {
  return { text, measured: false };
}
