import type { Notice } from './notice.js';

/**
 * The generated module the app reads its notice screen off.
 *
 * Two exports and one type. The texts are stored once each and the notices
 * point at them, because a licence text is identical across every package that
 * ships it: the Apache licence is one document however many dependencies quote
 * it, and storing it per package would put a quarter of a megabyte of
 * duplicates into the binary for nothing.
 */

/** How the generated file is indented before Prettier sees it. */
const JSON_INDENT = 2;

/** What one notice states in the generated module. */
interface WireNotice {
  readonly id: string | null;
  readonly name: string;
  readonly version: string | null;
  readonly terms: string;
  readonly origin: string | null;
  readonly copyright: string | null;
  readonly textIndex: number | null;
}

/** Every distinct licence text, in the order the notices first state them. */
function distinctTexts(notices: readonly Notice[]): readonly string[] {
  const seen = new Set<string>();
  for (const notice of notices) {
    if (notice.text !== null) seen.add(notice.text);
  }
  return [...seen];
}

/** One notice, with its text replaced by where the text is stored. */
function wireNotice(notice: Notice, textIndex: ReadonlyMap<string, number>): WireNotice {
  return {
    id: notice.id,
    name: notice.name,
    version: notice.version,
    terms: notice.terms,
    origin: notice.origin,
    copyright: notice.copyright,
    textIndex: notice.text === null ? null : (textIndex.get(notice.text) ?? null),
  };
}

/** The union of bundled identifiers, as the module declares it. */
function idUnion(ids: readonly string[]): string {
  return [...ids]
    .sort()
    .map((id) => `'${id}'`)
    .join(' | ');
}

/**
 * The banner and the declarations above the data.
 *
 * @param ids - Every bundled identifier.
 * @param counts - How many notices and how many texts, for the banner.
 * @returns Everything above `NOTICE_TEXTS`.
 */
function header(ids: readonly string[], counts: { notices: number; texts: number }): string {
  return `// GENERATED FILE. DO NOT EDIT.
// Source of truth: the phone app's own production dependency tree, read with
// \`pnpm licenses list\`, plus the fonts this repository commits and the terms
// \`docs/licensing.md\` records for the rest. See \`tools/notices\`.
// Regenerate with: pnpm notices:generate
//
// ${String(counts.notices)} notices and ${String(counts.texts)} distinct licence texts. The texts are stored
// once each and pointed at, because one licence document is one document
// however many packages quote it.
//
// The package half is a superset of what the installed binary carries: \`expo\`
// and \`react-native\` declare their own build tooling as ordinary
// dependencies, so Metro and the Expo command line are counted here and are not
// on the phone. Narrowing it would take either a bundle, which no offline check
// can produce, or a hand-kept list of what to leave out, which is what this
// generator exists to avoid.

/**
 * Which thing the app carries a notice is about, where it is not about a
 * package.
 *
 * Four things reach an installed build that no dependency tree names: the two
 * bundled faces, Google's own mark on the sign-in button, and the weather
 * service behind every number the product states. The app writes a sentence of
 * its own about each, and this union is what makes a fifth one fail to
 * typecheck until that sentence exists.
 */
export type BundledNoticeId = ${idUnion(ids)};

/** One thing the app carries that somebody else owns. */
export interface Notice {
  /** Which bundled thing it is, or null for a package. */
  readonly id: BundledNoticeId | null;
  /** What it is called, as its own source names it. */
  readonly name: string;
  /** Which release the app carries, or null where it has no version. */
  readonly version: string | null;
  /** What it is carried under, as an SPDX identifier or as the terms' own name. */
  readonly terms: string;
  /** Where the terms or the thing itself are published, or null. */
  readonly origin: string | null;
  /**
   * The copyright line, where it lives outside the licence text.
   *
   * A font carries its copyright in its own name table rather than in the
   * licence file beside it, and the Open Font Licence asks for that notice to
   * travel with the file. A package's copyright is inside its licence text, so
   * this is null there.
   */
  readonly copyright: string | null;
  /** Which of \`NOTICE_TEXTS\` states the terms, or null where nothing publishes one. */
  readonly textIndex: number | null;
}`;
}

/**
 * The whole generated module.
 *
 * @param notices - Every notice, in the order the screen states them.
 * @param ids - Every bundled identifier.
 * @returns The module, before Prettier sees it.
 */
export function noticesModule(notices: readonly Notice[], ids: readonly string[]): string {
  const texts = distinctTexts(notices);
  const textIndex = new Map(texts.map((text, index) => [text, index]));
  const wire = notices.map((notice) => wireNotice(notice, textIndex));
  return `${header(ids, { notices: notices.length, texts: texts.length })}

/** Every licence text the notices point at, once each. */
export const NOTICE_TEXTS: readonly string[] = ${JSON.stringify(texts, null, JSON_INDENT)};

/**
 * Every notice, the bundled things first and then the packages by name.
 *
 * One entry per version, because two versions of one package are two copies on
 * disk and each states its own terms.
 */
export const NOTICES: readonly Notice[] = ${JSON.stringify(wire, null, JSON_INDENT)};
`;
}
