import type {
  CalendarDay,
  ContainerForm,
  GreenhouseHeating,
  GreenhouseThermometer,
  GreenhouseVentilation,
  GrowLight,
  Location,
  PlantingStatus,
  ReadinessMark,
  ShadeLevel,
  SpacePurpose,
  StageKey,
  SupplyKind,
} from '@trellis/domain';

import type { ContainerSize } from './season-changes';

export type GardenEdit =
  | {
      readonly kind: 'name';
      readonly spaceId: string;
      readonly name: string;
    }
  | {
      readonly kind: 'label';
      readonly spaceId: string;
      readonly containerId: string;
      readonly label: string;
    }
  | {
      readonly kind: 'filled';
      readonly spaceId: string;
      readonly containerId: string;
      readonly filled: boolean;
    }
  | {
      readonly kind: 'count';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly count: number;
    }
  | {
      readonly kind: 'moved';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly containerId: string;
    }
  | {
      readonly kind: 'cover';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly raisedUnderCover: boolean;
    }
  | {
      readonly kind: 'sown';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'unsown';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly stageKey: StageKey;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'gone';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'resumed';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'awaitsAnswer';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly awaits: boolean;
    }
  | {
      readonly kind: 'unended';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'mark';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly supply: SupplyKind;
      readonly mark: ReadinessMark;
    }
  | {
      readonly kind: 'jobDone';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly templateId: string;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'jobUndone';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly templateId: string;
    }
  | {
      readonly kind: 'watered';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'wateredBack';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly on: CalendarDay | null;
    }
  | {
      readonly kind: 'hardened';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly days: number;
      readonly on: CalendarDay;
      readonly runDays: number | null;
      readonly hoursShown: number | null;
    }
  | {
      readonly kind: 'shaded';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly until: CalendarDay;
    }
  | {
      readonly kind: 'emptyHanded';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly run: number;
    }
  | {
      readonly kind: 'stillPicking';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'stage';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly stageKey: StageKey;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'ended';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly status: PlantingStatus;
      readonly on: CalendarDay;
      readonly said: boolean;
      readonly frostNight: CalendarDay | null;
      readonly frostSeen: boolean;
      readonly lastClearNight: CalendarDay | null;
    }
  | {
      readonly kind: 'resting';
      readonly spaceId: string;
      readonly since: CalendarDay | null;
    }
  | {
      readonly kind: 'containerResting';
      readonly spaceId: string;
      readonly containerId: string;
      readonly since: CalendarDay | null;
    }
  | {
      readonly kind: 'restedWhileAway';
      readonly spaceId: string;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'restOffered';
      readonly spaceId: string;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'stillTending';
      readonly spaceId: string;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'sun';
      readonly spaceId: string;
      readonly hours: number | undefined;
      readonly shade: ShadeLevel;
    }
  | {
      readonly kind: 'heating';
      readonly spaceId: string;
      readonly heating: GreenhouseHeating;
    }
  | {
      readonly kind: 'thermometer';
      readonly spaceId: string;
      readonly thermometer: GreenhouseThermometer;
    }
  | {
      readonly kind: 'vents';
      readonly spaceId: string;
      readonly ventilation: GreenhouseVentilation;
    }
  | {
      readonly kind: 'place';
      readonly spaceId: string;
      readonly location: Location;
    }
  | {
      readonly kind: 'growLight';
      readonly spaceId: string;
      readonly growLight: GrowLight;
    }
  | {
      readonly kind: 'purpose';
      readonly spaceId: string;
      readonly purpose: SpacePurpose;
    }
  | {
      readonly kind: 'containerType';
      readonly spaceId: string;
      readonly containerId: string;
      readonly type: ContainerForm;
    }
  | {
      readonly kind: 'containerSize';
      readonly spaceId: string;
      readonly containerId: string;
      readonly size: ContainerSize;
    }
  | {
      readonly kind: 'containerCount';
      readonly spaceId: string;
      readonly containerId: string;
      readonly quantity: number;
    };

export type EditOf<Kind extends GardenEdit['kind']> = Extract<GardenEdit, { kind: Kind }>;
