-- The two settings that decide how the product writes a number down.
--
-- Design system amendment A6: length and temperature are chosen independently.
-- `profiles.unit_system` was one setting covering both, and one setting cannot
-- say what a Canadian gardener routinely reads, which is a bed in feet and a
-- night in Celsius. So the old column becomes the length half by name, and the
-- temperature half joins it.
--
-- The two Postgres types are deliberately not named alike, because they are not
-- the same kind of vocabulary. `unit_system` is a system covering length, area
-- and volume together. `temperature_unit` is one scale, and nothing else follows
-- from choosing it.
ALTER TABLE profiles RENAME COLUMN unit_system TO length_unit_system;

-- Both defaults are the world default rather than the amendment's default.
--
-- A6 gives the United States and Canada imperial and Fahrenheit, and a column
-- default cannot express that: the country is a property of a location, and a
-- profile exists before it has one. So the rule lives in one named function,
-- `defaultUnitPreferences(country)` in packages/domain/src/units.ts, which is
-- what account creation calls. The default here is the safety net under it, and
-- it is metric because that is what the storage is and what most of the world
-- reads.
ALTER TABLE profiles ADD COLUMN temperature_unit temperature_unit NOT NULL DEFAULT 'celsius';

-- Nothing here grants the signed-in client an UPDATE. That posture is deliberate
-- and 0006 states it: `authenticated` holds no UPDATE privilege anywhere, and its
-- one write goes through a function that re-checks ownership by hand. The write
-- path for these two columns is the same shape and belongs with the slice that
-- first reads or writes this database at run time, along with the profile row
-- itself, which nothing creates yet.
