import { readFile, writeFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import path from 'node:path';

import {
  enumProposalSchema,
  enumSourceSchema,
  loadEnumSources,
  type EnumSource,
} from '@trellis/codegen';
import { CROP_DIR, ENUM_SOURCE_DIR } from '@trellis/config';
import {
  cropRecordSchema,
  lintCropSet,
  loadCropRecords,
  type CropRecord,
} from '@trellis/crop-schema';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';

import { describe, type FieldNode } from './introspect.js';
import { renderYaml } from './merge.js';
import { orderBySchema } from './order.js';
import { page } from './page.js';
import { renderRecord } from './render.js';

/** The loopback address. The curator writes repository files and must never leave the machine. */
const LOOPBACK = '127.0.0.1';

/** How much of a request body is read before the server gives up. */
const MAX_BODY_BYTES = 1_000_000;

/** The described crop record schema, walked once at startup. */
const RECORD_FORM: FieldNode = describe(cropRecordSchema);

/**
 * The proposal form for one enumeration.
 *
 * `value` is a string or an integer depending on the catalogue, and the
 * catalogue is the thing that says which. Narrowing the schema here means the
 * curator gets a number input for `difficulty` and a text input for
 * `frost_tolerance` without either being guessed.
 *
 * @param valueType - The enumeration's declared value type.
 * @returns The described schema the renderer draws.
 */
function proposalForm(valueType: EnumSource['value_type']): FieldNode {
  return describe(
    enumProposalSchema.extend({
      value: valueType === 'integer' ? z.number().int() : z.string().min(1),
    }),
  );
}

/** What a save attempt produced, in the shape the browser expects. */
type SaveResult =
  | { readonly ok: true; readonly path: string }
  | { readonly ok: false; readonly issues: readonly string[] };

function html(response: ServerResponse, body: string, status = 200): void {
  response.writeHead(status, { 'content-type': 'text/html; charset=utf-8' });
  response.end(body);
}

function json(response: ServerResponse, body: unknown, status = 200): void {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(body));
}

/**
 * Reads a JSON request body, refusing anything oversized.
 *
 * @param request - The incoming request.
 * @returns The parsed body.
 * @throws {Error} When the body is too large or is not JSON.
 */
async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = chunk as Buffer;
    size += buffer.length;
    if (size > MAX_BODY_BYTES) throw new Error('request body too large');
    chunks.push(buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

/**
 * Reads a file, or returns null when it does not exist yet.
 *
 * @param file - Absolute path.
 * @returns The text, or null for a file being created.
 */
async function readIfPresent(file: string): Promise<string | null> {
  try {
    return await readFile(file, 'utf8');
  } catch {
    return null;
  }
}

/** The index: every record on disk, and what to do next with it. */
async function indexPage(): Promise<string> {
  const { records, failures } = await loadCropRecords(CROP_DIR);
  const issues = lintCropSet(records);

  const rows = records
    .map(
      (record) =>
        `<tr><td><a href="/crop/${record.slug}">${record.slug}</a></td>` +
        `<td>${record.common_name}</td><td>${record.crop_category}</td>` +
        `<td>${String(record.stages.length)} stages</td>` +
        `<td>${String(record.greenhouse.targets.length)} greenhouse targets</td>` +
        `<td>${record.last_reviewed}</td></tr>`,
    )
    .join('');

  const broken = failures
    .map((failure) => `<li><code>${failure.file}</code>: ${failure.problem}</li>`)
    .join('');

  const linted =
    issues.length === 0
      ? '<p class="ok">The consistency linter found nothing.</p>'
      : `<div class="issues"><p><strong>${String(issues.length)} consistency issue(s)</strong></p><ul>` +
        issues.map((issue) => `<li><code>${issue.rule}</code> ${issue.message}</li>`).join('') +
        '</ul></div>';

  return page(
    'Trellis curator',
    '<header><h1>Trellis curator</h1>' +
      '<p>Local only. Reads and writes the same YAML files git already stores.</p></header>' +
      `<table><thead><tr><th>slug</th><th>name</th><th>category</th><th>stages</th><th>greenhouse</th><th>reviewed</th></tr></thead><tbody>${rows}</tbody></table>` +
      (broken === ''
        ? ''
        : `<div class="issues"><p><strong>Records that would not load</strong></p><ul>${broken}</ul></div>`) +
      linted +
      '<p><a href="/crop/new">Start a new record</a></p>',
  );
}

/** The editor for one record, or a blank one. */
async function editorPage(slug: string): Promise<string> {
  let record: unknown = {};
  if (slug !== 'new') {
    const raw = await readFile(path.join(CROP_DIR, `${slug}.yaml`), 'utf8');
    record = parseYaml(raw);
  }
  const title = slug === 'new' ? 'New crop record' : slug;
  return page(
    `${title} - Trellis curator`,
    `<header><h1>${title}</h1><p><a href="/">back to the index</a></p></header>` +
      '<div id="issues"></div>' +
      `<form id="record">${renderRecord(RECORD_FORM, record)}</form>` +
      '<div class="bar"><button id="save" type="button">Validate and save</button>' +
      '<span>Nothing is written unless the schema, the citation gate and the linter all pass.</span></div>',
  );
}

/** The proposal form for one enumeration, per plan section 7.2.3. */
async function proposalPage(name: string): Promise<string> {
  const sources = await loadEnumSources(ENUM_SOURCE_DIR);
  const enumeration = sources.find((source) => source.name === name);
  if (enumeration === undefined) throw new Error(`no enumeration named ${name}`);

  const existing = enumeration.values
    .map(
      (value) => `<tr><td><code>${String(value.value)}</code></td><td>${value.rationale}</td></tr>`,
    )
    .join('');
  const pending = enumeration.proposals
    .map(
      (proposal) =>
        `<li><code>${String(proposal.value)}</code> proposed ${proposal.proposed_on}</li>`,
    )
    .join('');

  return page(
    `Propose a ${name} value`,
    `<header><h1>Propose a <code>${name}</code> value</h1>` +
      '<p><a href="/">back to the index</a>. A proposal is written into ' +
      `<code>data/enums/${name}.yaml</code> beside the values, not into them. ` +
      'Promoting it is a deliberate edit, which is what the extension procedure is asking for.</p></header>' +
      `<h2>What already exists</h2><table><tbody>${existing}</tbody></table>` +
      (pending === '' ? '' : `<h2>Already proposed</h2><ul>${pending}</ul>`) +
      '<h2>The proposal</h2><div id="issues"></div>' +
      `<form id="proposal" data-enum="${name}">${renderRecord(proposalForm(enumeration.value_type), {})}</form>` +
      '<div class="bar"><button id="send" type="button">Write the proposal</button>' +
      '<span>At least one tier 1 source, and a stated reason no existing value covers the case.</span></div>',
  );
}

/**
 * Validates and writes one crop record.
 *
 * The gate is the real schema and the real linter, not a second copy of the
 * rules. A record the curator saves is therefore a record `pnpm crops:validate`
 * already agrees with.
 *
 * @param body - Whatever the browser sent.
 * @returns What to tell the browser.
 */
async function saveRecord(body: unknown): Promise<SaveResult> {
  const parsed = cropRecordSchema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, issues: z.prettifyError(parsed.error).split('\n').filter(Boolean) };
  }

  const record: CropRecord = parsed.data;
  const { records } = await loadCropRecords(CROP_DIR);
  const others = records.filter((existing) => existing.slug !== record.slug);
  const issues = lintCropSet([...others, record]).filter((issue) => issue.crop === record.slug);
  if (issues.length > 0) {
    return {
      ok: false,
      issues: issues.map((issue) => `${issue.rule} at ${issue.path}: ${issue.message}`),
    };
  }

  const file = path.join(CROP_DIR, `${record.slug}.yaml`);
  const ordered = orderBySchema(RECORD_FORM, record);
  await writeFile(file, await renderYaml(file, await readIfPresent(file), ordered), 'utf8');
  return { ok: true, path: path.relative(process.cwd(), file) };
}

/**
 * Writes one enumeration proposal into the catalogue file.
 *
 * @param name - The enumeration being extended.
 * @param body - Whatever the browser sent.
 * @returns What to tell the browser.
 */
async function saveProposal(name: string, body: unknown): Promise<SaveResult> {
  const parsed = enumProposalSchema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, issues: z.prettifyError(parsed.error).split('\n').filter(Boolean) };
  }
  if (!parsed.data.sources.some((source) => source.tier === 1)) {
    return {
      ok: false,
      issues: ['A proposal needs at least one tier 1 source showing a real crop needs the value.'],
    };
  }

  const file = path.join(ENUM_SOURCE_DIR, `${name}.yaml`);
  // Parsed through the catalogue schema rather than cast, so the defaults are
  // filled in and a malformed file fails here instead of at the write.
  const document = enumSourceSchema.parse(parseYaml(await readFile(file, 'utf8')));
  if (document.values.some((value) => String(value.value) === String(parsed.data.value))) {
    return {
      ok: false,
      issues: [`The ${name} catalogue already has "${String(parsed.data.value)}".`],
    };
  }

  const next = { ...document, proposals: [...document.proposals, parsed.data] };
  await writeFile(file, await renderYaml(file, await readIfPresent(file), next), 'utf8');
  return { ok: true, path: path.relative(process.cwd(), file) };
}

/** Routes one request. Every failure becomes a readable page rather than a stack trace. */
async function route(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const url = new URL(request.url ?? '/', 'http://localhost');
  const segments = url.pathname.split('/').filter(Boolean);

  if (await routeByMethod(request, response, segments)) return;

  html(
    response,
    page('Not found', '<h1>Not found</h1><p><a href="/">back to the index</a></p>'),
    404,
  );
}

/** Hands the request to the table for its method. Anything else is unrouted. */
async function routeByMethod(
  request: IncomingMessage,
  response: ServerResponse,
  segments: readonly string[],
): Promise<boolean> {
  if (request.method === 'GET') return routeGet(response, segments);
  if (request.method === 'POST') return routePost(request, response, segments);
  return false;
}

/** The pages. Returns false when no page matches, which becomes a 404. */
async function routeGet(response: ServerResponse, segments: readonly string[]): Promise<boolean> {
  if (segments.length === 0) {
    html(response, await indexPage());
    return true;
  }
  if (segments[0] === 'crop' && segments[1] !== undefined) {
    html(response, await editorPage(segments[1]));
    return true;
  }
  if (segments[0] === 'propose' && segments[1] !== undefined) {
    html(response, await proposalPage(segments[1]));
    return true;
  }
  return false;
}

/** The writes. Returns false when no endpoint matches, which becomes a 404. */
async function routePost(
  request: IncomingMessage,
  response: ServerResponse,
  segments: readonly string[],
): Promise<boolean> {
  if (segments[0] === 'api' && segments[1] === 'crop') {
    json(response, await saveRecord(await readJson(request)));
    return true;
  }
  if (segments[0] === 'api' && segments[1] === 'propose' && segments[2] !== undefined) {
    json(response, await saveProposal(segments[2], await readJson(request)));
    return true;
  }
  return false;
}

/** A running curator, with the address it actually bound to. */
export interface CuratorServer {
  /** The base URL, which is the only reliable source of the port when zero was asked for. */
  readonly url: string;
  close: () => Promise<void>;
}

/**
 * Starts the curator on a port.
 *
 * It binds to the loopback address only. This is a tool for one person on one
 * machine that writes files into the repository, and it has no authentication
 * because it must never be reachable from anywhere that would need any.
 *
 * @param port - The port to listen on. Zero lets the operating system choose.
 * @returns The running server, with its address and a way to stop it.
 */
export async function startCurator(port: number): Promise<CuratorServer> {
  const server = createServer((request, response) => {
    route(request, response).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      html(response, page('Error', `<h1>Something went wrong</h1><pre>${message}</pre>`), 500);
    });
  });

  await new Promise<void>((resolve) => {
    server.listen(port, LOOPBACK, resolve);
  });

  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('The curator did not bind to a TCP port.');
  }
  return {
    url: `http://${LOOPBACK}:${String(address.port)}`,
    close: async () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error === undefined) resolve();
          else reject(error);
        });
      }),
  };
}
