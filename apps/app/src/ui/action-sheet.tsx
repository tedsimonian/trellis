import { PickRow } from './pick-row';
import { SheetHead, SheetSurface } from './sheet';

export interface SheetAction<T extends string> {
  readonly action: T;
  readonly label: string;
  readonly caption?: string;
}

export function ActionSheet<T extends string>({
  heading,
  dismissLabel,
  actions,
  onPick,
  onDismiss,
}: {
  readonly heading: string;
  readonly dismissLabel: string;
  readonly actions: readonly SheetAction<T>[];
  readonly onPick: (action: T) => void;
  readonly onDismiss: () => void;
}): React.JSX.Element {
  return (
    <SheetSurface dismissLabel={dismissLabel} onDismiss={onDismiss}>
      <SheetHead heading={heading} />
      {actions.map((one, index) => (
        <PickRow
          divided={index > 0}
          key={one.action}
          label={one.label}
          {...(one.caption === undefined ? {} : { caption: one.caption })}
          onPress={() => {
            onPick(one.action);
          }}
        />
      ))}
    </SheetSurface>
  );
}
