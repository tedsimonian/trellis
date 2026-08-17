import { parseIsoDate } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { candidateForTemplate, METRIC_UNITS, taskProse } from './fixtures.test-helper.js';
import { synthesise } from './synthesise.js';
import { TEMPLATES } from './templates.js';

/**
 * A container label is whatever the gardener answered, so it may be plural.
 *
 * Onboarding builds the label out of a count and a noun: `spaceLabelFor` picks
 * the plural noun above one and `containerPhrase` puts the count word in front
 * of it, so a gardener who answered "three grow bags" gets a container label of
 * exactly that. Five templates then wrote the label in front of a verb that
 * agrees with a singular subject, and the day's card read "The three grow bags
 * needs about 3/4 in of water."
 *
 * The cure is phrasing rather than machinery. Most of the catalogue already
 * writes the label inside a prepositional phrase, such as "Sow thinly in the
 * {container_label}" or "About {water_depth} over the {container_label}", where
 * the sentence reads the same however many containers there are. This gate holds
 * every template to that shape: where the label heads a clause, the word after
 * it must not be one English inflects for number.
 *
 * `copy-length.test.ts` beside this one measures length only, which is why it
 * never saw this.
 *
 * What this gate does not check is pronoun reference. A sentence can say "the
 * grow bags ... no rain reaches it" with no verb anywhere near the label, and
 * telling that "it" apart from one that refers to something else needs a parser
 * rather than a word list. Those stay a reading job at review time.
 */

/**
 * Two labels for one container, in the shape onboarding writes them.
 *
 * Taken from `spaceLabelFor`'s own output rather than invented: a count word in
 * front of the singular or plural noun, lowercased, which is what
 * `apps/app/src/onboarding/space.ts` stores on the container. Stated here rather
 * than imported because that module belongs to the phone app and this package
 * runs underneath it. Every template is rendered against both, so a sentence that
 * only reads correctly for one of them is a sentence this catalogue may not
 * carry.
 */
const CONTAINER_LABELS: Readonly<Record<string, string>> = {
  singular: 'one grow bag',
  plural: 'three grow bags',
};

/**
 * The verbs English inflects for the number of their subject.
 *
 * A closed list rather than a pattern, for the same reason `PAST_TENSE_OPENERS`
 * in `copy-length.test.ts` is a closed list: English marks the third person
 * singular with the same trailing `s` that marks a plural noun, so nothing can
 * tell "needs" from "leaves" without already knowing which one is the verb.
 * Every entry is a form this catalogue has carried or the obvious next one a
 * writer would reach for. Add to it when a new template wants a verb it does not
 * hold, and never loosen the phrasing rule to let one through.
 */
const NUMBER_INFLECTED_VERBS: readonly string[] = [
  'is',
  'are',
  'was',
  'were',
  'has',
  'have',
  'does',
  'do',
  'needs',
  'need',
  'takes',
  'take',
  'holds',
  'hold',
  'gets',
  'get',
  'wants',
  'want',
  'sits',
  'sit',
  'stands',
  'stand',
  'goes',
  'go',
  'comes',
  'come',
  'looks',
  'look',
  'stays',
  'stay',
];

/**
 * Where a clause begins, which is the only position the label is its subject.
 *
 * The start of a field, the start of a line, or the start of a sentence. A label
 * anywhere a preposition puts it is not the subject, which is why "the
 * {plant_name} in the {container_label} is ready" is correct as written however
 * many containers there are, and why this pattern will not match it.
 */
const CLAUSE_HEAD = String.raw`(?:^|\n|[.!?]\s+)The `;

/**
 * Every verb the rendered prose makes the container label the subject of.
 *
 * @param lines - The rendered lines a gardener reads.
 * @param label - The container label those lines were rendered with.
 * @returns The word following each clause-heading use of the label.
 */
function verbsGovernedByTheLabel(lines: readonly string[], label: string): readonly string[] {
  const pattern = new RegExp(`${CLAUSE_HEAD}${escapeForPattern(label)}\\s+(\\w+)`, 'g');
  return lines.flatMap((line) => [...line.matchAll(pattern)].map((match) => match[1] ?? ''));
}

/** The label as a literal inside a pattern, since a gardener may type punctuation. */
function escapeForPattern(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

describe('a container label the gardener may have written in the plural', () => {
  for (const [plurality, label] of Object.entries(CONTAINER_LABELS)) {
    it.each(TEMPLATES.map((template) => [template.id, template] as const))(
      `phrases %s neutrally against a ${plurality} label`,
      (_id, template) => {
        const task = synthesise(
          candidateForTemplate(template, { container_label: label }),
          parseIsoDate('2027-04-15'),
          METRIC_UNITS,
        );
        for (const verb of verbsGovernedByTheLabel(taskProse(task), label)) {
          expect(NUMBER_INFLECTED_VERBS).not.toContain(verb);
        }
      },
    );
  }

  it('is looking at the sentences that actually broke', () => {
    // The guard against a gate that passes because it matches nothing. The five
    // sentences of the walkthrough finding all had the shape "The <label>
    // <inflected verb>", so the detector has to see that shape when it is put in
    // front of it, whichever template it came from.
    const brokenSentences = [
      'The three grow bags needs about that much water.',
      'Do this today. The three grow bags takes about that much compost.',
      'The three grow bags holds about that much.',
    ];
    for (const sentence of brokenSentences) {
      const [verb] = verbsGovernedByTheLabel([sentence], 'three grow bags');
      expect(NUMBER_INFLECTED_VERBS).toContain(verb);
    }
  });
});
