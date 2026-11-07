import type { Database, Json } from './generated/database.types.js';

type Tables = Database['public']['Tables'];

export type TableName = keyof Tables;

type RowOf<TTable extends TableName> = Tables[TTable]['Row'];

export interface Embed {
  readonly table: TableName;
  readonly embeds?: Embeds;
}

export type Embeds = Readonly<Record<string, Embed>>;

export type NoEmbeds = Record<never, Embed>;

type HoldsAnyJson<TColumn> = [NonNullable<Json>] extends [NonNullable<TColumn>] ? true : false;

type AgreeingColumn<TValue, TColumn, TIsFiltered extends boolean> =
  HoldsAnyJson<TColumn> extends true
    ? TValue
    : [NonNullable<TValue>] extends [NonNullable<TColumn>]
      ? [null] extends [TColumn]
        ? [null] extends [TValue]
          ? TValue
          : TIsFiltered extends true
            ? TValue
            : never
        : [null] extends [TValue]
          ? never
          : TValue
      : never;

type AgreeingEmbed<TValue, TEmbed extends Embed> = TValue extends readonly (infer TElement)[]
  ? readonly AgreeingRow<TElement, TEmbed['table'], EmbedsOf<TEmbed>>[]
  : AgreeingRow<TValue, TEmbed['table'], EmbedsOf<TEmbed>>;

type EmbedsOf<TEmbed extends Embed> = TEmbed['embeds'] extends Embeds ? TEmbed['embeds'] : NoEmbeds;

type AgreeingRow<
  TSchemaRow,
  TTable extends TableName,
  TEmbeds extends Embeds,
  TFiltered extends string = never,
> = {
  [TKey in keyof TSchemaRow]: TKey extends keyof RowOf<TTable>
    ? AgreeingColumn<TSchemaRow[TKey], RowOf<TTable>[TKey], TKey extends TFiltered ? true : false>
    : TKey extends keyof TEmbeds
      ? AgreeingEmbed<TSchemaRow[TKey], TEmbeds[TKey]>
      : never;
};

export type RowAgreeing<
  TSchemaRow extends AgreeingRow<TSchemaRow, TTable, TEmbeds, TFiltered>,
  TTable extends TableName,
  TEmbeds extends Embeds = NoEmbeds,
  TFiltered extends string = never,
> = TSchemaRow;
