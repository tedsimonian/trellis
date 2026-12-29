import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { REPO_ROOT } from '@trellis/config';

const APP_PACKAGE = 'trellis-app';
const APP_MANIFEST = 'native/package.json';
const CHANGESET_DIR = '.changeset';
const PRE_MODE = '.changeset/pre.json';
const CHANGELOG = 'CHANGELOG.md';
const NATIVE_CHANGELOG = 'native/CHANGELOG.md';
const SUCCESS = 0;
const FAILURE = 1;
const BUMP = /^(major|minor|patch)$/;
const BETA_LABEL = /-beta(?:\.\d+)?$/;
const BETA_TAG = 'beta';
const ENGINEERING =
  /\b(refactor|eslint|changeset|changelog|typescript|pull request|github|commit hash|package\.json)\b|@trellis\/|`[^`]+`|\.(?:tsx?|mjs|kts)\b/i;

interface ChangesetFile {
  readonly file: string;
  readonly releases: Readonly<Record<string, string>>;
  readonly summary: string;
}

function git(args: readonly string[]): string {
  return execFileSync('git', [...args], { cwd: REPO_ROOT, encoding: 'utf8' }).trim();
}

function readText(relative: string): string {
  return readFileSync(path.join(REPO_ROOT, relative), 'utf8');
}

function writeText(relative: string, text: string): void {
  writeFileSync(path.join(REPO_ROOT, relative), text);
}

function manifestVersion(relative: string): string {
  return firstMatch(readText(relative), /"version": "([^"]+)"/, `${relative} version`);
}

function appVersion(): string {
  return manifestVersion(APP_MANIFEST);
}

function firstMatch(text: string, pattern: RegExp, label: string): string {
  const match = pattern.exec(text);
  const value = match?.[1];
  if (value === undefined) throw new Error(`Could not read ${label}.`);
  return value;
}

/** Reads the versions each crash-reporting surface would attach to an event. */
function shippedVersions(): Readonly<Record<string, string>> {
  return {
    'package.json': manifestVersion('package.json'),
    'native/androidApp/build.gradle.kts': firstMatch(
      readText('native/androidApp/build.gradle.kts'),
      /versionName = "([^"]+)"/,
      'the Android versionName',
    ),
    'native/iosApp/Trellis/Info.plist': firstMatch(
      readText('native/iosApp/Trellis/Info.plist'),
      /<key>CFBundleShortVersionString<\/key>\s*<string>([^<]+)<\/string>/,
      'the iOS CFBundleShortVersionString',
    ),
    'admin/public/crash-release': readText('admin/public/crash-release').trim(),
    'landing/crash-release': readText('landing/crash-release').trim(),
  };
}

function unquoted(value: string): string {
  return value.replaceAll('"', '').replaceAll("'", '').trim();
}

function parseReleaseLine(file: string, line: string): readonly [string, string] | undefined {
  const trimmed = line.trim();
  if (trimmed.length === 0) return undefined;
  const colon = trimmed.indexOf(':');
  if (colon < 1) {
    throw new Error(`${file} has a frontmatter line Changesets cannot read: ${line}`);
  }
  return [unquoted(trimmed.slice(0, colon)), unquoted(trimmed.slice(colon + 1))];
}

function parseChangeset(file: string, text: string): ChangesetFile {
  const match = /^---\n(?:([\s\S]*?)\n)?---\n?([\s\S]*)$/.exec(text);
  if (match === null) throw new Error(`${file} is not a changeset.`);
  const releases = Object.fromEntries(
    (match[1] ?? '').split('\n').flatMap((line) => {
      const parsed = parseReleaseLine(file, line);
      return parsed === undefined ? [] : [parsed];
    }),
  );
  return { file, releases, summary: (match[2] ?? '').trim() };
}

function changesetFiles(): readonly ChangesetFile[] {
  return readdirSync(path.join(REPO_ROOT, CHANGESET_DIR))
    .filter((name) => name.endsWith('.md'))
    .map((name) => parseChangeset(name, readText(path.join(CHANGESET_DIR, name))));
}

function emptyChangesetFaults(changeset: ChangesetFile): readonly string[] {
  if (Object.keys(changeset.releases).length > 0) return [];
  if (changeset.summary.length === 0) return [];
  return [`${changeset.file} is empty of packages but still has a summary.`];
}

function bumpFaults(changeset: ChangesetFile): readonly string[] {
  const names = Object.keys(changeset.releases);
  if (names.length === 1 && names[0] === APP_PACKAGE) return [];
  return [`${changeset.file} must bump only ${APP_PACKAGE}.`];
}

function summaryFaults(changeset: ChangesetFile): readonly string[] {
  if (changeset.summary.length === 0) {
    return [`${changeset.file} needs a note a gardener can read.`];
  }
  if (!ENGINEERING.test(changeset.summary)) return [];
  return [`${changeset.file} reads like an engineering note. Write what a gardener would see.`];
}

function noteFaults(changeset: ChangesetFile): readonly string[] {
  if (Object.keys(changeset.releases).length === 0) return emptyChangesetFaults(changeset);
  const bump = changeset.releases[APP_PACKAGE];
  const declared =
    bump !== undefined && BUMP.test(bump)
      ? []
      : [`${changeset.file} must declare a major, minor or patch bump of ${APP_PACKAGE}.`];
  return [...bumpFaults(changeset), ...declared, ...summaryFaults(changeset)];
}

function mergeBase(): string {
  for (const ref of ['origin/main', 'main']) {
    try {
      return git(['merge-base', 'HEAD', ref]);
    } catch {
      continue;
    }
  }
  throw new Error('Need origin/main or main to see whether this branch changed the app.');
}

function namesAChangeset(paths: string): boolean {
  return paths.split('\n').some((file) => /^\.changeset\/[^/]+\.md$/.test(file));
}

function addedChangesetOnBranch(): boolean {
  const committed = git([
    'diff',
    '--name-only',
    '--diff-filter=A',
    `${mergeBase()}...HEAD`,
    '--',
    CHANGESET_DIR,
  ]);
  const dirty = git(['status', '--porcelain', '--', CHANGESET_DIR]);
  return namesAChangeset(committed) || dirty.length > 0;
}

function branchChanged(): boolean {
  const committed = git(['diff', '--name-only', `${mergeBase()}...HEAD`]);
  const dirty = git(['status', '--porcelain']);
  return committed.length > 0 || dirty.length > 0;
}

function versionOnBase(): string | undefined {
  try {
    return firstMatch(
      git(['show', `${mergeBase()}:${APP_MANIFEST}`]),
      /"version": "([^"]+)"/,
      `${APP_MANIFEST} version`,
    );
  } catch {
    return undefined;
  }
}

function versionChangedSinceBase(): boolean {
  const before = versionOnBase();
  return before !== undefined && before !== appVersion();
}

function versionFaults(version: string): readonly string[] {
  return Object.entries(shippedVersions()).flatMap(([file, shipped]) =>
    shipped === version ? [] : [`${file} ships ${shipped}, and package.json is ${version}.`],
  );
}

interface PreMode {
  readonly mode: string;
  readonly tag: string;
}

function readPreMode(): PreMode | undefined {
  try {
    return JSON.parse(readText(PRE_MODE)) as PreMode;
  } catch {
    return undefined;
  }
}

function preIsBeta(pre: PreMode | undefined): boolean {
  return pre?.mode === 'pre' && pre.tag === BETA_TAG;
}

function missingBetaLabel(version: string): readonly string[] {
  return BETA_LABEL.test(version) ? [] : [`The app is in beta, and ${version} has no beta label.`];
}

function unexpectedBetaLabel(version: string): readonly string[] {
  return version.includes('-beta')
    ? [
        'The app version is a beta, and Changesets is not in beta pre mode. Run pnpm changeset pre enter beta.',
      ]
    : [];
}

/** Keeps the beta label on the shipped version while Changesets is in beta pre mode. */
function betaFaults(version: string): readonly string[] {
  return preIsBeta(readPreMode()) ? missingBetaLabel(version) : unexpectedBetaLabel(version);
}

function report(faults: readonly string[], advice: string): number {
  if (faults.length === 0) return SUCCESS;
  console.error('The app release notes are not ready:\n');
  for (const fault of faults) console.error(`  ${fault}`);
  console.error(`\n${advice}`);
  return FAILURE;
}

function missingChangesetFaults(): readonly string[] {
  if (!branchChanged() || addedChangesetOnBranch() || versionChangedSinceBase()) return [];
  return [
    'This branch has no changeset. Run pnpm changeset, bump trellis-app, and write a note a gardener would read. Use pnpm changeset --empty when nothing a gardener sees has changed.',
  ];
}

/** Checks that shipped versions match, and that this branch declares a user-facing bump. */
function check(): number {
  const version = appVersion();
  const faults = [
    ...versionFaults(version),
    ...betaFaults(version),
    ...changesetFiles().flatMap((changeset) => noteFaults(changeset)),
    ...missingChangesetFaults(),
  ];
  const status = report(
    faults,
    'A pull request declares its bump in a .changeset file. Notes in CHANGELOG.md are what a store listing can post.',
  );
  if (status !== SUCCESS) return status;
  console.log(`App version ${version} matches the Android, iOS, admin and landing builds.`);
  return pendingChangesetStatus();
}

/** Skips changeset status when this branch already bumped the app version. */
function pendingChangesetStatus(): number {
  if (versionChangedSinceBase()) return SUCCESS;
  try {
    execFileSync('pnpm', ['exec', 'changeset', 'status', '--since', 'origin/main'], {
      cwd: REPO_ROOT,
      stdio: 'inherit',
    });
    return SUCCESS;
  } catch {
    return FAILURE;
  }
}

function replaceOnce(edit: {
  readonly text: string;
  readonly pattern: RegExp;
  readonly replacement: string;
  readonly label: string;
}): string {
  if (!edit.pattern.test(edit.text)) throw new Error(`Could not write ${edit.label}.`);
  return edit.text.replace(edit.pattern, edit.replacement);
}

function nextBuildNumber(current: string): string {
  const value = Number.parseInt(current, 10);
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`Build number ${current} is not a count.`);
  }
  return String(value + 1);
}

function raisedAndroidBuild(gradle: string): string {
  const current = firstMatch(gradle, /versionCode = (\d+)/, 'the Android versionCode');
  return replaceOnce({
    text: gradle,
    pattern: /versionCode = \d+/,
    replacement: `versionCode = ${nextBuildNumber(current)}`,
    label: 'the Android versionCode',
  });
}

function raisedIosBuild(plist: string): string {
  const current = firstMatch(
    plist,
    /<key>CFBundleVersion<\/key>\s*<string>([^<]+)<\/string>/,
    'the iOS build number',
  );
  return replaceOnce({
    text: plist,
    pattern: /(<key>CFBundleVersion<\/key>\s*<string>)[^<]+(<\/string>)/,
    replacement: `$1${nextBuildNumber(current)}$2`,
    label: 'the iOS build number',
  });
}

/** Copies the app version into every crash-reporting surface, and raises the store build numbers. */
function sync(): number {
  const version = appVersion();
  const gradle = readText('native/androidApp/build.gradle.kts');
  const previous = firstMatch(gradle, /versionName = "([^"]+)"/, 'the Android versionName');
  let nextGradle = replaceOnce({
    text: gradle,
    pattern: /versionName = "[^"]+"/,
    replacement: `versionName = "${version}"`,
    label: 'the Android versionName',
  });
  let nextPlist = replaceOnce({
    text: readText('native/iosApp/Trellis/Info.plist'),
    pattern: /(<key>CFBundleShortVersionString<\/key>\s*<string>)[^<]+(<\/string>)/,
    replacement: `$1${version}$2`,
    label: 'the iOS marketing version',
  });
  if (previous !== version) {
    nextGradle = raisedAndroidBuild(nextGradle);
    nextPlist = raisedIosBuild(nextPlist);
  }
  writeText('native/androidApp/build.gradle.kts', nextGradle);
  writeText('native/iosApp/Trellis/Info.plist', nextPlist);
  writeText('admin/public/crash-release', `${version}\n`);
  writeText('landing/crash-release', `${version}\n`);
  writeRootVersion(version);
  const notes = gardenerChangelog(storeChangelog());
  writeText(CHANGELOG, notes);
  writeText(NATIVE_CHANGELOG, notes);
  console.log(`Shipped app version ${version} on Android, iOS, admin and landing.`);
  return SUCCESS;
}

function writeRootVersion(version: string): void {
  writeText(
    'package.json',
    replaceOnce({
      text: readText('package.json'),
      pattern: /"version": "[^"]+"/,
      replacement: `"version": "${version}"`,
      label: 'the root package version',
    }),
  );
}

function storeChangelog(): string {
  try {
    return readText(NATIVE_CHANGELOG);
  } catch {
    return readText(CHANGELOG);
  }
}

/** Drops the Major, Minor and Patch headings Changesets writes, so the changelog stays store-ready. */
function gardenerChangelog(text: string): string {
  return text
    .replace(/^# trellis-app$/m, '# Trellis')
    .split('\n')
    .filter((line) => !/^### (?:Major|Minor|Patch) Changes$/.test(line))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n');
}

export function run(argv: readonly string[]): Promise<number> {
  const command = argv[2] ?? 'check';
  if (command === 'sync') return Promise.resolve(sync());
  if (command === 'check') return Promise.resolve(check());
  throw new Error('Use check or sync.');
}
