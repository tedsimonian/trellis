const FORM = globalThis.document.getElementById('waitForm');
const MSG = globalThis.document.getElementById('formMsg');

function clamp(value) {
  return Math.min(1, Math.max(0, value));
}

function mix(from, to, t) {
  return from + (to - from) * t;
}

function storyProgress(id) {
  const story = globalThis.document.getElementById(id);
  const rect = story.getBoundingClientRect();
  const span = Math.max(1, story.offsetHeight - globalThis.innerHeight);
  return clamp(-rect.top / span);
}

function paintBeat(titleId, lineId, beats, t) {
  const beat = [...beats].reverse().find((item) => t >= item.at) ?? beats[0];
  globalThis.document.getElementById(titleId).textContent = beat.title;
  globalThis.document.getElementById(lineId).textContent = beat.line;
}

const WORRY_BEATS = [
  { at: 0, title: 'Too many questions.', line: 'Water, frost, ripe. All at once.' },
  { at: 0.22, title: 'Questions, gone.', line: 'Watch Trellis root all your worries away.' },
  { at: 0.55, title: 'One job is left.', line: 'Cut a ripe mandarin. That is enough.' },
  { at: 0.8, title: 'Today is ready.', line: 'Do the job. Come back tomorrow.' },
];
const PLAN_BEATS = [
  { at: 0, title: 'One list for every garden?', line: 'That list never fits.' },
  {
    at: 0.24,
    title: 'No two plans are the same.',
    line: 'Your plan is made from your garden, your weather, and the time you have.',
  },
  {
    at: 0.56,
    title: 'Today’s job fits this garden.',
    line: 'Sunny, ripe, and thirty minutes. Cut the mandarin.',
  },
  { at: 0.82, title: 'The page is ready.', line: 'Written from the facts around it.' },
];
const WEEK_BEATS = [
  { at: 0, title: 'The week is ready.', line: 'Each day already has its job.' },
  {
    at: 0.22,
    title: 'Just today.',
    line: 'The whole week is planned, but you only need to focus on today.',
  },
  { at: 0.55, title: 'Tuesday stays in front.', line: 'Cut a ripe mandarin.' },
  { at: 0.82, title: 'Come back tomorrow.', line: 'The next job will be waiting.' },
];
const WATCH_BEATS = [
  { at: 0, title: 'The garden looks quiet.', line: 'Nothing seems urgent.' },
  {
    at: 0.24,
    title: 'Trellis has your back.',
    line: 'You’ll always get the most important things right away.',
  },
  { at: 0.56, title: 'Do this today.', line: 'The mandarin is ripe. Cut it now.' },
  { at: 0.82, title: 'Then you can rest.', line: 'The warning stays until the job is done.' },
];
const DONE_BEATS = [
  { at: 0, title: 'The job is still open.', line: 'Cut a ripe mandarin.' },
  {
    at: 0.24,
    title: 'Tap Did it when you finish.',
    line: 'The finished job is saved in your diary.',
  },
  { at: 0.56, title: 'You can look back.', line: 'The diary shows what you did, day by day.' },
  { at: 0.82, title: 'Come back months later.', line: 'See how the garden has changed over time.' },
];

const WORRY_DESKTOP = [
  { x: -230, y: -62, r: -10 },
  { x: 230, y: -48, r: 9 },
  { x: -220, y: 78, r: -6 },
  { x: 225, y: 92, r: 7 },
  { x: 0, y: -178, r: -3 },
  { x: 8, y: 178, r: 4 },
];
const WORRY_PHONE = [
  { x: -8, y: -176, r: -4 },
  { x: 10, y: -112, r: 3 },
  { x: -10, y: -48, r: -3 },
  { x: 8, y: 16, r: 4 },
  { x: -6, y: 80, r: -2 },
  { x: 6, y: 142, r: 3 },
];

function paintWorries() {
  const t = storyProgress('worries');
  paintBeat('worriesTitle', 'worriesLine', WORRY_BEATS, t);
  const phoneMode = globalThis.innerWidth < 720;
  const open = clamp((t - 0.1) / 0.26);
  const lift = clamp((t - 0.52) / 0.2);
  const gather = clamp((t - 0.72) / 0.22);
  const spread = open * (1 - lift);
  const spots = phoneMode ? WORRY_PHONE : WORRY_DESKTOP;
  globalThis.document.querySelectorAll('#worries .worry').forEach((card, index) => {
    const target = spots[index];
    const x = mix(0, target.x, spread);
    const y = mix((index - 2.5) * 8, target.y, spread) - lift * (phoneMode ? 90 : 120);
    const rot = mix(index * 1.2 - 3, target.r, spread);
    card.style.opacity = String(Math.max(0, 1 - lift * 1.15));
    card.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) rotate(${rot}deg)`;
  });
  const phone = globalThis.document.getElementById('worriesPhone');
  phone.style.opacity = String(gather);
  phone.style.transform = `translate(-50%, -50%) translateY(${mix(28, 0, gather)}px) scale(${mix(0.9, 1, gather)})`;
}

function paintPlan() {
  const t = storyProgress('plan');
  paintBeat('planTitle', 'planLine', PLAN_BEATS, t);
  const phoneMode = globalThis.innerWidth < 720;
  const drop = phoneMode ? Math.min(56, Math.max(0, 800 - globalThis.innerHeight) * 0.4) : 0;
  const leave = clamp((t - 0.14) / 0.16);
  const open = clamp((t - 0.16) / 0.18);
  const settle = clamp((t - 0.28) / 0.2);
  const gather = clamp((t - 0.74) / 0.2);
  const spread = open * (1 - gather * 0.2);
  const sameSpots = phoneMode
    ? [
        { x: 0, y: -128, r: -5 },
        { x: -8, y: 4, r: 3 },
        { x: 10, y: 136, r: -3 },
      ]
    : [
        { x: -300, y: -20, r: -8 },
        { x: 8, y: 86, r: 2 },
        { x: 304, y: 178, r: 7 },
      ];
  globalThis.document.querySelectorAll('#plan .same-card').forEach((card, index) => {
    const spot = sameSpots[index];
    const restX = (index - 1) * 10;
    const restY = (index - 1) * 12;
    card.style.zIndex = String(6 + index);
    card.style.opacity = String(Math.max(0, 1 - leave * 1.25));
    card.style.transform = `translate(-50%, -50%) translate(${mix(restX, spot.x, 1 - leave)}px, ${mix(restY, spot.y - leave * 40, 1) + drop}px) rotate(${mix(index - 1, spot.r, 1 - leave)}deg) scale(${mix(1, 0.9, leave)})`;
  });
  const midSpots = phoneMode
    ? [
        { x: -90, y: -168, r: -4 },
        { x: 90, y: -168, r: 3 },
        { x: -90, y: -42, r: 3 },
        { x: 90, y: -42, r: -3 },
        { x: 0, y: 108, r: 2 },
      ]
    : [
        { x: -400, y: -176, r: -6 },
        { x: 400, y: -166, r: 5 },
        { x: -416, y: 18, r: 4 },
        { x: 416, y: 28, r: -4 },
        { x: 0, y: 248, r: 2 },
      ];
  const endSpots = phoneMode
    ? [
        { x: -88, y: -188, r: -4 },
        { x: 88, y: -188, r: 3 },
        { x: -88, y: -108, r: 3 },
        { x: 88, y: -108, r: -3 },
        { x: 0, y: -28, r: 1 },
      ]
    : [
        { x: -430, y: -168, r: -7 },
        { x: 430, y: -158, r: 6 },
        { x: -440, y: 48, r: 5 },
        { x: 440, y: 58, r: -5 },
        { x: -430, y: 196, r: 3 },
      ];
  globalThis.document.querySelectorAll('#plan .fact').forEach((fact, index) => {
    const mid = midSpots[index];
    const end = endSpots[index];
    const x = mix(mix(0, mid.x, spread), end.x, gather);
    const y = mix(mix(16, mid.y, spread), end.y, gather) + drop;
    const rot = mix(mix(0, mid.r, spread), end.r, gather);
    fact.style.zIndex = String(index + 1);
    fact.style.opacity = String(Math.max(0, open));
    fact.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) rotate(${rot}deg) scale(${mix(1, phoneMode ? 0.92 : 0.96, gather)})`;
  });
  const phone = globalThis.document.getElementById('planPhone');
  const show = phoneMode ? gather : Math.max(settle * 0.92, gather);
  phone.style.opacity = String(show);
  phone.style.zIndex = '8';
  const phoneScale = phoneMode ? mix(0.7, 0.78, gather) : mix(0.74, 0.96, gather);
  const phoneY = phoneMode ? mix(36, 148, gather) + drop : mix(-18, -8, gather);
  phone.style.transform = `translate(-50%, -50%) translateY(${phoneY}px) scale(${phoneScale})`;
}

function paintWeek() {
  const t = storyProgress('week');
  paintBeat('weekTitle', 'weekLine', WEEK_BEATS, t);
  const phoneMode = globalThis.innerWidth < 720;
  const open = clamp((t - 0.1) / 0.32);
  const fade = clamp((t - 0.48) / 0.22);
  const gather = clamp((t - 0.74) / 0.22);
  const spread = open * (1 - gather);
  globalThis.document.querySelectorAll('#week .day').forEach((day, index) => {
    const mid = index - 3;
    const restX = (index - 3) * 7;
    const restY = index * 5;
    let x;
    let y;
    let rot;
    if (phoneMode) {
      const col = index < 4 ? index - 1.5 : index - 5;
      const row = index < 4 ? 0 : 1;
      x = mix(restX, col * 84, spread);
      y = mix(restY, (row - 0.5) * 148, spread);
      rot = mix((index - 3) * 1.4, (row === 0 ? -3 : 3) + col, spread);
    } else {
      x = mix(restX, mid * 138, spread);
      y = mix(restY, Math.abs(mid) * 12, spread);
      rot = mix((index - 3) * 1.4, mid * 3.2, spread);
    }
    const keep = day.classList.contains('today') ? 1 : 1 - fade;
    day.style.opacity = String(Math.max(0, keep * (1 - gather * 1.15)));
    day.style.zIndex = day.classList.contains('today') ? '8' : String(index + 1);
    day.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) rotate(${rot}deg) scale(${mix(1, 0.92, gather)})`;
  });
  const phone = globalThis.document.getElementById('weekPhone');
  phone.style.opacity = String(gather);
  phone.style.transform = `translate(-50%, -50%) translateY(${mix(26, 0, gather)}px) scale(${mix(0.9, 1, gather)})`;
}

function paintWatch() {
  const t = storyProgress('watch');
  paintBeat('watchTitle', 'watchLine', WATCH_BEATS, t);
  const phoneMode = globalThis.innerWidth < 720;
  const arrive = clamp((t - 0.18) / 0.32);
  const act = clamp((t - 0.52) / 0.2);
  const page = globalThis.document.getElementById('watchPage');
  const card = globalThis.document.getElementById('watchCard');
  const warned = arrive > 0.55 || act > 0.2;
  globalThis.document.getElementById('watchKicker').textContent = warned
    ? 'Do this today'
    : 'Tuesday morning';
  globalThis.document.getElementById('watchTask').textContent = warned
    ? 'Cut a ripe mandarin.'
    : 'Check the leaves.';
  globalThis.document.getElementById('watchNote').textContent = warned
    ? 'Leave a short stem.'
    : 'The fruit can wait.';
  const pageX = phoneMode ? 0 : mix(0, -168, arrive);
  const pageY = phoneMode ? mix(0, -96, arrive) : 8;
  page.style.transform = `translate(-50%, -50%) translate(${pageX}px, ${pageY}px) rotate(${mix(-2, -4, arrive)}deg)`;
  card.style.opacity = String(arrive);
  card.style.zIndex = '4';
  const cardX = phoneMode ? 0 : mix(220, 168, arrive);
  const cardY = phoneMode ? mix(150, 108, arrive) : mix(-20, 18, arrive);
  card.style.transform = `translate(-50%, -50%) translate(${cardX}px, ${cardY}px) rotate(${mix(7, 3, arrive)}deg)`;
}

function paintDone() {
  const t = storyProgress('done');
  paintBeat('doneTitle', 'doneLine', DONE_BEATS, t);
  const phoneMode = globalThis.innerWidth < 720;
  const tap = clamp((t - 0.2) / 0.22);
  const slide = clamp((t - 0.4) / 0.16);
  const write = clamp((t - 0.52) / 0.16);
  const later = clamp((t - 0.76) / 0.16);
  const page = globalThis.document.getElementById('donePage');
  const diary = globalThis.document.getElementById('diary');
  const didIt = globalThis.document.getElementById('didIt');
  didIt.classList.toggle('on', tap > 0.55);
  globalThis.document.getElementById('doneCheck').style.opacity = String(tap);
  page.style.transform = `translate(-50%, -50%) translate(${mix(0, phoneMode ? 0 : -210, slide)}px, ${mix(0, phoneMode ? -148 : 0, slide)}px) rotate(${mix(-2, -5, slide)}deg) scale(${mix(1, phoneMode ? 0.82 : 0.92, slide)})`;
  diary.style.opacity = String(write);
  diary.style.transform = `translate(-50%, -50%) translate(${phoneMode ? 0 : 210}px, ${phoneMode ? 132 : 10}px) rotate(2deg) scale(${mix(0.94, 1, write)})`;
  globalThis.document.getElementById('diaryFresh').style.opacity = String(write);
  globalThis.document.getElementById('diaryLater').style.opacity = String(later);
}

function paintAll() {
  paintWorries();
  paintPlan();
  paintWeek();
  paintWatch();
  paintDone();
}

paintAll();
globalThis.addEventListener('scroll', paintAll, { passive: true });
globalThis.addEventListener('resize', paintAll);

globalThis.document.querySelectorAll('a[href="#waitlist"]').forEach((link) => {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    globalThis.document
      .getElementById('waitlist')
      .scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const STORE_KEY = 'trellis.waitlist.v1';
const EMAIL_MAX = 254;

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
 * Shows the waitlist result under the form.
 *
 * @param message - the text to show
 */
function showWaitMessage(message) {
  MSG.hidden = false;
  MSG.textContent = message;
}

/** Sends the waitlist form to the landing server and remembers a successful signup. */
async function submitWaitlist(event) {
  event.preventDefault();
  const email = String(new globalThis.FormData(FORM).get('email') ?? '')
    .trim()
    .toLowerCase();
  const website = String(new globalThis.FormData(FORM).get('website') ?? '');
  if (email === '' || email.length > EMAIL_MAX || !EMAIL_PATTERN.test(email)) {
    showWaitMessage('Please enter a valid email address.');
    return;
  }
  try {
    const result = await postWaitlist({ email, source: 'page', website });
    if (!result.ok) {
      showWaitMessage(result.data.error ?? 'Could not save your email right now.');
      return;
    }
    writeSaved({ email: result.data.email || email });
    showWaitMessage(
      result.data.status === 'already_subscribed' ? 'Already on the list.' : 'You are on the list.',
    );
  } catch {
    showWaitMessage('Could not save your email right now.');
  }
}

const saved = readSaved();
if (saved !== null && typeof saved.email === 'string') {
  showWaitMessage('You are on the list.');
}

FORM.addEventListener('submit', (event) => {
  void submitWaitlist(event);
});
