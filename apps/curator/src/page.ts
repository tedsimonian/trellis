/**
 * The page chrome and the browser-side script.
 *
 * The curator is a local tool with one user, so it ships as server-rendered
 * HTML and one inline script rather than as an application. There is no
 * framework here on purpose: the first user interface framework decision
 * belongs to the phone app, and a build step between a form and a YAML file
 * would be the tool getting in the way of the job.
 */

const STYLES = `
  :root { color-scheme: light dark; --line: color-mix(in srgb, currentColor 20%, transparent); }
  * { box-sizing: border-box; }
  body { font: 15px/1.5 ui-sans-serif, system-ui, sans-serif; margin: 0 auto; max-width: 60rem; padding: 1.5rem; }
  h1 { font-size: 1.4rem; margin: 0 0 .25rem; }
  header p { margin: 0 0 1.5rem; opacity: .75; }
  a { color: inherit; }
  fieldset.group { border: 1px solid var(--line); border-radius: .4rem; margin: 0 0 1rem; padding: .75rem 1rem 1rem; }
  legend { font-weight: 600; padding: 0 .35rem; }
  label.field { display: grid; gap: .2rem; margin: .6rem 0; }
  label.field > .name { font-weight: 600; font-size: .85rem; }
  .optional { font-weight: 400; opacity: .6; margin-left: .4rem; font-size: .8rem; }
  input, select, textarea { font: inherit; padding: .3rem .4rem; border: 1px solid var(--line); border-radius: .25rem; background: transparent; color: inherit; max-width: 32rem; }
  input[type=checkbox] { justify-self: start; }
  p.guide { margin: .1rem 0 0; font-size: .82rem; opacity: .7; max-width: 44rem; }
  ol[data-list] { list-style: none; margin: .4rem 0; padding: 0; display: grid; gap: .5rem; }
  li[data-item] { border-left: 3px solid var(--line); padding-left: .75rem; }
  li[data-item] > button[data-remove] { margin-top: .35rem; }
  button { font: inherit; padding: .25rem .7rem; border: 1px solid var(--line); border-radius: .25rem; background: transparent; color: inherit; cursor: pointer; }
  .bar { position: sticky; bottom: 0; background: Canvas; border-top: 1px solid var(--line); padding: .75rem 0; display: flex; gap: .75rem; align-items: center; }
  .issues { border: 1px solid #b4423a; border-radius: .4rem; padding: .5rem .9rem; margin: 1rem 0; }
  .issues li { margin: .2rem 0; }
  .ok { color: #1a7f37; }
  .propose { font-size: .8rem; opacity: .7; }
  table { border-collapse: collapse; width: 100%; }
  th, td { text-align: left; border-bottom: 1px solid var(--line); padding: .35rem .5rem; }
`;

/**
 * Reads the form back into JSON.
 *
 * Nesting comes from the DOM and identity from `data-name`, so an array item
 * carries no index and adding or removing one renumbers nothing.
 */
const SCRIPT = String.raw`
function namedChildren(element) {
  const found = [];
  for (const child of element.children) {
    if (child.tagName === 'TEMPLATE') continue;
    if (child.hasAttribute('hidden')) continue;
    if (child.dataset.name !== undefined) found.push(child);
    else found.push(...namedChildren(child));
  }
  return found;
}

function readControl(control) {
  const kind = control.dataset.control;
  if (kind === 'boolean') return control.checked;
  const raw = control.value;
  if (raw === '') return undefined;
  if (kind === 'number') return Number(raw);
  if (kind === 'choice' && control.hasAttribute('data-numeric')) return Number(raw);
  return raw;
}

function readLeaf(element) {
  const control = element.querySelector('[data-control]');
  return control === null ? undefined : readControl(control);
}

function readItems(element) {
  const list = element.querySelector(':scope > ol[data-list]');
  return list === null ? [] : [...list.children].filter((li) => li.hasAttribute('data-item'));
}

function readValue(element) {
  if (element.hasAttribute('data-array')) {
    return readItems(element)
      .map((item) => (item.hasAttribute('data-leaf') ? readLeaf(item) : readObject(item)))
      .filter((value) => value !== undefined);
  }
  if (element.hasAttribute('data-map')) {
    const out = {};
    for (const row of readItems(element)) {
      const key = row.querySelector('[data-map-key]').value.trim();
      const value = row.querySelector('[data-map-value]').value.trim();
      if (key !== '' && value !== '') out[key] = value;
    }
    return Object.keys(out).length === 0 ? undefined : out;
  }
  if (element.hasAttribute('data-variant')) {
    const select = element.querySelector(':scope [data-variant-select]');
    const kind = select.value;
    const body = element.querySelector(':scope [data-variant-option="' + kind + '"]');
    return { [select.dataset.name]: kind, ...(body === null ? {} : readObject(body)) };
  }
  if (element.hasAttribute('data-leaf')) return readLeaf(element);
  if (element.dataset.control !== undefined) return readControl(element);
  return readObject(element);
}

function readObject(element) {
  const out = {};
  for (const child of namedChildren(element)) {
    const value = readValue(child);
    if (value !== undefined) out[child.dataset.name] = value;
  }
  return Object.keys(out).length === 0 ? undefined : out;
}

document.addEventListener('click', (event) => {
  const add = event.target.closest('[data-add]');
  if (add !== null) {
    const holder = add.closest('[data-array], [data-map]');
    const template = holder.querySelector(':scope > template[data-item-template]');
    holder.querySelector(':scope > ol[data-list]').append(template.content.cloneNode(true));
    return;
  }
  const remove = event.target.closest('[data-remove]');
  if (remove !== null) remove.closest('li[data-item]').remove();
});

document.addEventListener('change', (event) => {
  const select = event.target.closest('[data-variant-select]');
  if (select === null) return;
  const holder = select.closest('[data-variant]');
  for (const option of holder.querySelectorAll(':scope [data-variant-option]')) {
    option.hidden = option.dataset.variantOption !== select.value;
  }
});

async function post(url, body) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return response.json();
}

function showIssues(result) {
  const box = document.getElementById('issues');
  if (result.ok) {
    box.className = 'issues ok';
    box.innerHTML = '<p>Saved to ' + result.path + '</p>';
    return;
  }
  box.className = 'issues';
  box.innerHTML =
    '<p><strong>Not saved.</strong> ' + result.issues.length + ' problem(s):</p><ul>' +
    result.issues.map((issue) => '<li>' + issue + '</li>').join('') + '</ul>';
}

const form = document.getElementById('record');
if (form !== null) {
  document.getElementById('save').addEventListener('click', async () => {
    showIssues(await post('/api/crop', readObject(form) ?? {}));
  });
}

const proposal = document.getElementById('proposal');
if (proposal !== null) {
  document.getElementById('send').addEventListener('click', async () => {
    showIssues(await post('/api/propose/' + proposal.dataset.enum, readObject(proposal) ?? {}));
  });
}
`;

/**
 * Wraps a body in the page chrome.
 *
 * @param title - The page title.
 * @param body - The rendered body.
 * @returns A complete HTML document.
 */
export function page(title: string, body: string): string {
  return [
    '<!doctype html>',
    '<html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${title}</title>`,
    `<style>${STYLES}</style>`,
    '</head><body>',
    body,
    `<script type="module">${SCRIPT}</script>`,
    '</body></html>',
  ].join('\n');
}
