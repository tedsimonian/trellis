import type { CropRecord } from '../../schema.js';

export type Push = (rule: string, path: string, message: string) => void;

export type RecordRule = (crop: CropRecord, push: Push) => void;
