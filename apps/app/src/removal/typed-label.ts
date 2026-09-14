import type { TypedName } from './typed-name';

export interface LabelLine {
  readonly text: string;
  readonly marked: boolean;
}

export function typedNameLines(typed: TypedName): readonly LabelLine[] {
  const at = typed.label.indexOf(typed.phrase);
  if (at < 0) return [{ text: typed.label, marked: false }];
  const lines = [
    { text: typed.label.slice(0, at), marked: false },
    { text: typed.phrase, marked: true },
    { text: typed.label.slice(at + typed.phrase.length), marked: false },
  ];
  return lines.filter((line) => line.text !== '');
}
