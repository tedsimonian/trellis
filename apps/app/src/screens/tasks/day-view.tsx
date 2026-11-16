import type { UnitPreferences } from '@trellis/domain';
import { useState } from 'react';
import { View } from 'react-native';

import { DateHeader } from '../../day/date-header';
import { DayCount } from '../../day/day-count';
import type { DayScreenModel } from '../../day/day-screen-model';
import type { DayHandle } from '../../day/use-day';
import { GardenStrip } from '../../garden/garden-strip';
import { gardenOf } from '../../garden/garden';
import type { RestAskAnswers } from '../../garden/rest/use-rest-ask';
import { gardenStrip } from '../../garden/strip';
import type { Removal } from '../../model/what-goes';
import type { SeasonSheet } from '../../season/sheet';
import { ContentBlock } from '../../ui/block';
import { useTabBottomInset } from '../../ui/screen-edges';
import { useThemed } from '../../ui/theme';
import { DayAsk, DayNotice, DaySetup } from './day-notice';
import { SeasonSlot } from './season-slot';
import type { SetupCards } from './setup-cards-view';
import { ListDay } from './list-day';
import { StillDay } from './still-day';
import { TASKS_THEMES } from './styles';
import { useSettled } from './use-settled';

interface DayViewProps {
  readonly screen: DayScreenModel;
  readonly day: DayHandle;
  readonly sheet: SeasonSheet | null;
  readonly units: UnitPreferences;
  readonly cards: SetupCards;
  readonly onOpenGarden: () => void;
  readonly onAddSpace: () => void;
  readonly onOpenTask: (taskId: string) => void;
  readonly onOpenPlant: (spaceId: string, plantingId: string) => void;
  readonly onTakeOut: (removal: Removal) => void;
  readonly onResume: (spaceId: string) => void;
  readonly askAnswers: RestAskAnswers;
  readonly onMovePlant: (taskId: string) => void;
}

export function DayView({
  screen,
  day,
  sheet,
  units,
  cards,
  onOpenGarden,
  onAddSpace,
  onOpenTask,
  onOpenPlant,
  onTakeOut,
  onResume,
  askAnswers,
  onMovePlant,
}: DayViewProps): React.JSX.Element {
  const styles = useThemed(TASKS_THEMES);
  const tabInset = useTabBottomInset();
  const [seasonOpen, setSeasonOpen] = useState(false);
  const stage = screen.stage;
  const settled = useSettled(screen, day.season);
  const notice = <DayNotice {...{ day, onAddSpace, screen }} />;
  const setup = <DaySetup cards={cards} />;
  const ask = <DayAsk askAnswers={askAnswers} screen={screen} />;
  const header = (
    <View style={styles.header}>
      <DateHeader
        date={screen.date}
        onOpenSeason={() => {
          setSeasonOpen(true);
        }}
        units={units}
        weather={screen.weather}
      />
      <GardenStrip onOpenPlant={onOpenPlant} pots={gardenStrip(gardenOf(day.season))} />
      <DayCount label={settled.countLine} />
    </View>
  );

  return (
    <View style={[styles.page, { paddingBottom: tabInset }]}>
      <ContentBlock style={styles.block}>
        {stage.kind === 'list' ? (
          <ListDay
            day={day}
            ask={ask}
            header={header}
            notice={notice}
            setup={setup}
            onMovePlant={onMovePlant}
            onOpenTask={onOpenTask}
            onResume={onResume}
            onTakeOut={onTakeOut}
            screen={screen}
            stage={stage}
            units={units}
          />
        ) : (
          <StillDay
            ask={ask}
            header={header}
            notice={notice}
            setup={setup}
            onOpenGarden={onOpenGarden}
            onResume={onResume}
            screen={screen}
            today={day.today}
          />
        )}
      </ContentBlock>
      <SeasonSlot
        at={screen.at}
        onDismiss={() => {
          setSeasonOpen(false);
        }}
        open={seasonOpen}
        sheet={sheet}
        units={units}
      />
    </View>
  );
}
