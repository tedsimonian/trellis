import type { StateModel } from './models.js';
import type { ModelReport } from './report.js';

export interface CheckedModel {
  readonly model: StateModel;
  readonly chart: string;
  readonly report: ModelReport;
}

export const STATECHART_PATH = 'STATECHART.md';

const MODELS_FOLDER = 'tools/statechart/models';

const MODELS_FILE = 'tools/statechart/src/models.ts';

const DIAGRAM_HEADER = 'stateDiagram-v2\n';

const TEXT_ON_A_FILL = '#1c1c1c';

const GROUP_FILLS: Readonly<Record<string, string>> = {
  blue: '#c3e0ff',
  orange: '#f0d3bf',
  purple: '#e3d5ff',
  yellow: '#f0dcbf',
  teal: '#bfe3df',
  tan: '#e5d9ce',
  pink: '#ffcbe6',
};

const BUG_PATH_STYLE = 'stroke:#1680f3,stroke-width:2.5px';

/** Adds a fill for each group color and a border for the bug path, which the engine leaves to the renderer, ahead of its own bug marks so a mark still shows over a fill. */
function colored(chart: string): string {
  const fills = Object.entries(GROUP_FILLS).map(
    ([group, fill]) => `  classDef ${group} fill:${fill},color:${TEXT_ON_A_FILL}`,
  );
  const styles = [`  classDef bugPath ${BUG_PATH_STYLE}`, ...fills].join('\n');
  return chart.replace(DIAGRAM_HEADER, `${DIAGRAM_HEADER}${styles}\n`);
}

const INTRO = [
  '# Statechart',
  '',
  "How a gardener moves through the Trellis journal, and how a task on today's page moves. Each chart comes from a TLA+ model. TLC, a model checker, walks every state the model can reach and checks each rule in every one of them. A rule is a promise the journal makes to a gardener. Sign-in is the cover, in flight.",
  '',
  `The models are in \`${MODELS_FOLDER}\`. \`pnpm statechart\` writes this file again. \`pnpm statechart:check\` fails when this file is out of date. It also fails when a rule breaks that \`${MODELS_FILE}\` does not list as broken, or when a listed rule starts to hold.`,
];

function brokenRuleLines(
  name: string,
  path: readonly string[],
  model: StateModel,
): readonly string[] {
  const why = model.knownBreaks[name];
  return [
    `- ✗ \`${name}\` breaks. ${model.rules[name] ?? ''} The shortest path:`,
    '',
    ...path.map((step) => `  ${step}`),
    ...(why === undefined ? [] : ['', `  Why: ${why}`]),
    '',
  ];
}

function ruleLines(name: string, model: StateModel, report: ModelReport): readonly string[] {
  const path = report.breaks.get(name);
  if (path !== undefined) return brokenRuleLines(name, path, model);
  const sentence = model.rules[name] ?? '';
  if (report.holds.includes(name)) return [`- ✓ \`${name}\` holds. ${sentence}`];
  return [`- ? \`${name}\` was not checked. ${sentence}`];
}

function modelSection({ model, chart, report }: CheckedModel): readonly string[] {
  const rules = Object.keys(model.rules).flatMap((name) => ruleLines(name, model, report));
  return [
    '',
    `## ${model.title}`,
    '',
    model.about,
    '',
    '```mermaid',
    colored(chart).trimEnd(),
    '```',
    '',
    report.reached,
    '',
    '### Rules',
    '',
    ...rules,
    '',
    '### What the model leaves out',
    '',
    ...model.leftOut.map((line) => `- ${line}`),
  ];
}

export function statechartDocument(
  checked: readonly CheckedModel[],
  routeSection: readonly string[] = [],
): string {
  return [...INTRO, ...checked.flatMap(modelSection), ...routeSection, ''].join('\n');
}

function unnamedRules({ model, report }: CheckedModel): readonly string[] {
  const reported = [...report.breaks.keys(), ...report.holds, ...report.unchecked];
  return reported
    .filter((rule) => !Object.hasOwn(model.rules, rule))
    .map((rule) => `${model.spec}: give ${rule} a sentence in ${MODELS_FILE}.`);
}

function staleSentences({ model, report }: CheckedModel): readonly string[] {
  const reported = new Set([...report.breaks.keys(), ...report.holds, ...report.unchecked]);
  return Object.keys(model.rules)
    .filter((rule) => !reported.has(rule))
    .map(
      (rule) =>
        `${model.spec}: ${MODELS_FILE} has a sentence for ${rule}, which the model does not check.`,
    );
}

function changedBreaks({ model, report }: CheckedModel): readonly string[] {
  const fresh = [...report.breaks.keys()]
    .filter((rule) => !Object.hasOwn(model.knownBreaks, rule))
    .map((rule) => `${model.spec}: ${rule} breaks. Its path is in ${STATECHART_PATH}.`);
  const mended = Object.keys(model.knownBreaks)
    .filter((rule) => !report.breaks.has(rule))
    .map(
      (rule) => `${model.spec}: ${rule} now holds. Take it out of knownBreaks in ${MODELS_FILE}.`,
    );
  return [...fresh, ...mended];
}

const CHART_LABEL = /^\s*s\d+(?: --> s\d+)?: (.*)$/;

/** Lists the chart labels that hold a colon, which Mermaid's state diagram parser cannot read, so the chart would not render. */
function unreadableLabels({ model, chart }: CheckedModel): readonly string[] {
  return chart
    .split('\n')
    .map((line) => CHART_LABEL.exec(line)?.[1] ?? '')
    .filter((label) => label.includes(':'))
    .map(
      (label) =>
        `${model.spec}: Mermaid cannot read the colon in "${label}". Reword it in the view.`,
    );
}

/** Lists why a model's result cannot stand: a rule with no sentence, a new break, a break that mended, a rule TLC never reached, or a label Mermaid cannot read. */
export function faultsIn(checked: CheckedModel): readonly string[] {
  const unchecked = checked.report.unchecked.map(
    (rule) => `${checked.model.spec}: TLC did not check ${rule}. Make the model smaller.`,
  );
  return [
    ...unnamedRules(checked),
    ...staleSentences(checked),
    ...changedBreaks(checked),
    ...unchecked,
    ...unreadableLabels(checked),
  ];
}
