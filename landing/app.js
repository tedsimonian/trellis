const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const STORE_KEY = 'trellis.waitlist.v1';

const BEATS = [
  {
    title: 'Morning: water the pots that dried overnight.',
    body: 'The coach reads last night’s weather for your place, then gives one job that fits the time you said you have.',
    when: 'Tuesday · 18 minutes',
    task: 'Water the tomato pots until water runs from the holes.',
    why: 'The top of the mix is dry, and the afternoon will be warm.',
  },
  {
    title: 'Midday: move the seedlings out of the hard sun.',
    body: 'When the forecast jumps, the day’s job can change. A weather card asks for a physical action, then steps aside.',
    when: 'Tuesday · 8 minutes',
    task: 'Carry the basil tray into the shade until four.',
    why: 'The balcony will pass the heat this plant can take.',
  },
  {
    title: 'Evening: cover the peppers before frost.',
    body: 'A frost night is a job, not a warning buried in a forecast. The card stays until that night has passed.',
    when: 'Tuesday · 12 minutes',
    task: 'Cover the peppers with cloth, and leave a gap for air.',
    why: 'Clear sky and a falling temperature put the fruit at risk.',
  },
];

/**
 * Finds one element, or throws when the page is missing it.
 *
 * @param id - the element id
 * @returns the element
 */
function el(id) {
  const node = globalThis.document.getElementById(id);
  if (node === null) {
    throw new Error(`Missing #${id}`);
  }
  return node;
}

/**
 * Reads a previously saved waitlist email from this browser.
 *
 * @returns the saved record, or null
 */
function readSaved() {
  try {
    const raw = globalThis.localStorage.getItem(STORE_KEY);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Saves the waitlist email in this browser after a successful signup.
 *
 * @param record - the email record to keep
 */
function writeSaved(record) {
  try {
    globalThis.localStorage.setItem(STORE_KEY, JSON.stringify(record));
  } catch {
    return;
  }
}

/**
 * Shows or clears a form error.
 *
 * @param node - the error paragraph
 * @param message - the text to show, or an empty string to hide it
 */
function setError(node, message) {
  node.hidden = message === '';
  node.textContent = message;
}

/**
 * Posts one waitlist signup to the local landing server.
 *
 * @param payload - email, source, and honeypot
 * @returns the server JSON
 */
async function postWaitlist(payload) {
  const response = await globalThis.fetch('/waitlist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok && data.ok === true, data };
}

/**
 * Validates an email field and returns the normalised address, or null.
 *
 * @param input - the email input
 * @param errorNode - the error paragraph
 * @returns the email, or null when it is invalid
 */
function readEmail(input, errorNode) {
  const email = input.value.trim().toLowerCase();
  if (email === '' || email.length > 254 || !EMAIL_PATTERN.test(email)) {
    setError(errorNode, 'Please enter a valid email address.');
    input.focus();
    return null;
  }
  setError(errorNode, '');
  return email;
}

/**
 * Opens the waitlist dialog, or the done state when this browser already joined.
 *
 * @param source - which control opened the dialog
 */
function openWaitlist(source) {
  const dialog = el('waitDialog');
  dialog.dataset.source = source;
  const saved = readSaved();
  if (saved !== null && typeof saved.email === 'string') {
    showDone(saved.email, false);
  } else {
    showForm();
  }
  if (typeof dialog.showModal === 'function') {
    dialog.showModal();
  } else {
    dialog.setAttribute('open', '');
  }
}

/** Shows the waitlist form inside the dialog. */
function showForm() {
  el('waitFormView').hidden = false;
  el('waitDoneView').hidden = true;
  setError(el('dialogErr'), '');
}

/**
 * Shows the waitlist confirmation inside the dialog.
 *
 * @param email - the address that was stored
 * @param already - whether the address was already on the list
 */
function showDone(email, already) {
  el('waitFormView').hidden = true;
  el('waitDoneView').hidden = false;
  el('waitDoneTitle').textContent = already ? 'Already on the list.' : 'You are on the list.';
  el('waitDoneEmail').textContent = email;
}

/**
 * Submits a waitlist form.
 *
 * @param form - the form that was sent
 * @param source - which control the signup came from
 * @param errorNode - the error paragraph
 * @returns whether the signup succeeded
 */
async function submitForm(form, source, errorNode) {
  const emailInput = form.querySelector('input[name="email"]');
  const honey = form.querySelector('input[name="website"]');
  const email = readEmail(emailInput, errorNode);
  if (email === null) {
    return false;
  }
  const result = await postWaitlist({
    email,
    source,
    website: honey === null ? '' : honey.value,
  });
  if (!result.ok) {
    setError(errorNode, result.data.error ?? 'Could not save your email right now.');
    return false;
  }
  writeSaved({ email: result.data.email || email });
  return result.data;
}

/**
 * Paints one beat of the day story.
 *
 * @param index - the beat number
 */
function paintBeat(index) {
  const beat = BEATS[index];
  el('dayTitle').textContent = beat.title;
  el('dayBody').textContent = beat.body;
  el('dayWhen').textContent = beat.when;
  el('dayTask').textContent = beat.task;
  el('dayWhy').textContent = beat.why;
  for (const item of globalThis.document.querySelectorAll('.day-steps li')) {
    item.classList.toggle('on', Number(item.dataset.beat) === index);
  }
}

/** Updates the day story and the top progress bar from scroll position. */
function onScroll() {
  const doc = globalThis.document.documentElement;
  const max = doc.scrollHeight - globalThis.innerHeight;
  const progress = max <= 0 ? 0 : globalThis.scrollY / max;
  el('progressBar').style.width = `${String(Math.round(progress * 100))}%`;

  const day = el('day');
  const rect = day.getBoundingClientRect();
  const span = day.offsetHeight - globalThis.innerHeight;
  if (span > 0 && globalThis.innerWidth > 900) {
    const local = Math.min(1, Math.max(0, -rect.top / span));
    const index = Math.min(2, Math.floor(local * 3));
    paintBeat(index);
    el('dayCard').style.setProperty('--card-shift', `${String((local - 0.5) * 24)}px`);
  }
}

/** Wires the waitlist dialog and the two signup forms. */
function wireWaitlist() {
  const dialog = el('waitDialog');
  for (const button of globalThis.document.querySelectorAll('[data-waitlist]')) {
    button.addEventListener('click', () => {
      openWaitlist(button.dataset.waitlist ?? 'page');
    });
  }

  el('dialogWait').addEventListener('submit', (event) => {
    event.preventDefault();
    submitForm(el('dialogWait'), dialog.dataset.source ?? 'dialog', el('dialogErr')).then(
      (data) => {
        if (data !== false) {
          showDone(data.email, data.status === 'already_subscribed');
        }
      },
    );
  });

  el('inlineWait').addEventListener('submit', (event) => {
    event.preventDefault();
    submitForm(el('inlineWait'), 'inline', el('inlineErr')).then((data) => {
      if (data !== false) {
        el('inlineOk').hidden = false;
        el('inlineOk').textContent =
          data.status === 'already_subscribed'
            ? 'Already on the list.'
            : `You are on the list as ${data.email}.`;
      }
    });
  });

  el('waitDoneClose').addEventListener('click', () => {
    dialog.close();
  });
  el('waitAnother').addEventListener('click', () => {
    showForm();
    el('dialogEmail').focus();
  });
}

/** Reveals marked blocks as they enter the viewport. */
function wireReveal() {
  const reduced = globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reveals = [...globalThis.document.querySelectorAll('.reveal')];
  if (reduced || !('IntersectionObserver' in globalThis)) {
    for (const node of reveals) {
      node.classList.add('in');
    }
    return;
  }

  const observer = new globalThis.IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          observer.unobserve(entry.target);
        }
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  for (const node of reveals) {
    observer.observe(node);
  }
}

/** Wires waitlist forms, reveal motion, and the day story. */
function start() {
  wireWaitlist();
  wireReveal();
  if (globalThis.location.hash === '#waitlist') {
    openWaitlist('hash');
  }
  globalThis.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

start();
