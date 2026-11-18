import { useEffect, useRef } from 'react';

import type { PlaceFinder } from './place-finder';
import { SEARCH_FROM } from './place-question';

const SEARCH_AFTER_MS = 350;

export interface PlaceSuggestions {
  readonly suggestLater: (town: string) => void;
  readonly cancelSuggestion: () => void;
}

export function usePlaceSuggestions(finder: PlaceFinder): PlaceSuggestions {
  const suggestion = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wanted = useRef<string | null>(null);
  const cancelSuggestion = (): void => {
    if (suggestion.current !== null) clearTimeout(suggestion.current);
    suggestion.current = null;
    wanted.current = null;
  };
  useEffect(() => cancelSuggestion, []);
  const suggestLater = (town: string): void => {
    cancelSuggestion();
    const asked = town.trim();
    if (asked.length < SEARCH_FROM) return;
    wanted.current = asked;
    suggestion.current = setTimeout(() => {
      suggestion.current = null;
      void finder.suggest(asked, () => wanted.current === asked);
    }, SEARCH_AFTER_MS);
  };
  return { suggestLater, cancelSuggestion };
}
