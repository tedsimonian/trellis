export interface ModelReport {
  readonly reached: string;
  readonly breaks: ReadonlyMap<string, readonly string[]>;
  readonly holds: readonly string[];
  readonly unchecked: readonly string[];
}

const BREAKS_SUFFIX = ' breaks';

const HOLDS_HEADING = 'Rules that hold';

const UNCHECKED_HEADING = 'Rules not checked';

const PATH_STEP = /^\d+\. /;

const RULE_SEPARATOR = ', ';

const REACHED_PREFIX = 'TLC reached';

function ruleList(lines: readonly string[]): readonly string[] {
  const [names = ''] = lines;
  return names === '' ? [] : names.split(RULE_SEPARATOR);
}

interface Section {
  readonly heading: string;
  readonly lines: readonly string[];
}

function sectionOf(text: string): Section {
  const [heading = '', ...lines] = text.trim().split('\n');
  return { heading, lines };
}

function brokenRules(sections: readonly Section[]): ReadonlyMap<string, readonly string[]> {
  return new Map(
    sections
      .filter(({ heading }) => heading.endsWith(BREAKS_SUFFIX))
      .map(({ heading, lines }) => [
        heading.slice(0, -BREAKS_SUFFIX.length),
        lines.filter((line) => PATH_STEP.test(line)),
      ]),
  );
}

/** Reads the report the statechart engine prints: its first lines, then one `## ` section for each break and each list of rules. */
export function parsedReport(text: string): ModelReport {
  const [preamble = '', ...rest] = text.split(/^## /m);
  const sections = rest.map(sectionOf);
  const listed = (heading: string): readonly string[] =>
    ruleList(sections.find((section) => section.heading === heading)?.lines ?? []);
  const reached = preamble.split('\n').find((line) => line.startsWith(REACHED_PREFIX)) ?? '';
  return {
    reached,
    breaks: brokenRules(sections),
    holds: listed(HOLDS_HEADING),
    unchecked: listed(UNCHECKED_HEADING),
  };
}
