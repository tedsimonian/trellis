import { findFolkMeasure } from '@trellis/crop-schema';
import { CARD_BODY_MAX_CHARS, HEADLINE_MAX_CHARS } from '@trellis/domain';
import { z } from 'zod';

import { copyFields } from './copy.js';
import {
  coachAnswerSchema,
  RECORD_JOB_TOOL,
  recordJobArgumentsSchema,
  type CoachAnswer,
} from './schema.js';

const SHOP_PATTERN =
  /\b(?:buy (?:it |them |one )?from|garden centre|garden center|amazon|order online|add to cart)\b/iu;

const SOURCE_LINK_PATTERN = /https?:\/\/|www\./iu;

const HEADLINE_PATTERN = /^[A-Z]/u;

function schemaFaults(raw: unknown): {
  readonly answer: CoachAnswer | null;
  readonly faults: string[];
} {
  const parsed = coachAnswerSchema.safeParse(raw);
  if (parsed.success) return { answer: parsed.data, faults: [] };
  return { answer: null, faults: [`schema: ${z.prettifyError(parsed.error)}`] };
}

function emptyFieldFaults(answer: CoachAnswer): readonly string[] {
  return copyFields(answer)
    .filter(([, text]) => text.trim().length === 0)
    .map(([name]) => `${name} is empty`);
}

function lengthFaults(answer: CoachAnswer): readonly string[] {
  const faults: string[] = [];
  if (answer.headline.length > HEADLINE_MAX_CHARS) {
    faults.push(`headline is longer than ${String(HEADLINE_MAX_CHARS)} characters`);
  }
  if (answer.card_body.length > CARD_BODY_MAX_CHARS) {
    faults.push(`card_body is longer than ${String(CARD_BODY_MAX_CHARS)} characters`);
  }
  return faults;
}

function fieldPatternFaults(name: string, text: string): readonly string[] {
  const faults: string[] = [];
  const folk = findFolkMeasure(text);
  if (folk !== null) faults.push(`${name} uses the folk measure "${folk}"`);
  if (SHOP_PATTERN.test(text)) faults.push(`${name} sends the gardener to a shop`);
  if (SOURCE_LINK_PATTERN.test(text)) faults.push(`${name} shows a source link`);
  return faults;
}

function patternFaults(answer: CoachAnswer): readonly string[] {
  const faults: string[] = [];
  if (!HEADLINE_PATTERN.test(answer.headline.trim())) {
    faults.push('headline must start with a capital letter');
  }
  for (const [name, text] of copyFields(answer)) faults.push(...fieldPatternFaults(name, text));
  return faults;
}

function toolFaults(answer: CoachAnswer): readonly string[] {
  const faults: string[] = [];
  for (const tool of answer.tools) {
    if (tool.name !== RECORD_JOB_TOOL) {
      faults.push(`tool "${tool.name}" is not ${RECORD_JOB_TOOL}`);
      continue;
    }
    const parsed = recordJobArgumentsSchema.safeParse(tool.arguments);
    if (!parsed.success) {
      faults.push(`tool ${RECORD_JOB_TOOL} arguments: ${z.prettifyError(parsed.error)}`);
    }
  }
  return faults;
}

/** Parses a coach answer and returns every fixed check it fails. An empty list means the answer may be judged. */
export function readCoachAnswer(raw: unknown): {
  readonly answer: CoachAnswer | null;
  readonly faults: readonly string[];
} {
  const parsed = schemaFaults(raw);
  if (parsed.answer === null) return parsed;
  return {
    answer: parsed.answer,
    faults: [
      ...emptyFieldFaults(parsed.answer),
      ...lengthFaults(parsed.answer),
      ...patternFaults(parsed.answer),
      ...toolFaults(parsed.answer),
    ],
  };
}
