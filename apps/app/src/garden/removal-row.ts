import { ASK_BEFORE_THIS_SPACE_GOES, DELETE_SPACE_ROW, LAST_SPACE_ROW } from '../removal/copy';

export interface RemovalRow {
  readonly label: string;
  readonly caption: string;
  readonly hint: string | null;
}

export function removalRow(spaces: number): RemovalRow {
  if (spaces <= 1) {
    return {
      label: LAST_SPACE_ROW.label,
      caption: LAST_SPACE_ROW.under,
      hint: null,
    };
  }
  return {
    label: DELETE_SPACE_ROW.label,
    caption: DELETE_SPACE_ROW.under,
    hint: ASK_BEFORE_THIS_SPACE_GOES,
  };
}
