import { describe, expect, it } from 'vitest';

import { sqlStatementsIn } from './sql-statements.js';

describe('sqlStatementsIn', () => {
  it('splits on the semicolons between statements', () => {
    expect(sqlStatementsIn('create table a (); create table b ();')).toEqual([
      'create table a ()',
      'create table b ()',
    ]);
  });

  it('keeps a statement that carries no trailing semicolon', () => {
    expect(sqlStatementsIn('create table a ()')).toEqual(['create table a ()']);
  });

  it('collapses whitespace, so a reflowed file is the same SQL', () => {
    expect(sqlStatementsIn('create\n  table\n\n  a ();')).toEqual(['create table a ()']);
  });

  it('drops a line comment, because a comment cannot change a schema', () => {
    expect(sqlStatementsIn('-- what this is for\ncreate table a ();')).toEqual([
      'create table a ()',
    ]);
  });

  it('drops a block comment', () => {
    expect(sqlStatementsIn('/* why\n   it is here */ create table a ();')).toEqual([
      'create table a ()',
    ]);
  });

  it('keeps a semicolon inside a string, which would otherwise split one statement into two', () => {
    expect(sqlStatementsIn("insert into a values ('one; two');")).toEqual([
      "insert into a values ('one; two')",
    ]);
  });

  it('reads a doubled quote as an escape rather than as the end of the string', () => {
    expect(sqlStatementsIn("insert into a values ('it''s; here');")).toEqual([
      "insert into a values ('it''s; here')",
    ]);
  });

  it('keeps a semicolon inside a quoted identifier', () => {
    expect(sqlStatementsIn('create table "odd; name" ();')).toEqual([
      'create table "odd; name" ()',
    ]);
  });

  it('keeps a whole dollar-quoted body, which is where every function in this repository lives', () => {
    const sql = 'create function f() returns void as $$ begin perform 1; end $$ language plpgsql;';
    expect(sqlStatementsIn(sql)).toEqual([
      'create function f() returns void as $$ begin perform 1; end $$ language plpgsql',
    ]);
  });

  it('keeps a tagged dollar quote, closing it on its own tag', () => {
    expect(sqlStatementsIn('do $body$ select 1; $body$;')).toEqual(['do $body$ select 1; $body$']);
  });

  it('does not read a string opened inside a comment as a string', () => {
    expect(sqlStatementsIn("-- a gardener's bed\ncreate table a ();")).toEqual([
      'create table a ()',
    ]);
  });

  it('reads a file and the statements a project recorded running it as the same SQL', () => {
    // This is the whole point of the module. The Supabase CLI splits a file into
    // statements, keeps the comment above each one, and drops the trailing
    // semicolon before it stores them.
    const file = '-- one\ncreate table a ();\n\n-- two\ncreate table b ();\n';
    const recorded = ['-- one\ncreate table a ()', '-- two\ncreate table b ()'];
    expect(sqlStatementsIn(file)).toEqual(
      sqlStatementsIn(recorded.map((statement) => `${statement};`).join('\n')),
    );
  });
});
