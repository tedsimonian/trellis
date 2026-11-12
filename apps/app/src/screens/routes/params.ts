import type { NavigatorScreenParams } from '@react-navigation/native';
import type { Removal } from '../../model/what-goes';
import type { AddAgain } from '../../garden/already-growing';
import type { AddContainerAnswers } from '../../garden/add-container';
import type { ContainerQuestion } from '../../garden/containers/container-model';
import type { SunQuestion, SunRun } from '../../garden/shortlist/sun';

export type TabParamList = Record<'Diary' | 'You', undefined> & {
  Tasks: NavigatorScreenParams<TasksStackParamList> | undefined;
  Garden: NavigatorScreenParams<GardenStackParamList> | undefined;
};

export interface TasksStackParamList extends Record<string, object | undefined> {
  Tasks: undefined;
  Task: { taskId: string };
  Resume: { spaceId: string };
  Move: { taskId: string };
  Setup: { spaceId: string };
}

export interface YouStackParamList extends Record<string, object | undefined> {
  You: undefined;
  City: undefined;
  Time: undefined;
  Notifications: undefined;
  Sensors: undefined;
  AddSensor: undefined;
  ConnectEcowitt: undefined;
  Sensor: { sensorId: string };
  Account: undefined;
}

export interface ShownParams {
  readonly plantingId?: string | undefined;
  readonly containerId?: string | undefined;
}

export interface GardenStackParamList extends Record<string, object | undefined> {
  Garden: ShownParams | undefined;
  Space: { spaceId: string } & ShownParams;
  Name: { spaceId: string; containerId?: string };
  AddSpace: undefined;
  AddPlanting: { spaceId: string; containerId?: string; again?: AddAgain };
  Plant: { spaceId: string; plantingId: string };
  ChangeCount: { spaceId: string; plantingId: string };
  Stage: { spaceId: string; plantingId: string };
  MovePlant: { spaceId: string; plantingId: string; toSpaceId?: string };
  Setup: { spaceId: string };
  Settings: { spaceId: string };
  City: undefined;
  Resting: { spaceId: string };
  Resume: { spaceId: string };
  Containers: { spaceId: string };
  Container: { spaceId: string; containerId: string };
  ContainerResting: { spaceId: string; containerId: string };
  ContainerAnswer: { spaceId: string; containerId: string; ask: ContainerQuestion };
  AddContainer: {
    spaceId: string;
    at?: number;
    said?: AddContainerAnswers;
    naming?: boolean;
  };
  Sun: { spaceId: string; ask: SunQuestion } & SunRun;
  Goal: { spaceId: string };
}

// A route registered inside a tab's own stack is laid out in the tab navigator's content region, so the bar would still be drawn under it and the rail beside it.
export interface RootStackParamList extends Record<string, object | undefined> {
  Tabs: undefined;
  Remove: { removal: Removal };
}
