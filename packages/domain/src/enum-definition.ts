export interface EnumDefinition {
  readonly name: string;
  readonly scope: 'crop' | 'database' | 'engine' | 'shared';
  readonly valueType: 'string' | 'integer';
  readonly postgresType: string | null;
  readonly ordered: boolean;
  readonly summary: string;
  readonly values: readonly EnumValueDefinition[];
}

export interface EnumValueDefinition {
  readonly value: string | number;
  readonly rationale: string;
  readonly reserved: string | null;
}
