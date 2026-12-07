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
const roomListEl = $('chatRoomList');
const roomTitleEl = $('activeChatRoomTitle');
const createRoomForm = $('createChatRoomForm');
const roomNameInput = $('chatRoomName');
const emojiToggle = $('chatEmojiToggle');
const emojiPicker = $('chatEmojiPicker');

const pixelIcons = {
  ':sword:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#dcecff" d="M12 0h3v3h-3zM9 3h3v3H9zM6 6h3v3H6zM3 9h3v3H3z"/><path fill="#9a7045" d="M1 11h3v3H1zM0 14h2v2H0z"/></svg>',
  ':shield:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#8ebcff" d="M2 1h12v9l-6 5-6-5z"/><path fill="#dcecff" d="M7 3h2v8H7zM4 6h8v2H4z"/></svg>',
  ':pickaxe:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#c9d8e8" d="M2 2h4v2h3v2H6v2H4V6H2z"/><path fill="#9b7045" d="M8 6h2v8H8zM7 13h4v2H7z"/></svg>',
  ':shield:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#8ebcff" d="M2 1h12v9l-6 5-6-5z"/><path fill="#dcecff" d="M7 3h2v8H7zM4 6h8v2H4z"/></svg>',
  ':pickaxe:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#c9d8e8" d="M2 2h4v2h3v2H6v2H4V6H2z"/><path fill="#9b7045" d="M8 6h2v8H8zM7 13h4v2H7z"/></svg>',
  ':axe:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#9b7045" d="M7 4h2v11H7z"/><path fill="#cbd8e8" d="M2 1h9v2H8v5H5V5H2z"/></svg>',
  ':brick:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#b66d55" d="M1 2h14v12H1z"/><path fill="#e2ad8e" d="M1 6h14v1H1zM7 2h1v4H7zM4 7h1v4H4zM11 7h1v4h-1z"/></svg>',
  ':fire:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#f58b37" d="M7 0h2v4h2v3h3v5h-2v3H4v-2H2V8h3V5h2z"/><path fill="#ffe58b" d="M7 7h2v3h2v3H5v-3h2z"/></svg>',
  ':potion:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#d8e5f5" d="M6 1h4v2H9v3h3v2h2v6H2V8h2V6h3V3H6z"/><path fill="#72d7f0" d="M4 9h8v3H4z"/></svg>',
  ':castle:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#aabbd2" d="M1 2h3v3h2V2h4v3h2V2h3v13H1z"/><path fill="#526b8e" d="M6 9h4v6H6zM2 7h2v2H2zM12 7h2v2h-2z"/></svg>',
  ':tree:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#4caa75" d="M6 0h4v2h3v3h2v4h-3v3H4V9H1V5h2V2h3z"/><path fill="#9b7045" d="M7 10h2v6H7z"/></svg>',
  ':smile:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#f3cf68" d="M3 1h10v2h2v10h-2v2H3v-2H1V3h2z"/><path fill="#433b32" d="M4 4h2v3H4zM10 4h2v3h-2zM4 9h2v2h4V9h2v3h-2v2H6v-2H4z"/></svg>',
  ':laugh:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#f3cf68" d="M3 1h10v2h2v10h-2v2H3v-2H1V3h2z"/><path fill="#433b32" d="M4 4h2v3H4zM10 4h2v3h-2zM4 9h8v3H4z"/></svg>',
  ':diamond:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#70e4f5" d="M4 1h8l3 5-7 9-7-9z"/><path fill="#d7fbff" d="M5 3h3v3H5zM2 6h3v2H2z"/></svg>',
  ':scroll:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#d9bd83" d="M2 1h12v2H2zM1 3h2v10H1zM13 3h2v10h-2zM2 13h12v2H2z"/><path fill="#9b7540" d="M5 5h6v1H5zM5 8h6v1H5zM5 11h4v1H5z"/></svg>',
  ':heart:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#ff6b82" d="M2 2h4v2h4V2h4v2h2v5h-2v2h-2v2H8v2H6v-2H4v-2H2V9H0V4h2z"/></svg>',
  ':gold:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#f4c84b" d="M3 1h10v2h2v10h-2v2H3v-2H1V3h2z"/><path fill="#fff0a0" d="M4 3h5v2H4zM3 6h2v3H3z"/></svg>',
  ':emerald:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#42d68b" d="M5 0h6v2h3v4h2v4h-2v4h-3v2H5v-2H2v-4H0V6h2V2h3z"/><path fill="#b5ffda" d="M5 3h3v4H5z"/></svg>',
  ':redstone:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#e64b55" d="M2 2h12v12H2z"/><path fill="#ffb0a5" d="M5 4h6v2H5zM4 7h2v4H4z"/></svg>',
  ':torch:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#a87545" d="M7 5h3v11H7z"/><path fill="#ffce58" d="M6 1h4v2h2v4H4V3h2z"/><path fill="#fff0a3" d="M7 2h2v3H7z"/></svg>',
  ':cake:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#f2c2d1" d="M2 5h12v3h1v7H1V8h1z"/><path fill="#fff1f3" d="M2 3h3v2H2zM7 2h3v3H7zM12 3h2v2h-2z"/><path fill="#bd6d88" d="M1 10h14v2H1z"/></svg>',
  ':book:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#a45d42" d="M1 1h13v14H1z"/><path fill="#f2dfb8" d="M3 3h9v10H3z"/><path fill="#bd9a64" d="M5 5h5v1H5zM5 8h5v1H5zM5 11h3v1H5z"/></svg>',
  ':crown:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#f5ca53" d="M1 4h2v3h2V4h2v3h2V4h2v3h2V4h2v9H1z"/><path fill="#fff0a0" d="M2 2h2v2H2zM7 1h2v2H7zM12 2h2v2h-2z"/></svg>',
  ':villager:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#bd855d" d="M3 2h10v11H3z"/><path fill="#6b4938" d="M2 1h12v3H2z"/><path fill="#fff" d="M4 5h3v2H4zM9 5h3v2H9z"/><path fill="#45332c" d="M7 8h2v3H7zM5 12h6v2H5z"/></svg>',
  ':creeper:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#5bbd62" d="M2 1h12v14H2z"/><path fill="#183d2b" d="M4 4h3v3H4zM9 4h3v3H9zM6 7h4v2H6zM5 9h2v4H5zM9 9h2v4H9z"/></svg>',
  ':wolf:':'<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#aeb9c8" d="M2 1h3v3h6V1h3v4h1v8h-2v2H3v-2H1V5h1z"/><path fill="#e9f0f8" d="M4 5h2v2H4zM10 5h2v2h-2z"/><path fill="#3c4858" d="M7 9h2v2H7z"/></svg>'
};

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

function render({ name, text, ts, uid, editedAt }, messageId = null) {
  const empty = logEl.querySelector('.chat-empty');
  if (empty) empty.remove();

  const nearBottom = logEl.scrollHeight - logEl.scrollTop - logEl.clientHeight < 80;
  const date = new Date(typeof ts === 'number' ? ts : Date.now());

  const li = document.createElement('li');
  li.className = 'msg'; if (messageId) li.dataset.messageId = messageId;
  const head = document.createElement('div');
  head.className = 'msg-head';
  const who = document.createElement('strong');
  who.textContent = clean(name, MAX_NAME) || '무명';
  const when = document.createElement('time');
  when.dateTime = date.toISOString();
  when.textContent = timeFmt.format(date);
  head.append(who, when);
  const body = document.createElement('p');
  const safeText = clean(text, MAX_TEXT);
  const tokenPattern = /(:sword:|:shield:|:pickaxe:|:axe:|:diamond:|:brick:|:fire:|:potion:|:scroll:|:castle:|:tree:|:smile:|:laugh:|:heart:|:gold:|:emerald:|:redstone:|:torch:|:cake:|:book:|:crown:|:villager:|:creeper:|:wolf:)/g;
  safeText.split(tokenPattern).forEach((part) => {
    if (pixelIcons[part]) { const icon = document.createElement('span'); icon.className = 'pixel-chat-icon'; icon.setAttribute('aria-label', part.slice(1,-1)); icon.innerHTML = pixelIcons[part]; body.append(icon); }
    else body.append(document.createTextNode(part));
  });
  li.append(head, body);
  if (editedAt) { const edited = document.createElement('span'); edited.className = 'msg-edited'; edited.textContent = '수정됨'; when.after(edited); }
  if (messageId && currentUser && (uid === currentUser.uid || currentUser.uid === (CFG.adminUid || ''))) {
    const actions = document.createElement('div'); actions.className = 'msg-actions';
    const edit = document.createElement('button'); edit.type = 'button'; edit.className = 'msg-action'; edit.textContent = '수정';
    edit.addEventListener('click', () => {
      if (li.querySelector('.msg-edit-input')) return;
      const editor = document.createElement('form'); editor.className = 'msg-edit-form';
      const input = document.createElement('input'); input.className = 'msg-edit-input'; input.maxLength = MAX_TEXT; input.value = safeText; input.setAttribute('aria-label','메시지 수정');
      const save = document.createElement('button'); save.type='submit'; save.className='msg-action'; save.textContent='저장';
      const cancel = document.createElement('button'); cancel.type='button'; cancel.className='msg-action'; cancel.textContent='취소'; cancel.addEventListener('click',()=>editor.remove());
      editor.append(input,save,cancel); li.append(editor); input.focus(); input.select();
      editor.addEventListener('submit', async (event) => { event.preventDefault(); const next = clean(input.value, MAX_TEXT); if (!next) return flash('메시지를 비워 둘 수 없어요.'); try { await transport.edit(messageId, next); flash('메시지를 수정했어요!'); } catch (error) { console.error(error); flash('수정하지 못했어요. 로그인과 데이터베이스 규칙을 확인해 주세요.'); } });
    });
    const remove = document.createElement('button'); remove.type='button'; remove.className='msg-action'; remove.textContent='삭제';
    remove.addEventListener('click', async () => { if (!window.confirm('이 메시지를 삭제할까요?')) return; try { await transport.remove(messageId); flash('메시지를 삭제했어요.'); } catch (error) { console.error(error); flash('삭제하지 못했어요. 본인 메시지인지 확인해 주세요.'); } });
    actions.append(edit,remove); li.append(actions);
  }
  logEl.append(li);

  while (logEl.children.length > KEEP) logEl.firstElementChild.remove();
  if (nearBottom) logEl.scrollTop = logEl.scrollHeight;
}

/* ── 전송 방식 1: Firebase Realtime Database ── */
async function createFirebaseTransport(fb) {
  const base = `https://www.gstatic.com/firebasejs/${FB_VERSION}/`;
  const [app, db, authSdk] = await Promise.all([import(base + 'firebase-app.js'), import(base + 'firebase-database.js'), import(base + 'firebase-auth.js')]);
  const existing = app.getApps().find((item) => item.name === '[DEFAULT]');
  const firebaseApp = existing || app.initializeApp(fb);
  const database = db.getDatabase(firebaseApp);
  const auth = authSdk.getAuth(firebaseApp);
  let currentUser = auth.currentUser;
  authSdk.onAuthStateChanged(auth, (user) => { currentUser = user; if (typeof watchMessages === 'function') watchMessages(activePath, roomTitleEl.textContent); });
  let activePath = 'messages';
  let messageUnsubscribe = null;
  let changeUnsubscribe = null;
  let removeUnsubscribe = null;
  const rooms = db.ref(database, 'chatRooms');

  db.onValue(db.ref(database, '.info/connected'), (snap) => setStatus(snap.val() ? 'on' : 'wait', snap.val() ? '연결됨' : '연결 중…'));
  function watchMessages(path, displayTitle) {
    if (messageUnsubscribe) messageUnsubscribe();
    if (changeUnsubscribe) changeUnsubscribe();
    if (removeUnsubscribe) removeUnsubscribe();
    activePath = path;
    logEl.replaceChildren();
    const empty = document.createElement('li'); empty.className = 'chat-empty'; empty.textContent = '첫 메시지를 남겨 보세요.'; logEl.append(empty);
    messageUnsubscribe = db.onChildAdded(db.query(db.ref(database, path), db.limitToLast(KEEP)), (snap) => render(snap.val(), snap.key));
    changeUnsubscribe = db.onChildChanged(db.query(db.ref(database, path), db.limitToLast(KEEP)), (snap) => {
      const old = Array.from(logEl.children).find((item) => item.dataset.messageId === snap.key);
      if (old) old.remove();
      render(snap.val(), snap.key);
    });
    removeUnsubscribe = db.onChildRemoved(db.query(db.ref(database, path), db.limitToLast(KEEP)), (snap) => {
      const old = Array.from(logEl.children).find((item) => item.dataset.messageId === snap.key);
      if (old) old.remove();
    });
    roomTitleEl.textContent = path === 'messages' ? '자유 채팅방' : (displayTitle || '공개 채팅방');
  }
  watchMessages('messages');
  db.onValue(rooms, (snap) => {
    const data = snap.val() || {};
    roomListEl.replaceChildren();
    const global = document.createElement('button'); global.type='button'; global.className='chat-room-chip'; global.textContent='# 자유 채팅'; global.setAttribute('aria-pressed', String(activePath==='messages'));
    global.addEventListener('click', () => { watchMessages('messages'); renderRoomButtons(); }); roomListEl.append(global);
    Object.entries(data).sort((a,b)=>Number(a[1]?.meta?.createdAt||0)-Number(b[1]?.meta?.createdAt||0)).forEach(([id, room]) => {
      if (!room || !room.meta || room.meta.visibility !== 'public') return;
      const button=document.createElement('button'); button.type='button'; button.className='chat-room-chip'; button.textContent='# '+clean(room.meta.name,24); button.setAttribute('aria-pressed',String(activePath===`chatRooms/${id}/messages`));
      button.addEventListener('click',()=>{watchMessages(`chatRooms/${id}/messages`, clean(room.meta.name,24)); renderRoomButtons();}); roomListEl.append(button);
    });
  });
  function renderRoomButtons() { Array.from(roomListEl.children).forEach((button) => { const selected = (button.textContent === '# 자유 채팅' && activePath === 'messages') || (button.textContent !== '# 자유 채팅' && roomTitleEl.textContent === button.textContent.slice(2)); button.setAttribute('aria-pressed', String(selected)); }); }
  createRoomForm.addEventListener('submit', async (event) => {
    event.preventDefault(); const name=clean(roomNameInput.value,24); if(name.length<2) return flash('방 이름은 2글자 이상 입력해 주세요.');
    try { const ref=db.push(rooms); await db.set(db.ref(database,`chatRooms/${ref.key}/meta`),{name,visibility:'public',createdAt:db.serverTimestamp()}); roomNameInput.value=''; watchMessages(`chatRooms/${ref.key}/messages`, name); renderRoomButtons(); flash('공개 채팅방을 만들었습니다.'); }
    catch(error) { console.error('[ASGARD chat room]',error); flash('방 생성에 실패했습니다. Firebase 규칙을 확인해 주세요.'); }
  });
  return {
    send: ({ name, text }) => db.push(db.ref(database, activePath), { name, text, uid: currentUser ? currentUser.uid : '', ts: db.serverTimestamp() }),
    edit: (id, text) => db.update(db.ref(database, `${activePath}/${id}`), { text, editedAt: db.serverTimestamp() }),
    remove: (id) => db.remove(db.ref(database, `${activePath}/${id}`))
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
if (!firebaseReady) { createRoomForm.querySelector('button').disabled = true; createRoomForm.title = '공개 채팅방 생성은 Firebase 연결 후 사용할 수 있어요.'; }

nameEl.value = clean(store('asgard:name'), MAX_NAME) || `여행자${Math.floor(100 + Math.random() * 900)}`;

if (emojiToggle && emojiPicker) {
  emojiToggle.addEventListener('click', () => { const open = emojiPicker.hidden; emojiPicker.hidden = !open; emojiToggle.setAttribute('aria-expanded', String(open)); });
  emojiPicker.addEventListener('click', (event) => { const button = event.target.closest('[data-emoji]'); if (!button) return; const start = textEl.selectionStart ?? textEl.value.length; const end = textEl.selectionEnd ?? start; textEl.setRangeText(button.dataset.emoji, start, end, 'end'); textEl.focus(); });
}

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
