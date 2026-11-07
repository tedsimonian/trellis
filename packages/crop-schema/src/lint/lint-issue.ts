export interface LintIssue {
  readonly rule: string;
  readonly crop: string;
  readonly path: string;
  readonly message: string;
}
