import {
  ASK_BEFORE_THIS_SPACE_GOES,
  ASK_BEFORE_STARTING_OVER,
  DELETE_SPACE_ROW,
  START_OVER_ROW,
} from './copy';

export interface RemovalRow {
  readonly label: string;
  readonly caption: string;
  readonly hint: string | null;
}

export function removalRow(spaces: number): RemovalRow {
  if (spaces <= 1) {
    return {
      label: START_OVER_ROW.label,
      caption: START_OVER_ROW.under,
      hint: ASK_BEFORE_STARTING_OVER,
    };
  }
  return {
    label: DELETE_SPACE_ROW.label,
    caption: DELETE_SPACE_ROW.under,
    hint: ASK_BEFORE_THIS_SPACE_GOES,
  };
}
