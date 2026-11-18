import { useState } from 'react';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import type { HowFarAlong, StartingAnswer } from '../model/onboarding-answers';
import type { AddAgain } from './already-growing';
import {
  alongChosen,
  routeAsk,
  routeChosen,
  routesAfterPicks,
  type RouteAsk,
  type RouteJudgement,
  type StartingChoice,
} from './setup/starting-route';
import { CATALOGUE_CROPS } from './shortlist/catalogue';
import { stepBack } from './use-counting';

const FALLBACK_ROUTE: StartingAnswer['route'] = 'bought_plants';

export interface RouteAskingInput {
  readonly again: AddAgain | undefined;
  readonly judgement: RouteJudgement;
  readonly picks: readonly string[];
  readonly onSettled: (settled: readonly StartingAnswer[]) => void;
}

export interface RouteAsking {
  readonly routes: readonly StartingAnswer[];
  readonly asking: boolean;
  readonly routeAsked: RouteAsk | null;
  readonly addsNames: readonly string[] | null;
  readonly chooseRoute: (route: StartingChoice) => void;
  readonly chooseAlong: (along: HowFarAlong) => void;
  readonly confirmRoute: () => void;
  readonly backFromRoute: (() => void) | null;
  readonly startAsking: () => void;
  readonly followPicks: (picks: readonly string[]) => void;
}

function answersForAddAgain(
  again: AddAgain | undefined,
  judgement: RouteJudgement,
): readonly StartingAnswer[] {
  if (again === undefined) return [];
  const [fresh] = routesAfterPicks({
    current: [],
    picks: [again.cropSlug],
    catalogue: CATALOGUE_CROPS,
    judgement,
  });
  return [{ slug: again.cropSlug, route: fresh?.route ?? FALLBACK_ROUTE, along: again.along }];
}

function answerAt(
  routes: readonly StartingAnswer[],
  asking: number | null,
): StartingAnswer | undefined {
  return asking === null ? undefined : routes[asking];
}

function addsNamesAt(
  asking: number | null,
  asked: number,
  picks: readonly string[],
): readonly string[] | null {
  if (asking === null || asking + 1 < asked) return null;
  return picks.map((slug) => CROP_CATALOGUE[slug]?.common_name ?? slug);
}

export function useRouteAsking(input: RouteAskingInput): RouteAsking {
  const { again, judgement, picks, onSettled } = input;
  const [routes, setRoutes] = useState(() => answersForAddAgain(again, judgement));
  const [asking, setAsking] = useState<number | null>(null);
  const answer = answerAt(routes, asking);
  return {
    routes,
    asking: asking !== null,
    routeAsked: answer === undefined ? null : routeAsk(answer, CATALOGUE_CROPS, judgement),
    addsNames: addsNamesAt(asking, routes.length, picks),
    chooseRoute: (route) => {
      if (answer !== undefined) setRoutes(routeChosen(routes, answer.slug, route));
    },
    chooseAlong: (along) => {
      if (answer !== undefined) setRoutes(alongChosen(routes, answer.slug, along));
    },
    confirmRoute: () => {
      if (asking === null) return;
      if (asking + 1 < routes.length) setAsking(asking + 1);
      else {
        setAsking(null);
        onSettled(routes);
      }
    },
    backFromRoute:
      asking === null
        ? null
        : () => {
            setAsking(stepBack(asking));
          },
    startAsking: () => {
      setAsking(0);
    },
    followPicks: (next) => {
      setRoutes(
        routesAfterPicks({ current: routes, picks: next, catalogue: CATALOGUE_CROPS, judgement }),
      );
    },
  };
}
