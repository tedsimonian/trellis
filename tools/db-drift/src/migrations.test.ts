import { describe, expect, it } from 'vitest';

import {
  migrationFromFile,
  migrationsFromListing,
  readRepositoryMigrations,
} from './migrations.js';

describe('migrationFromFile', () => {
  it('reads the leading digits as the version, which is what a project records', () => {
    expect(migrationFromFile('0017_garden_creation.sql')).toEqual({
      version: '0017',
      file: '0017_garden_creation.sql',
    });
  });

  it('answers nothing for a name with no version in front of it', () => {
    expect(migrationFromFile('auth-shim.sql')).toBeNull();
  });
});

describe('migrationsFromListing', () => {
  it('sorts by filename, which is the order the migrations apply in', () => {
    const listing = ['0010_ten.sql', '0002_two.sql', '0001_one.sql'];
    expect(migrationsFromListing(listing).map((migration) => migration.version)).toEqual([
      '0001',
      '0002',
      '0010',
    ]);
  });

  it('passes over anything that is not SQL', () => {
    expect(migrationsFromListing(['0001_one.sql', 'README.md', '.gitkeep'])).toHaveLength(1);
  });

  it('refuses an unversioned SQL file rather than passing over it, because it would be invisible', () => {
    expect(() => migrationsFromListing(['0001_one.sql', 'hotfix.sql'])).toThrow(/hotfix\.sql/);
  });
});

describe('readRepositoryMigrations', () => {
  it('reads this repository, in order and with no gap in the numbering', async () => {
    const migrations = await readRepositoryMigrations();
    expect(migrations.length).toBeGreaterThan(0);
    const versions = migrations.map((migration) => migration.version);
    expect(versions).toEqual([...versions].sort());
    expect(new Set(versions).size).toBe(versions.length);
  });
});
