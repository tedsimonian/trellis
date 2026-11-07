import type { UnitPreferences } from '@trellis/domain';

import type { SeasonSheet } from '../../season/sheet';
import { SeasonSheetView } from '../../season/season-sheet';

export function SeasonSlot({
  open,
  sheet,
  at,
  units,
  onDismiss,
}: {
  readonly open: boolean;
  readonly sheet: SeasonSheet | null;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly onDismiss: () => void;
}): React.JSX.Element | null {
  if (!open || sheet === null) return null;
  return <SeasonSheetView at={at} onDismiss={onDismiss} sheet={sheet} units={units} />;
}
