import { readClock } from '../clock.js';
import { engineDependencies } from '../dependencies.js';
import { inngest } from '../inngest.js';
import { keepGoingThrough } from '../keep-going.js';
import { HOURLY_IN_UTC } from '../schedules.js';
import { pagesDueAt } from './journal-due.js';
import { writePageFor } from './journal-page.js';
import { listJournalGardens } from './journal-store.js';

interface PageSummary {
  readonly personId: string;
  readonly asked: number;
  readonly problems: readonly string[];
}

/**
 * Fails the run once every page is written, and is called outside every step. Thrown inside a
 * step, it would make Inngest rerun that page and strand every one later in the loop.
 */
function failOnProblems(pages: readonly PageSummary[], failed: readonly string[]): void {
  const incomplete = pages.flatMap(({ personId, problems }) =>
    problems.map((problem) => `${personId}: ${problem}`),
  );
  if (failed.length === 0 && incomplete.length === 0) return;
  throw new Error(
    [
      `Journal pages not written: ${failed.length}. Facts missing on written pages: ${incomplete.length}.`,
      ...failed,
      ...incomplete,
    ].join('\n'),
  );
}

export const journalPages = inngest.createFunction(
  {
    id: 'journal-pages',
    name: 'Journal pages, for each gardener whose page is due',
    triggers: [{ cron: HOURLY_IN_UTC }],
  },
  async ({ step }) => {
    const at = await readClock(step);
    const { client, settings } = engineDependencies();

    const due = await step.run('journal-pages-due-now', async () =>
      pagesDueAt(await listJournalGardens(client), at),
    );
    const { done: pages, failed } = await keepGoingThrough(
      due,
      (page) => page.personId,
      async (page) =>
        step.run(`journal-page-${page.personId}`, async (): Promise<PageSummary> => {
          const written = await writePageFor({ client, settings, at }, page);
          return {
            personId: page.personId,
            asked: written?.asked.length ?? 0,
            problems: written?.problems ?? [],
          };
        }),
    );
    failOnProblems(pages, failed);
    return { at: at.toISOString(), pages };
  },
);
