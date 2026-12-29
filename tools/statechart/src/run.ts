import { runArtefactCommand, type ArtefactCommand } from '@trellis/artefacts';

import { faultsIn, statechartDocument, STATECHART_PATH, type CheckedModel } from './document.js';
import { checkedModel } from './engine.js';
import { MODELS } from './models.js';
import { parsedReport } from './report.js';
import { journalRouteIds, journalRouteSection, missingRouteFaults } from './routes.js';
import { toolchain } from './toolchain.js';

const COMMAND: ArtefactCommand = {
  writeWord: 'generate',
  usage: 'usage: statechart <generate|check>',
  agrees: () => `${STATECHART_PATH} matches the models it is drawn from.`,
  stale: `${STATECHART_PATH} no longer matches the models it is drawn from:`,
  regenerate: 'pnpm statechart',
};

async function checkedModels(): Promise<readonly CheckedModel[]> {
  const tools = await toolchain();
  const checked: CheckedModel[] = [];
  for (const model of MODELS) {
    const { chart, report } = await checkedModel(tools, model);
    checked.push({ model, chart, report: parsedReport(report) });
  }
  return checked;
}

function reportFaults(faults: readonly string[]): void {
  console.error('The models no longer say what tools/statechart/src/models.ts says of them:\n');
  for (const fault of faults) console.error(`  ${fault}`);
  console.error(
    '\nA new break is a bug in the app: fix the app, or list the rule in knownBreaks and say so in the PR.',
  );
}

export async function run(argv: readonly string[]): Promise<number> {
  let checked: readonly CheckedModel[] = [];
  const routeIds = await journalRouteIds();
  const verdict = await runArtefactCommand(argv, COMMAND, async () => {
    checked = await checkedModels();
    return {
      artefacts: [
        {
          path: STATECHART_PATH,
          contents: statechartDocument(checked, journalRouteSection(routeIds)),
        },
      ],
    };
  });
  const document = statechartDocument(checked, journalRouteSection(routeIds));
  const faults = [...checked.flatMap(faultsIn), ...missingRouteFaults(document, routeIds)];
  if (faults.length === 0) return verdict;
  reportFaults(faults);
  return 1;
}
