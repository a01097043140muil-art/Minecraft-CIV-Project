/* ASGARD 외교 광장 · 자유 채팅 (일반 스크립트: file:// 로 열어도 동작)
 * - config.js 에 Firebase 설정이 있으면 모든 방문자가 실시간으로 대화해요.
 * - 설정이 없으면 같은 브라우저(탭끼리)에서만 보이는 "이 기기 전용 모드"로 동작해요. */

(async function () {
'use strict';
const CFG = window.ASGARD_CONFIG || {};
const FB_VERSION = '10.12.2';
const MAX_NAME = 16;
const MAX_TEXT = 300;
const SEND_GAP_MS = 1500;
const KEEP = 100;

const $ = (id) => document.getElementById(id);
const logEl = $('chatLog');
const formEl = $('chatForm');
const nameEl = $('chatName');
const textEl = $('chatText');
const statusEl = $('chatStatus');
const noteEl = $('chatNote');

const timeFmt = new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit' });

function store(key, value) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch (e) { /* 저장소를 못 쓰는 환경 */ }
  return null;
}

const clean = (s, max) =>
  String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

function setStatus(state, label) {
  statusEl.dataset.state = state;
  statusEl.textContent = label;
}

function note(msg) { noteEl.textContent = msg || ''; }

let noteTimer;
function flash(msg) {
  note(msg);
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => note(baseNote), 3000);
}

function render({ name, text, ts }) {
  const empty = logEl.querySelector('.chat-empty');
  if (empty) empty.remove();

  const nearBottom = logEl.scrollHeight - logEl.scrollTop - logEl.clientHeight < 80;
  const date = new Date(typeof ts === 'number' ? ts : Date.now());

  const li = document.createElement('li');
  li.className = 'msg';
  const head = document.createElement('div');
  head.className = 'msg-head';
  const who = document.createElement('strong');
  who.textContent = clean(name, MAX_NAME) || '무명';
  const when = document.createElement('time');
  when.dateTime = date.toISOString();
  when.textContent = timeFmt.format(date);
  head.append(who, when);
  const body = document.createElement('p');
  body.textContent = clean(text, MAX_TEXT);
  li.append(head, body);
  logEl.append(li);

  while (logEl.children.length > KEEP) logEl.firstElementChild.remove();
  if (nearBottom) logEl.scrollTop = logEl.scrollHeight;
}

/* ── 전송 방식 1: Firebase Realtime Database ── */
async function createFirebaseTransport(fb) {
  const base = `https://www.gstatic.com/firebasejs/${FB_VERSION}/`;
  const [app, db] = await Promise.all([
    import(base + 'firebase-app.js'),
    import(base + 'firebase-database.js'),
  ]);
  const database = db.getDatabase(app.initializeApp(fb));
  const messages = db.ref(database, 'messages');

  db.onValue(db.ref(database, '.info/connected'), (snap) => {
    snap.val() ? setStatus('on', '연결됨') : setStatus('wait', '연결 중…');
  });
  db.onChildAdded(db.query(messages, db.limitToLast(KEEP)), (snap) => render(snap.val()));

  return {
    send: ({ name, text }) => db.push(messages, { name, text, ts: db.serverTimestamp() }),
  };
}

/* ── 전송 방식 2: 이 기기 전용 (설정 전 임시 모드) ── */
function createLocalTransport() {
  const KEY = 'asgard:plaza';
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel('asgard-plaza') : null;

  let history = [];
  try { history = JSON.parse(store(KEY) || '[]'); } catch (e) { history = []; }
  history.slice(-KEEP).forEach(render);

  if (channel) channel.onmessage = (e) => render(e.data);
  setStatus('local', '이 기기 전용');

  return {
    async send({ name, text }) {
      const msg = { name, text, ts: Date.now() };
      history = history.concat(msg).slice(-50);
      store(KEY, JSON.stringify(history));
      render(msg);
      if (channel) channel.postMessage(msg);
    },
  };
}

const fb = CFG.firebase || {};
const firebaseReady = Boolean(fb.apiKey && fb.databaseURL) &&
  !/YOUR_/.test(fb.apiKey) && !/YOUR_/.test(fb.databaseURL);

let baseNote = '';
let transport;
try {
  if (firebaseReady) {
    transport = await createFirebaseTransport(fb);
  } else {
    transport = createLocalTransport();
    baseNote = '채팅 서버가 아직 연결되지 않아 이 브라우저에서만 메시지가 보여요.';
  }
} catch (err) {
  console.error('[ASGARD chat]', err);
  transport = createLocalTransport();
  baseNote = '채팅 서버에 연결하지 못해 이 브라우저에서만 메시지가 보여요.';
}
note(baseNote);

nameEl.value = clean(store('asgard:name'), MAX_NAME) || `여행자${Math.floor(100 + Math.random() * 900)}`;

let lastSent = 0;
formEl.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = clean(textEl.value, MAX_TEXT);
  const name = clean(nameEl.value, MAX_NAME) || '무명';
  if (!text) return;

  const now = Date.now();
  if (now - lastSent < SEND_GAP_MS) { flash('조금만 천천히 보내주세요.'); return; }
  lastSent = now;
  store('asgard:name', name);

  try {
    await transport.send({ name, text });
    textEl.value = '';
  } catch (err) {
    console.error('[ASGARD chat]', err);
    lastSent = 0;
    flash('전송하지 못했어요. 잠시 후 다시 시도해 주세요.');
  }
  textEl.focus();
});
})();
