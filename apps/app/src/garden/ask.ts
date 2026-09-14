import type { ContainerKind } from '@trellis/domain';

export interface AskOption {
  readonly value: string;
  readonly label: string;
}

export type AskAnswers =
  | {
      readonly kind: 'list';
      readonly options: readonly AskOption[];
      readonly standing: string | null;
    }
  | {
      readonly kind: 'count';
      readonly counting: ContainerKind | null;
      readonly standing: number;
      readonly confirm: string;
    };

export interface Ask {
  readonly title: string;
  readonly body: string | null;
  readonly answered: AskAnswers;
  readonly note: string | null;
}
