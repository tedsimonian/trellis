export const ANSWERS = ['done', 'declined', 'not-today', 'not-yet'] as const;

export type Answer = (typeof ANSWERS)[number];
