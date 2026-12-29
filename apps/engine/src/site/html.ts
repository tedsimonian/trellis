import { color, tokens, type ColorScheme } from '@trellis/design-tokens';

const ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
};

const ESCAPED = /[&<>"]/gu;

export function escapeHtml(text: string): string {
  return text.replace(ESCAPED, (character) => ESCAPES[character] ?? character);
}

export function link(address: string, words: string): string {
  return `<a href="${escapeHtml(address)}">${escapeHtml(words)}</a>`;
}

export function paragraph(html: string): string {
  return `<p>${html}</p>`;
}

export function heading(words: string): string {
  return `<h2>${escapeHtml(words)}</h2>`;
}

export function bullets(items: readonly string[]): string {
  return `<ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul>`;
}

export function steps(items: readonly string[]): string {
  return `<ol>${items.map((item) => `<li>${item}</li>`).join('')}</ol>`;
}

function palette(scheme: ColorScheme): string {
  return [
    `--canvas:${color('bg.canvas', scheme)}`,
    `--ink:${color('text.primary', scheme)}`,
    `--line:${color('border.hairline', scheme)}`,
  ].join(';');
}

const { display, text } = tokens.type.fontFamily;

const STYLE = `
:root{${palette('light')}}
@media (prefers-color-scheme:dark){:root{${palette('dark')}}}
body{margin:0;background:var(--canvas);color:var(--ink);font-family:${text.web};line-height:1.5}
main{max-width:${String(tokens.layout.proseMeasureMax)}px;margin:0 auto;padding:${String(tokens.space.lg)}px ${String(tokens.layout.screenGutter)}px}
h1{font-family:${display.web};font-weight:600;line-height:1.2}
h2{font-family:${display.web};font-weight:600;margin-top:${String(tokens.space.xl)}px}
a{color:var(--ink)}
table{border-collapse:collapse;width:100%}
td,th{border-top:1px solid var(--line);padding:${String(tokens.space.xs)}px ${String(tokens.space.xs)}px ${String(tokens.space.xs)}px 0;text-align:left;vertical-align:top}
`;

/**
 * Wraps one page in the look every site page shares.
 *
 * @param head - markup the page adds to its head, after the shared style
 */
export function pageShell(
  title: string,
  body: readonly string[],
  head: readonly string[] = [],
): string {
  return [
    '<!doctype html>',
    '<html lang="en-US">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(title)} · Trellis</title>`,
    `<style>${STYLE}</style>`,
    ...head,
    '</head>',
    '<body><main>',
    `<h1>${escapeHtml(title)}</h1>`,
    ...body,
    '</main></body>',
    '</html>',
    '',
  ].join('\n');
}
