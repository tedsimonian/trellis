const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const STORE_KEY = 'trellis.waitlist.v1';

const BEATS = [
  {
    weather: 'sunny',
    mark: 'sun',
    heading: 'Sunny 16°C',
    title: 'The weather is written at the top.',
    body: 'Sunny, and 16°C. Today’s page asks for one job: cut a ripe mandarin, and leave a short stem.',
    task: 'Cut a <span class="unknown">ripe</span><sup>1</sup> mandarin. Leave a short <span class="unknown">stem</span><sup>2</sup>. Do not pull.',
    how: 'How to cut',
    notes: true,
    photos: [
      { src: 'photos/mandarins.jpg', alt: 'Mandarins on the tree' },
      { src: 'photos/lemons.jpg', alt: 'Lemons on a branch' },
      { src: 'photos/pots.jpg', alt: 'A watering can beside a pot' },
    ],
  },
  {
    weather: 'rain',
    mark: 'rain',
    heading: 'Rainy 12°C',
    title: 'Rain changes the page.',
    body: 'The weather word is Rainy. The task is still one job: look at the pots, and water only if the mix is dry.',
    task: 'Check the pots. Water only if the mix is dry.',
    how: 'How to check',
    notes: false,
    photos: [{ src: 'photos/rain-leaves.jpg', alt: 'Rain on citrus leaves' }],
  },
  {
    weather: 'fog',
    mark: 'fog',
    heading: 'Foggy 11°C',
    title: 'Fog is written the same way.',
    body: 'Foggy, 11°C. If the night will be cold, the page asks you to cover the citrus pot.',
    task: 'Cover the citrus pot if tonight turns cold.',
    how: 'How to cover',
    notes: false,
    photos: [{ src: 'photos/fog-tree.jpg', alt: 'A citrus tree in fog' }],
  },
];

const MARKS = {
  sun: '<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="4.2" fill="none" stroke="#c47a22" stroke-width="1.4"/><path d="M14 3.4v3.2M14 21.4v3.2M3.4 14h3.2M21.4 14h3.2M6.4 6.4l2.2 2.2M19.4 19.4l2.2 2.2M21.6 6.4l-2.2 2.2M8.6 19.4l-2.2 2.2" fill="none" stroke="#c47a22" stroke-width="1.4" stroke-linecap="round"/></svg>',
  rain: '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M8 16h11a4 4 0 0 0 .2-8 5.4 5.4 0 0 0-10.3 1.6A3.4 3.4 0 0 0 8 16Z" fill="none" stroke="#3d5270" stroke-width="1.4"/><path d="M10 19.2v3.2M14 20v3.2M18 19.2v3.2" fill="none" stroke="#3d5270" stroke-width="1.4" stroke-linecap="round"/></svg>',
  fog: '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M6 10h16M8 14h14M7 18h15" fill="none" stroke="#8a7b68" stroke-width="1.6" stroke-linecap="round"/></svg>',
};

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
 * Paints the taped photos for one beat.
 *
 * @param photos - the photos to tape on the page
 */
function paintTapes(photos) {
  const host = el('liveTapes');
  host.replaceChildren();
  const angles = ['tape-a', 'tape-b', 'tape-c'];
  photos.forEach((photo, index) => {
    const figure = globalThis.document.createElement('figure');
    figure.className = `tape ${angles[index] ?? 'tape-a'}`;
    const open = globalThis.document.createElement('button');
    open.type = 'button';
    open.className = 'tape-open';
    open.dataset.photo = photo.src;
    open.dataset.alt = photo.alt;
    const image = globalThis.document.createElement('img');
    image.src = photo.src;
    image.alt = photo.alt;
    image.width = 120;
    image.height = 120;
    open.append(image);
    figure.append(open);
    host.append(figure);
  });
  wireTapeOpens();
}

/**
 * Draws the small weather sketch at the top left of the live page.
 *
 * @param mark - sun, rain, or fog
 */
function paintMark(mark) {
  const node = el('liveMark');
  node.dataset.mark = mark;
  node.innerHTML = MARKS[mark];
}

/** Opens a taped photo full size, and closes it again. */
function wireTapeOpens() {
  for (const button of globalThis.document.querySelectorAll('#liveTapes .tape-open')) {
    button.addEventListener('click', () => {
      el('photoFullImg').src = button.dataset.photo ?? '';
      el('photoFullImg').alt = button.dataset.alt ?? '';
      el('photoFull').hidden = false;
    });
  }
}

/**
 * Paints one weather beat onto the live journal page.
 *
 * @param index - the beat number
 */
function paintBeat(index) {
  const beat = BEATS[index];
  const journal = el('liveJournal');
  journal.className = `journal ${beat.weather}`;
  paintMark(beat.mark);
  el('liveWeather').textContent = beat.heading;
  el('liveTask').innerHTML = beat.task;
  el('liveHow').textContent = beat.how;
  el('dayTitle').textContent = beat.title;
  el('dayBody').textContent = beat.body;
  el('liveNotes').hidden = !beat.notes;
  el('stickyNote').hidden = true;
  el('photoFull').hidden = true;
  paintTapes(beat.photos);
  globalThis.document.body.classList.remove('rain', 'fog');
  if (beat.weather === 'rain' || beat.weather === 'fog') {
    globalThis.document.body.classList.add(beat.weather);
  }
  for (const item of globalThis.document.querySelectorAll('.day-steps button')) {
    item.classList.toggle('on', Number(item.dataset.beat) === index);
  }
}

/** Puts the field back to the sunny journal gold. */
function paintSunnyField() {
  globalThis.document.body.classList.remove('rain', 'fog');
}

/** Updates the live journal from scroll through the day story. */
function onScroll() {
  const day = el('day');
  const rect = day.getBoundingClientRect();
  const span = day.offsetHeight - globalThis.innerHeight;
  if (globalThis.innerWidth <= 860) {
    if (rect.bottom < 80 || rect.top > globalThis.innerHeight) {
      paintSunnyField();
    }
    return;
  }
  if (span <= 0) {
    return;
  }
  const pinActive = rect.top <= 68 && rect.bottom >= globalThis.innerHeight;
  if (!pinActive) {
    paintSunnyField();
    return;
  }
  const local = Math.min(1, Math.max(0, -rect.top / span));
  const index = Math.min(BEATS.length - 1, Math.floor(local * BEATS.length));
  paintBeat(index);
}

/** Moves the live page to the next waiting task. */
function showNextTask() {
  el('liveTask').textContent = 'Move the lemon pot out of the hard afternoon sun.';
  el('liveHow').textContent = 'How to move';
  el('liveWait').textContent = 'That was the last task for today.';
  el('liveNotes').hidden = true;
  el('stickyNote').hidden = true;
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

/** Reveals marked sheets as they enter the viewport. */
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

/** Wires the journal demo, waitlist, and reveal motion. */
function start() {
  wireWaitlist();
  wireReveal();
  for (const button of globalThis.document.querySelectorAll('.day-steps button')) {
    button.addEventListener('click', () => {
      paintBeat(Number(button.dataset.beat));
    });
  }
  el('didIt').addEventListener('click', showNextTask);
  el('notDone').addEventListener('click', () => {
    el('stickyNote').hidden = false;
  });
  el('stickyClose').addEventListener('click', () => {
    el('stickyNote').hidden = true;
  });
  el('photoFullClose').addEventListener('click', () => {
    el('photoFull').hidden = true;
  });
  wireTapeOpens();
  for (const button of globalThis.document.querySelectorAll('[data-reason]')) {
    button.addEventListener('click', () => {
      el('stickyNote').hidden = true;
    });
  }
  if (globalThis.location.hash === '#waitlist') {
    openWaitlist('hash');
  }
  globalThis.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

start();
