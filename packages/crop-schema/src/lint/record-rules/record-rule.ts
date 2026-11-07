import type { CropRecord } from '../../schema.js';

export type Push = (rule: string, path: string, message: string) => void;

export type RecordRule = (record: CropRecord, push: Push) => void;
