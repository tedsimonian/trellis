const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const STORE_KEY = 'trellis.waitlist.v1';
const HEADER_PX = 68;

const BEATS = [
  {
    src: 'screens/location.png',
    alt: 'Location screen with the placeholder Vancouver, British Columbia',
    title: 'The coach starts with the place.',
    body: 'Trellis asks where the garden is, so the advice can use the local climate and weather.',
    step: 'place',
  },
  {
    src: 'screens/location-match.png',
    alt: 'A typed place matching real places, with Nairobi, Kenya chosen',
    title: 'A typed place has to match a real place.',
    body: 'Matching places appear as you type. A mistype cannot become the garden’s place.',
    step: 'place',
  },
  {
    src: 'screens/review.png',
    alt: 'Setup review asking whether the garden details are correct',
    title: 'The garden is checked before the first tasks.',
    body: 'Place, space, plants, container, and time sit on one review page. Yes starts the work.',
    step: 'garden',
  },
  {
    src: 'screens/load-seed.png',
    alt: 'A seed above a progress bar, with the words Building your garden',
    title: 'A long wait grows a plant.',
    body: 'After setup, the coach reads the garden and prepares the first jobs. The plant grows as the work moves on.',
    step: 'loader',
  },
  {
    src: 'screens/load-dig.png',
    alt: 'A short shoot above the progress bar, with the words Digging out',
    title: 'A long wait grows a plant.',
    body: 'The saying under the bar names the stage. Here the coach is digging out.',
    step: 'loader',
  },
  {
    src: 'screens/load-measure.png',
    alt: 'One leaf above the progress bar, with the words Measuring out your space',
    title: 'A long wait grows a plant.',
    body: 'The plant gains a leaf while the coach measures the space.',
    step: 'loader',
  },
  {
    src: 'screens/load-organize.png',
    alt: 'Two leaves above the progress bar, with the words Organizing the area',
    title: 'A long wait grows a plant.',
    body: 'The coach organizes the area before the pots are filled.',
    step: 'loader',
  },
  {
    src: 'screens/load-fill.png',
    alt: 'A taller plant above the progress bar, with the words Filling up the pots with soil',
    title: 'A long wait grows a plant.',
    body: 'The plant grows taller as the pots are filled.',
    step: 'loader',
  },
  {
    src: 'screens/load-generate.png',
    alt: 'A plant in flower above a full progress bar, with the words Generating your tasks',
    title: 'Then the first tasks are ready.',
    body: 'When the plant flowers, the coach has finished preparing today’s jobs.',
    step: 'loader',
  },
  {
    src: 'screens/today.png',
    alt: 'Today’s Trellis journal page with one task',
    title: 'Today’s page asks for one job.',
    body: 'The weather is written at the top. One task stays on the page. When it is done, the next one replaces it.',
    step: 'today',
  },
];

const TODAY_HOLD = 0.84;
let paintedBeat = -1;
let swapToken = 0;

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
 * Swaps the pinned phone screen, keeping a later beat from being overwritten.
 *
 * @param beat - the beat whose screen should show
 */
function swapScreen(beat) {
  const screen = el('coachScreen');
  const token = ++swapToken;
  const reduced = globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || screen.getAttribute('src') === beat.src) {
    screen.src = beat.src;
    screen.alt = beat.alt;
    screen.classList.remove('is-changing');
    return;
  }
  screen.classList.add('is-changing');
  const next = new globalThis.Image();
  next.onload = () => {
    if (token !== swapToken) {
      return;
    }
    screen.src = beat.src;
    screen.alt = beat.alt;
    screen.classList.remove('is-changing');
  };
  next.src = beat.src;
}

/**
 * Paints one coach beat onto the pinned phone and the copy beside it.
 *
 * @param index - the beat number
 */
function paintBeat(index) {
  if (index === paintedBeat) {
    return;
  }
  paintedBeat = index;
  const beat = BEATS[index];
  swapScreen(beat);
  el('coachTitle').textContent = beat.title;
  el('coachBody').textContent = beat.body;
  el('coachBar').style.width = `${((index + 1) / BEATS.length) * 100}%`;
  for (const item of globalThis.document.querySelectorAll('.coach-steps button')) {
    item.classList.toggle('on', item.dataset.step === beat.step);
  }
}

/**
 * Maps scroll progress through the coach stage onto a beat.
 *
 * @param local - progress from 0 to 1
 * @returns the beat number
 */
function coachBeat(local) {
  const last = BEATS.length - 1;
  if (local >= TODAY_HOLD) {
    return last;
  }
  return Math.min(last - 1, Math.floor((local / TODAY_HOLD) * last));
}

/** Updates the pinned coach story from scroll through the tall stage. */
function onScroll() {
  const coach = el('coach');
  const rect = coach.getBoundingClientRect();
  if (rect.bottom <= HEADER_PX || rect.top >= globalThis.innerHeight) {
    return;
  }
  const span = Math.max(1, coach.offsetHeight - (globalThis.innerHeight - HEADER_PX));
  const local = Math.min(1, Math.max(0, (HEADER_PX - rect.top) / span));
  paintBeat(coachBeat(local));
}

/**
 * Scrolls the coach stage to one beat, holding Today near the end of the pin.
 *
 * @param index - the beat number
 */
function scrollToBeat(index) {
  const coach = el('coach');
  const span = Math.max(1, coach.offsetHeight - (globalThis.innerHeight - HEADER_PX));
  const last = BEATS.length - 1;
  const local = index >= last ? 0.92 : (index / last) * TODAY_HOLD;
  const top = coach.offsetTop - HEADER_PX + span * local + 1;
  globalThis.scrollTo({ top, behavior: 'smooth' });
}

/** Loads every coach screen before the first scroll. */
function preloadBeats() {
  for (const beat of BEATS) {
    const image = new globalThis.Image();
    image.src = beat.src;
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

/** Wires the coach story, waitlist, and reveal motion. */
function start() {
  wireWaitlist();
  wireReveal();
  preloadBeats();
  for (const button of globalThis.document.querySelectorAll('.coach-steps button')) {
    button.addEventListener('click', () => {
      scrollToBeat(Number(button.dataset.beat));
    });
  }
  globalThis.addEventListener('scroll', onScroll, { passive: true });
  globalThis.addEventListener('resize', onScroll);
  onScroll();
}

start();
