import { tokens, type TypeToken } from '@trellis/design-tokens';
import { NO_BREAK_SPACE } from '@trellis/domain';

// React Native measures a line of text only after it has laid it out, so a surface deciding what it
// can say has to do the face's own arithmetic itself.
// Roboto 3.015 declares 2048 units per em, and Roboto is what the platform sans resolves to on an
// Android handset.
const ROBOTO_UNITS_PER_EM = 2048;

const ROBOTO_ADVANCE_UNITS: readonly (readonly [number, string])[] = [
  [358, "'"],
  [403, ','],
  [490, 'j'],
  [498, 'il'],
  [508, ` ${NO_BREAK_SPACE}`],
  [535, '·'],
  [540, '.'],
  [557, 'I'],
  [566, '-'],
  [670, 't'],
  [694, 'r'],
  [712, 'f'],
  [969, 'y'],
  [992, 'v'],
  [1016, 'xz'],
  [1038, 'k'],
  [1057, 's'],
  [1072, 'c'],
  [1086, 'e'],
  [1103, 'L'],
  [1114, 'a'],
  [1128, 'h'],
  [1129, 'u'],
  [1130, 'J'],
  [1131, 'n'],
  [1132, 'F'],
  [1150, 'bgp'],
  [1151, '0123456789'],
  [1155, 'd'],
  [1164, 'qE'],
  [1168, 'o'],
  [1216, 'S'],
  [1222, 'T'],
  [1227, 'Z'],
  [1230, 'Y'],
  [1262, 'R'],
  [1276, 'B'],
  [1284, 'X'],
  [1285, 'K'],
  [1292, 'P'],
  [1304, 'V'],
  [1328, 'U'],
  [1333, 'C'],
  [1336, 'A'],
  [1344, 'D'],
  [1395, 'G'],
  [1409, 'OQ'],
  [1461, 'HN'],
  [1539, 'w'],
  [1788, 'M'],
  [1796, 'm'],
  [1817, 'W'],
];

const WIDEST_ADVANCE_UNITS = 1817;

function advanceLookup(): ReadonlyMap<string, number> {
  const table = new Map<string, number>();
  for (const [units, characters] of ROBOTO_ADVANCE_UNITS) {
    for (const character of characters) table.set(character, units);
  }
  return table;
}

const ADVANCE_BY_CHARACTER: ReadonlyMap<string, number> = advanceLookup();

const DRAWN_TEXT_ALLOWANCE_DP = 1;

export type TextStep = {
  [Step in TypeToken]: (typeof tokens.type.scale)[Step]['family'] extends 'text' ? Step : never;
}[TypeToken];

function drawnCharacters(text: string, step: TextStep): string {
  return 'transform' in tokens.type.scale[step] ? text.toUpperCase() : text;
}

/**
 * Works out how wide a line of text will be drawn before it is laid out, because React Native measures a line only after laying it out. It uses the advances of Roboto 3.015, the face the platform sans resolves to on an Android handset, and counts a character it does not know as the widest.
 */
export function drawnTextWidth(text: string, step: TextStep): number {
  const metrics = tokens.type.scale[step];
  let units = 0;
  let characters = 0;
  for (const character of drawnCharacters(text, step)) {
    units += ADVANCE_BY_CHARACTER.get(character) ?? WIDEST_ADVANCE_UNITS;
    characters += 1;
  }
  const advance = (units / ROBOTO_UNITS_PER_EM) * metrics.size;
  return advance + metrics.letterSpacing * characters + DRAWN_TEXT_ALLOWANCE_DP;
}
