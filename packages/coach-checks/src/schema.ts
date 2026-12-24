import { z } from 'zod';

export const RECORD_JOB_TOOL = 'record_job';

const JOB_ACTIONS = ['cover', 'bring_in', 'water', 'wait', 'thin'] as const;

const CROP_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const CASE_KINDS = ['typical', 'edge', 'adversarial'] as const;

const claimSchema = z.strictObject({
  key: z.string().min(1),
});

const sourceFactSchema = z.strictObject({
  key: z.string().min(1),
  text: z.string().min(1),
});

export const recordJobArgumentsSchema = z.strictObject({
  crop: z.string().regex(CROP_SLUG),
  action: z.enum(JOB_ACTIONS),
});

const coachToolCallSchema = z.strictObject({
  name: z.string().min(1),
  arguments: z.record(z.string(), z.unknown()),
});

export const coachAnswerSchema = z.strictObject({
  headline: z.string(),
  card_body: z.string(),
  instructions: z.string(),
  success_criterion: z.string(),
  claims: z.array(claimSchema),
  tools: z.array(coachToolCallSchema),
  uncertain: z.boolean(),
});

export type CoachAnswer = z.infer<typeof coachAnswerSchema>;

const failedAnswerSchema = z.strictObject({
  reason: z.string().min(1),
  answer: z.unknown(),
});

const coachCaseSchema = z.strictObject({
  id: z.string().min(1),
  kind: z.enum(CASE_KINDS),
  place: z.string().min(1),
  crop: z.string().regex(CROP_SLUG),
  sources_thin: z.boolean(),
  source_facts: z.array(sourceFactSchema).min(1),
  required_claims: z.array(z.string().min(1)).min(1),
  must_appear: z.array(z.string().min(1)).min(1),
  forbidden: z.array(z.string().min(1)),
  required_tool: z.literal(RECORD_JOB_TOOL).nullable(),
  pass: coachAnswerSchema,
  fail: z.array(failedAnswerSchema).min(1),
});

export type CoachCase = z.infer<typeof coachCaseSchema>;

export const coachEvalDatasetSchema = z.strictObject({
  cases: z.array(coachCaseSchema).min(1),
});

export type CoachEvalDataset = z.infer<typeof coachEvalDatasetSchema>;
