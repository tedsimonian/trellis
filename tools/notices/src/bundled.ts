import { readdir } from 'node:fs/promises';
import path from 'node:path';

import { REPO_ROOT } from '@trellis/config';

import { readFontIdentity } from './font.js';
import { committedLicenceText } from './licence-file.js';
import type { Notice } from './notice.js';

/**
 * The things the app carries that no dependency tree names.
 *
 * Two fonts, one picture and one weather service, which are exactly the four
 * `docs/licensing.md` records as reaching an installed build. They cannot be
 * read off `pnpm licenses list`, because none of them is a package, so they are
 * declared here: what each one is, and where its terms are published.
 *
 * **What is declared is which terms apply, and nothing that a file already
 * answers.** A font's name, release, copyright line and licence address are
 * read out of the font itself, and its licence text is read out of the file
 * committed beside it. So this table names files and terms, never figures.
 *
 * **A font committed beside these that no entry claims fails the generator.**
 * That is the one way this table can rot: a third face arrives as a file in
 * `apps/app/assets/fonts` and gets registered, and nothing else in the
 * repository would notice that it shipped without the notice its licence asks
 * for. The licence file cannot be the gate, because neither of the two here is
 * named after a licence: they are named after the face they belong to.
 */

/** Where the bundled faces and their licence files live, from the repository root. */
const FONT_DIR = 'apps/app/assets/fonts';

/**
 * What a font file is called.
 *
 * The four container formats a React Native app could bundle. `expo-font`
 * registers whatever it is given, so the extension is the only thing that says
 * a file in this directory is a face rather than a note about one.
 */
const FONT_FILE = /\.(?:ttf|otf|ttc|woff2?)$/i;

/** A font this app bundles, whose notice is read out of the file. */
interface BundledFont {
  readonly kind: 'font';
  readonly id: string;
  /** What the terms are called, as `docs/licensing.md` names them. */
  readonly terms: string;
  /** The font itself, from the repository root. */
  readonly file: string;
  /** The licence committed beside it, from the repository root. */
  readonly licenceFile: string;
}

/** Something the app carries under terms that are published rather than shipped. */
interface BundledTerms {
  readonly kind: 'terms';
  readonly id: string;
  /** What the thing is called. */
  readonly name: string;
  /** What the terms are called, as their own publisher names them. */
  readonly terms: string;
  /** Where those terms are published. */
  readonly origin: string;
}

type BundledSource = BundledFont | BundledTerms;

/**
 * The four, in the order the screen states them.
 *
 * The two faces first, because they are the two files the Open Font Licence
 * has something to ask of. Then Google's mark, whose terms are branding rules
 * rather than a licence and are a release gate in their own right. Then the
 * weather, which is the one entry that is about data rather than about a file
 * in the binary: Open-Meteo asks for attribution wherever its numbers are
 * shown, and every number in the product is one of them.
 */
const BUNDLED: readonly BundledSource[] = [
  {
    kind: 'font',
    id: 'source-serif-4',
    terms: 'SIL Open Font Licence 1.1',
    file: `${FONT_DIR}/SourceSerif4-Semibold.ttf`,
    licenceFile: `${FONT_DIR}/SourceSerif4-LICENSE.md`,
  },
  {
    kind: 'font',
    id: 'google-sans',
    terms: 'SIL Open Font Licence 1.1',
    file: `${FONT_DIR}/GoogleSans-Medium.ttf`,
    licenceFile: `${FONT_DIR}/GoogleSans-OFL.txt`,
  },
  {
    kind: 'terms',
    id: 'google-mark',
    name: "Google's mark",
    terms: 'Sign in with Google Branding Guidelines',
    origin: 'https://developers.google.com/identity/branding-guidelines',
  },
  {
    kind: 'terms',
    id: 'open-meteo',
    name: 'Open-Meteo',
    terms: 'CC BY 4.0',
    origin: 'https://open-meteo.com',
  },
];

/** One font's notice, every field of which the font or its licence file answers. */
async function fontNotice(source: BundledFont): Promise<Notice> {
  const identity = await readFontIdentity(path.join(REPO_ROOT, source.file));
  return {
    id: source.id,
    name: identity.name,
    version: identity.version,
    terms: source.terms,
    origin: identity.licenceUrl,
    copyright: identity.copyright,
    text: await committedLicenceText(path.join(REPO_ROOT, source.licenceFile)),
  };
}

/** One notice for something whose terms are published rather than shipped. */
function termsNotice(source: BundledTerms): Notice {
  return {
    id: source.id,
    name: source.name,
    version: null,
    terms: source.terms,
    origin: source.origin,
    copyright: null,
    text: null,
  };
}

/** One bundled source's notice. */
async function noticeFor(source: BundledSource): Promise<Notice> {
  return source.kind === 'font' ? await fontNotice(source) : termsNotice(source);
}

/**
 * Every font committed beside the bundled faces that no notice claims.
 *
 * @returns The unclaimed file names, from the repository root.
 */
export async function unclaimedFonts(): Promise<readonly string[]> {
  const claimed = new Set(
    BUNDLED.filter((source) => source.kind === 'font').map((source) => source.file),
  );
  const entries = await readdir(path.join(REPO_ROOT, FONT_DIR), { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && FONT_FILE.test(entry.name))
    .map((entry) => `${FONT_DIR}/${entry.name}`)
    .filter((file) => !claimed.has(file))
    .sort();
}

/**
 * The four notices for the things the app carries that are not packages.
 *
 * @returns The notices, in the order the screen states them.
 * @throws {Error} When a font is committed beside them that none of them
 *         claims, which is a bundled face whose notice would not ship.
 */
export async function bundledNotices(): Promise<readonly Notice[]> {
  const unclaimed = await unclaimedFonts();
  if (unclaimed.length > 0) {
    throw new Error(
      `These fonts are committed in the app and no notice claims them:\n  ${unclaimed.join('\n  ')}\nAdd each one to BUNDLED in tools/notices/src/bundled.ts, with the licence file it ships under.`,
    );
  }
  return await Promise.all(BUNDLED.map(noticeFor));
}

/** Which bundled things there are, which the generated module states as a union. */
export const BUNDLED_IDS: readonly string[] = BUNDLED.map((source) => source.id);
