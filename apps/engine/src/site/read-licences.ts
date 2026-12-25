import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { REPO_ROOT } from '@trellis/config';

import type { Licence } from './pages.js';

const NATIVE_DIR = path.join(REPO_ROOT, 'native');
const VERSION_CATALOG = path.join(NATIVE_DIR, 'gradle', 'libs.versions.toml');
const ANDROID_APP_BUILD = path.join(NATIVE_DIR, 'androidApp', 'build.gradle.kts');
const CAVEAT_FONT = path.join(NATIVE_DIR, 'androidApp', 'src', 'main', 'res', 'font', 'caveat.ttf');

const APACHE_2 = 'Apache-2.0';
const CAVEAT_LICENCE = 'SIL OFL 1.1';
const COMPOSE_BOM = '2026.12.00';
const COMPOSE_VERSIONS: Readonly<Record<string, string>> = {
  'androidx.compose.animation:animation': '1.13.1',
  'androidx.compose.foundation:foundation': '1.13.1',
  'androidx.compose.material3:material3': '1.5.0',
  'androidx.compose.ui:ui': '1.13.1',
  'androidx.compose.ui:ui-tooling-preview': '1.13.1',
};
const IMPLEMENTATION_ALIAS = /implementation\(libs\.([A-Za-z0-9.]+)\)/gu;
const IMPLEMENTATION_COORDINATE = /implementation\("([^"]+):([^"]+):([^"]+)"\)/gu;
const CATALOG_VERSION = /^([A-Za-z0-9]+)\s*=\s*"([^"]+)"/gmu;
const CATALOG_LIBRARY =
  /^([A-Za-z0-9-]+)\s*=\s*\{\s*module\s*=\s*"([^"]+)"(?:,\s*version\.ref\s*=\s*"([^"]+)")?\s*\}/gmu;
const FONT_VERSION = /Version ([0-9.]+)/u;

interface CatalogLibrary {
  readonly module: string;
  readonly versionRef: string | undefined;
}

/**
 * Reads the open-source packages the native Android and iOS apps ship.
 *
 * @returns those packages, sorted by name
 */
export async function readNativeLicences(): Promise<readonly Licence[]> {
  const catalog = await readFile(VERSION_CATALOG, 'utf8');
  const versions = catalogVersions(catalog);
  const libraries = catalogLibraries(catalog);
  const androidBuild = await readFile(ANDROID_APP_BUILD, 'utf8');
  const licences = [
    kotlinLicence(versions),
    caveatLicence(await readFile(CAVEAT_FONT)),
    ...aliasLicences(androidBuild, libraries, versions),
    ...coordinateLicences(androidBuild),
  ];
  return licences.sort((first, second) => first.name.localeCompare(second.name));
}

function catalogVersions(catalog: string): ReadonlyMap<string, string> {
  const versions = new Map<string, string>();
  for (const match of catalog.matchAll(CATALOG_VERSION)) {
    const name = match[1];
    const version = match[2];
    if (name !== undefined && version !== undefined) versions.set(name, version);
  }
  return versions;
}

function catalogLibraries(catalog: string): ReadonlyMap<string, CatalogLibrary> {
  const libraries = new Map<string, CatalogLibrary>();
  for (const match of catalog.matchAll(CATALOG_LIBRARY)) {
    const alias = match[1];
    const module = match[2];
    if (alias === undefined || module === undefined) continue;
    libraries.set(alias.replaceAll('-', '.'), { module, versionRef: match[3] });
  }
  return libraries;
}

function kotlinLicence(versions: ReadonlyMap<string, string>): Licence {
  return {
    name: 'org.jetbrains.kotlin:kotlin-stdlib',
    version: requiredVersion(versions, 'kotlin'),
    licence: APACHE_2,
  };
}

function caveatLicence(font: Buffer): Licence {
  const version = FONT_VERSION.exec(font.toString('utf16le'))?.[1];
  if (version === undefined) {
    throw new Error('The Caveat font file does not name its version.');
  }
  return { name: 'Caveat', version, licence: CAVEAT_LICENCE };
}

function aliasLicences(
  androidBuild: string,
  libraries: ReadonlyMap<string, CatalogLibrary>,
  versions: ReadonlyMap<string, string>,
): readonly Licence[] {
  return [...androidBuild.matchAll(IMPLEMENTATION_ALIAS)]
    .map((match) => match[1])
    .filter((alias): alias is string => alias !== undefined && alias !== 'androidx.compose.bom')
    .map((alias) => aliasLicence(alias, libraries, versions));
}

function aliasLicence(
  alias: string,
  libraries: ReadonlyMap<string, CatalogLibrary>,
  versions: ReadonlyMap<string, string>,
): Licence {
  const library = libraries.get(alias);
  if (library === undefined) {
    throw new Error(`The Android app names ${alias}, which the version catalog does not list.`);
  }
  return {
    name: library.module,
    version: libraryVersion(library, versions),
    licence: APACHE_2,
  };
}

function coordinateLicences(androidBuild: string): readonly Licence[] {
  return [...androidBuild.matchAll(IMPLEMENTATION_COORDINATE)].map(coordinateLicence);
}

function coordinateLicence(match: RegExpMatchArray): Licence {
  const group = match[1];
  const artifact = match[2];
  const version = match[3];
  if (group === undefined || artifact === undefined || version === undefined) {
    throw new Error('The Android app names a package without a group, artifact, and version.');
  }
  return { name: `${group}:${artifact}`, version, licence: APACHE_2 };
}

function libraryVersion(library: CatalogLibrary, versions: ReadonlyMap<string, string>): string {
  if (library.versionRef !== undefined) return requiredVersion(versions, library.versionRef);
  const bom = requiredVersion(versions, 'composeBom');
  if (bom !== COMPOSE_BOM) {
    throw new Error(
      `The Compose BOM is ${bom}. Refresh the resolved Compose versions the licences page lists.`,
    );
  }
  const version = COMPOSE_VERSIONS[library.module];
  if (version === undefined) {
    throw new Error(`No resolved version is listed for ${library.module}.`);
  }
  return version;
}

function requiredVersion(versions: ReadonlyMap<string, string>, name: string): string {
  const version = versions.get(name);
  if (version === undefined) {
    throw new Error(`The native version catalog does not name ${name}.`);
  }
  return version;
}
