/* ASGARD SOCIAL HUB
 * Firebase Authentication + Realtime Database + WebRTC mesh voice rooms.
 * Public profile data contains nicknames only; email addresses stay in Firebase Auth.
 */
(async function () {
  'use strict';

  const CFG = window.ASGARD_CONFIG || {};
  const fb = CFG.firebase || {};
  const $ = (id) => document.getElementById(id);
  const FB_VERSION = '10.12.2';
  const clean = (value, max) => String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  const normalize = (value) => clean(value, 16).toLocaleLowerCase('ko-KR');
  async function hashRoomCode(value) {
    const bytes = new TextEncoder().encode(String(value));
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }

  const authPanel = $('socialAuthPanel');
  const memberPanel = $('socialMemberPanel');
  const statusEl = $('socialStatus');
  const profileNameEl = $('socialProfileName');
  const profileTitleEl = $('socialProfileTitle');
  const bugReportForm = $('bugReportForm');
  const bugReportStatus = $('bugReportStatus');
  const loginBtn = $('socialLoginBtn');
  const signupBtn = $('socialSignupBtn');
  const friendSearchForm = $('friendSearchForm');
  const friendSearchInput = $('friendSearchInput');
  const friendSearchResults = $('friendSearchResults');
  const friendListEl = $('friendList');
  const incomingListEl = $('incomingRequests');
  const outgoingListEl = $('outgoingRequests');
  const voiceRoomList = $('voiceRoomList');
  const voiceStatus = $('voiceStatus');
  const voiceCurrentRoom = $('voiceCurrentRoom');
  const voiceMembers = $('voiceMembers');
  const remoteAudio = $('remoteAudio');

  let api = null;
  let auth = null;
  let db = null;
  let currentUser = null;
  let currentProfile = null;
  let friendsData = {};
  let profileDirectory = {};
  let incomingData = {};
  let outgoingData = {};
  let roomDirectory = {};
  let profilePresence = {};
  let subscriptions = [];
  let pendingDisplayName = '';
  let activeRoom = null;
  let localStream = null;
  let muted = false;
  let memberUnsubscribe = null;
  let signalUnsubscribe = null;
  let memberListUnsubscribe = null;
  const peers = new Map();
  const pendingIce = new Map();
  const remoteAudios = new Map();

  function message(text, kind) {
    statusEl.textContent = text || '';
    statusEl.dataset.kind = kind || 'info';
  }

  function voiceMessage(text, kind) {
    voiceStatus.textContent = text || '';
    voiceStatus.dataset.kind = kind || 'info';
  }

  function firebaseReady() {
    return Boolean(fb.apiKey && fb.authDomain && fb.databaseURL && fb.projectId && fb.appId) &&
      !/YOUR_/i.test([fb.apiKey, fb.authDomain, fb.databaseURL, fb.projectId, fb.appId].join(' '));
  }

  function makeEmpty(container, text) {
    container.replaceChildren();
    const p = document.createElement('p');
    p.className = 'social-empty';
    p.textContent = text;
    container.appendChild(p);
  }

  function makeAction(label, className, handler) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className || 'btn btn-sm';
    button.textContent = label;
    button.addEventListener('click', handler);
    return button;
  }

  function makeSocialRow(title, detail, profileTitle) {
    const row = document.createElement('div');
    row.className = 'social-row';
    const copy = document.createElement('div');
    copy.className = 'social-row-copy';
    const strong = document.createElement('strong');
    strong.textContent = title;
    const small = document.createElement('span');
    small.textContent = detail || '';
    copy.append(strong, small);
    if (['Level1', 'Level2', 'Level3'].includes(profileTitle)) {
      const badge = document.createElement('span');
      badge.className = 'profile-title-chip';
      badge.textContent = profileTitle;
      copy.appendChild(badge);
    }
    row.appendChild(copy);
    return row;
  }

  function updateOwnProfileDisplay() {
    if (!currentProfile) return;
    profileNameEl.textContent = currentProfile.displayName || 'ASGARD 사용자';
    const title = ['Level1', 'Level2', 'Level3'].includes(currentProfile.title) ? currentProfile.title : '';
    if (profileTitleEl) {
      profileTitleEl.textContent = title;
      profileTitleEl.hidden = !title;
    }
  }

  function stopSubscriptions() {
    subscriptions.forEach((unsubscribe) => {
      try { unsubscribe(); } catch (_) { /* already stopped */ }
    });
    subscriptions = [];
  }

  async function connect() {
    if (!firebaseReady()) {
      throw new Error('Firebase 설정이 아직 비어 있어요. README의 Firebase 연결과 보안 규칙 설정을 먼저 완료해 주세요.');
    }
    if (api) return api;
    const base = `https://www.gstatic.com/firebasejs/${FB_VERSION}/`;
    const [appApi, authApi, dbApi] = await Promise.all([
      import(base + 'firebase-app.js'),
      import(base + 'firebase-auth.js'),
      import(base + 'firebase-database.js')
    ]);
    const existing = appApi.getApps().find((app) => app.name === 'asgard-social');
    const app = existing || appApi.initializeApp(fb, 'asgard-social');
    auth = authApi.getAuth(app);
    db = dbApi.getDatabase(app);
    api = { appApi, authApi, dbApi };
    authApi.onAuthStateChanged(auth, async (user) => {
      currentUser = user || null;
      if (!user) {
        await leaveVoiceRoom(true);
        stopSubscriptions();
        currentProfile = null;
        authPanel.hidden = false;
        memberPanel.hidden = true;
        message('로그인하면 친구와 음성채팅을 이용할 수 있어요.', 'info');
        return;
      }
      try {
        const profileSnap = await dbApi.get(dbApi.ref(db, `userProfiles/${user.uid}`));
        const storedProfile = profileSnap.val() || {};
        let fallbackName = clean(storedProfile.displayName || pendingDisplayName || (user.email || '').split('@')[0] || '여행자', 16);
        if (fallbackName.length < 2) fallbackName = '여행자';
        const normalizedName = normalize(fallbackName);
        const profileWrites = [];
        if (storedProfile.displayName !== fallbackName) {
          profileWrites.push(dbApi.set(dbApi.ref(db, `userProfiles/${user.uid}/displayName`), fallbackName));
        }
        if (storedProfile.normalizedName !== normalizedName) {
          profileWrites.push(dbApi.set(dbApi.ref(db, `userProfiles/${user.uid}/normalizedName`), normalizedName));
        }
        if (!storedProfile.createdAt) {
          profileWrites.push(dbApi.set(dbApi.ref(db, `userProfiles/${user.uid}/createdAt`), dbApi.serverTimestamp()));
        }
        if (profileWrites.length) await Promise.all(profileWrites);
        currentProfile = { ...storedProfile, displayName: fallbackName, normalizedName };
        pendingDisplayName = '';
        authPanel.hidden = true;
        memberPanel.hidden = false;
        updateOwnProfileDisplay();
        message(`${currentProfile.displayName || '사용자'}님, ASGARD 커뮤니티에 오신 것을 환영합니다.`, 'success');
        startSubscriptions();
      } catch (error) {
        console.error('[ASGARD social profile]', error);
        message('프로필을 불러오지 못했어요. Firebase 보안 규칙을 확인해 주세요.', 'error');
      }
    });
    return api;
  }

  function startSubscriptions() {
    stopSubscriptions();
    if (!currentUser) return;
    const dbApi = api.dbApi;
    const uid = currentUser.uid;
    subscriptions.push(dbApi.onValue(dbApi.ref(db, `friends/${uid}`), (snap) => {
      friendsData = snap.val() || {};
      renderFriends();
    }));
    subscriptions.push(dbApi.onValue(dbApi.ref(db, `friendRequests/${uid}`), (snap) => {
      incomingData = snap.val() || {};
      renderIncoming();
    }));
    subscriptions.push(dbApi.onValue(dbApi.ref(db, `friendOutbox/${uid}`), (snap) => {
      outgoingData = snap.val() || {};
      renderOutgoing();
      reconcileAcceptedOutbox();
    }));
    subscriptions.push(dbApi.onValue(dbApi.ref(db, 'userProfiles'), (snap) => {
      profileDirectory = snap.val() || {};
      if (profileDirectory[uid]) {
        currentProfile = profileDirectory[uid];
        updateOwnProfileDisplay();
      }
      renderFriends();
    }));
    subscriptions.push(dbApi.onValue(dbApi.ref(db, 'voiceRooms'), (snap) => {
      roomDirectory = snap.val() || {};
      renderRooms();
    }));
  }

  function renderFriends() {
    const entries = Object.entries(friendsData || {});
    if (!entries.length) return makeEmpty(friendListEl, '아직 친구가 없어요. 닉네임을 검색해 친구 요청을 보내보세요.');
    friendListEl.replaceChildren();
    entries.sort((a, b) => String(a[1].displayName || '').localeCompare(String(b[1].displayName || ''), 'ko'));
    entries.forEach(([friendUid, friend]) => {
      const profile = profileDirectory[friendUid] || {};
      const row = makeSocialRow(friend.displayName || profile.displayName || '이름 없는 사용자', 'ASGARD 친구', profile.title || friend.title);
      row.appendChild(makeAction('내 목록에서 삭제', 'btn btn-sm social-danger', async () => {
        if (!currentUser) return;
        try {
          await api.dbApi.remove(api.dbApi.ref(db, `friends/${currentUser.uid}/${friendUid}`));
          message(`${friend.displayName || '친구'}님을 친구 목록에서 삭제했어요.`, 'success');
        } catch (error) {
          console.error('[ASGARD remove friend]', error);
          message('친구 삭제에 실패했어요. 데이터베이스 규칙을 확인해 주세요.', 'error');
        }
      }));
      friendListEl.appendChild(row);
    });
  }

  function renderIncoming() {
    const entries = Object.entries(incomingData || {}).filter(([, request]) => request && request.status === 'pending');
    if (!entries.length) return makeEmpty(incomingListEl, '새로운 친구 요청이 없어요.');
    incomingListEl.replaceChildren();
    entries.forEach(([requestId, request]) => {
      const row = makeSocialRow(request.fromName || '알 수 없는 사용자', '친구 요청을 보냈어요.');
      row.appendChild(makeAction('수락', 'btn btn-sm btn-primary', () => respondToRequest(requestId, request, true)));
      row.appendChild(makeAction('거절', 'btn btn-sm social-danger', () => respondToRequest(requestId, request, false)));
      incomingListEl.appendChild(row);
    });
  }

  const reconciledRequests = new Set();
  async function reconcileAcceptedOutbox() {
    if (!currentUser || !api) return;
    for (const [requestId, request] of Object.entries(outgoingData || {})) {
      if (!request || request.status !== 'accepted' || !request.toUid || friendsData[request.toUid] || reconciledRequests.has(requestId)) continue;
      reconciledRequests.add(requestId);
      try {
        await api.dbApi.set(api.dbApi.ref(db, `friends/${currentUser.uid}/${request.toUid}`), {
          uid: request.toUid,
          displayName: request.toName || 'ASGARD 사용자',
          since: api.dbApi.serverTimestamp()
        });
      } catch (error) {
        reconciledRequests.delete(requestId);
        console.warn('[ASGARD friend sync]', error);
      }
    }
  }

  function renderOutgoing() {
    const entries = Object.entries(outgoingData || {});
    if (!entries.length) return makeEmpty(outgoingListEl, '보낸 친구 요청이 없어요.');
    outgoingListEl.replaceChildren();
    entries.slice(-12).reverse().forEach(([requestId, request]) => {
      const status = request.status === 'accepted' ? '친구 요청 수락됨' : request.status === 'declined' ? '친구 요청 거절됨' : '응답 대기 중';
      const row = makeSocialRow(request.toName || '사용자', status);
      if (request.status === 'pending') {
        row.appendChild(makeAction('요청 취소', 'btn btn-sm social-quiet', async () => {
          try {
            const updates = {};
            updates[`friendRequests/${request.toUid}/${requestId}`] = null;
            updates[`friendOutbox/${currentUser.uid}/${requestId}`] = null;
            await api.dbApi.update(api.dbApi.ref(db), updates);
          } catch (error) {
            console.error('[ASGARD cancel request]', error);
            message('요청을 취소하지 못했어요.', 'error');
          }
        }));
      }
      outgoingListEl.appendChild(row);
    });
  }

  async function respondToRequest(requestId, request, accept) {
    if (!currentUser || !request || request.toUid !== currentUser.uid) return;
    try {
      const updates = {};
      updates[`friendRequests/${currentUser.uid}/${requestId}/status`] = accept ? 'accepted' : 'declined';
      updates[`friendOutbox/${request.fromUid}/${requestId}/status`] = accept ? 'accepted' : 'declined';
      if (accept) {
        const myName = currentProfile.displayName || 'ASGARD 사용자';
        updates[`friends/${currentUser.uid}/${request.fromUid}`] = {
          uid: request.fromUid, displayName: request.fromName || 'ASGARD 사용자', since: api.dbApi.serverTimestamp()
        };
      }
      await api.dbApi.update(api.dbApi.ref(db), updates);
      message(accept ? `${request.fromName || '사용자'}님과 친구가 되었어요.` : '친구 요청을 거절했어요.', 'success');
    } catch (error) {
      console.error('[ASGARD respond request]', error);
      message('친구 요청 처리에 실패했어요. Firebase 보안 규칙을 확인해 주세요.', 'error');
    }
  }

  friendSearchForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!currentUser || !api) return;
    const searchName = clean(friendSearchInput.value, 16);
    if (searchName.length < 2) {
      makeEmpty(friendSearchResults, '닉네임을 2글자 이상 입력해 주세요.');
      return;
    }
    makeEmpty(friendSearchResults, '사용자를 찾고 있어요…');
    try {
      const q = api.dbApi.query(api.dbApi.ref(db, 'userProfiles'), api.dbApi.orderByChild('normalizedName'), api.dbApi.equalTo(normalize(searchName)));
      const snap = await api.dbApi.get(q);
      const matches = snap.val() || {};
      const entries = Object.entries(matches).filter(([uid]) => uid !== currentUser.uid);
      if (!entries.length) return makeEmpty(friendSearchResults, '일치하는 사용자가 없어요. 닉네임을 다시 확인해 주세요.');
      friendSearchResults.replaceChildren();
      entries.forEach(([uid, profile]) => {
        const row = makeSocialRow(profile.displayName || 'ASGARD 사용자', '닉네임 일치', profile.title);
        const alreadyFriend = Boolean(friendsData[uid]);
        const hasPending = Object.values(outgoingData).some((item) => item && item.toUid === uid && item.status === 'pending');
        const inbound = Object.values(incomingData).some((item) => item && item.fromUid === uid && item.status === 'pending');
        if (alreadyFriend) { const button = makeAction('이미 친구', 'btn btn-sm social-quiet', () => {}); button.disabled = true; row.appendChild(button); }
        else if (hasPending) { const button = makeAction('요청 보냄', 'btn btn-sm social-quiet', () => {}); button.disabled = true; row.appendChild(button); }
        else if (inbound) row.appendChild(makeAction('받은 요청 확인', 'btn btn-sm social-quiet', () => { incomingListEl.scrollIntoView({ behavior: 'smooth', block: 'center' }); }));
        else row.appendChild(makeAction('친구 요청', 'btn btn-sm btn-primary', () => sendFriendRequest(uid, profile.displayName || 'ASGARD 사용자')));
        friendSearchResults.appendChild(row);
      });
    } catch (error) {
      console.error('[ASGARD friend search]', error);
      makeEmpty(friendSearchResults, '검색에 실패했어요. 로그인 상태와 Firebase 보안 규칙을 확인해 주세요.');
    }
  });

  async function sendFriendRequest(targetUid, targetName) {
    if (!currentUser || targetUid === currentUser.uid) return;
    if (friendsData[targetUid]) return message('이미 친구인 사용자예요.', 'info');
    try {
      const reqRef = api.dbApi.push(api.dbApi.ref(db, `friendRequests/${targetUid}`));
      const requestId = reqRef.key;
      const myName = currentProfile.displayName || 'ASGARD 사용자';
      const createdAt = api.dbApi.serverTimestamp();
      const updates = {};
      updates[`friendRequests/${targetUid}/${requestId}`] = {
        fromUid: currentUser.uid, fromName: myName, toUid: targetUid, status: 'pending', createdAt
      };
      updates[`friendOutbox/${currentUser.uid}/${requestId}`] = {
        fromUid: currentUser.uid, toUid: targetUid, toName: targetName, status: 'pending', createdAt
      };
      await api.dbApi.update(api.dbApi.ref(db), updates);
      message(`${targetName}님에게 친구 요청을 보냈어요.`, 'success');
      friendSearchForm.requestSubmit();
    } catch (error) {
      console.error('[ASGARD send friend request]', error);
      message('친구 요청을 보내지 못했어요. 상대방이 이미 요청을 보냈는지도 확인해 주세요.', 'error');
    }
  }

  function renderRooms() {
    const entries = Object.entries(roomDirectory || {}).filter(([, room]) => room && room.meta);
    entries.sort((a, b) => Number(b[1].meta.createdAt || 0) - Number(a[1].meta.createdAt || 0));
    if (!entries.length) return makeEmpty(voiceRoomList, '아직 음성채팅 방이 없어요. 첫 번째 방을 만들어 보세요.');
    voiceRoomList.replaceChildren();
    entries.forEach(([roomId, room]) => {
      const meta = room.meta || {};
      const members = room.members || {};
      const count = Object.keys(members).length;
      const row = makeSocialRow(meta.name || '이름 없는 방', `${meta.visibility === 'private' ? '🔒 비밀방' : '🌐 공개방'} · ${count}명 참여 중`);
      if (activeRoom && activeRoom.id === roomId) {
        const badge = document.createElement('span'); badge.className = 'social-live-badge'; badge.textContent = '참여 중'; row.appendChild(badge);
      } else {
        const join = makeAction(activeRoom ? '먼저 현재 방에서 나가기' : (meta.visibility === 'private' ? '코드 입력 후 입장' : '입장'), 'btn btn-sm btn-primary', async () => {
          if (meta.visibility === 'private') {
            const code = window.prompt('비밀 음성방 초대 코드를 입력하세요.');
            if (!code) return;
            if (await hashRoomCode(code.trim()) !== meta.accessCodeHash) return voiceMessage('초대 코드가 올바르지 않습니다.', 'error');
          }
          joinVoiceRoom(roomId, meta);
        });
        join.disabled = Boolean(activeRoom);
        row.appendChild(join);
      }
      if (currentUser && meta.createdBy === currentUser.uid && count === 0) {
        row.appendChild(makeAction('방 삭제', 'btn btn-sm social-danger', async () => {
          try { await api.dbApi.remove(api.dbApi.ref(db, `voiceRooms/${roomId}/meta`)); }
          catch (error) { console.error(error); voiceMessage('방을 삭제하지 못했어요.', 'error'); }
        }));
      }
      voiceRoomList.appendChild(row);
    });
  }

  $('createVoiceRoomForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!currentUser || !api) return;
    if (activeRoom) return voiceMessage('새 방을 만들기 전에 현재 방에서 나가주세요.', 'error');
    const roomName = clean($('voiceRoomName').value, 24);
    if (roomName.length < 2) return voiceMessage('방 이름은 2글자 이상 입력해 주세요.', 'error');
    try {
      const privacy = $('voiceRoomPrivacy').value;
      let accessCode = '';
      if (privacy === 'private') {
        const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
        const random = new Uint32Array(14); crypto.getRandomValues(random);
        accessCode = Array.from(random, (value) => alphabet[value % alphabet.length]).join('');
        window.alert(`비밀 음성방 초대 코드입니다. 친구에게 안전하게 전달하세요.\n\n${accessCode}\n\n이 코드는 다시 표시되지 않습니다.`);
      }
      const roomRef = api.dbApi.push(api.dbApi.ref(db, 'voiceRooms'));
      const roomId = roomRef.key;
      await api.dbApi.set(api.dbApi.ref(db, `voiceRooms/${roomId}/meta`), {
        name: roomName,
        createdBy: currentUser.uid,
        createdByName: currentProfile.displayName || 'ASGARD 사용자',
        visibility: privacy,
        ...(privacy === 'private' ? { accessCodeHash: await hashRoomCode(accessCode.trim()) } : {}),
        createdAt: api.dbApi.serverTimestamp()
      });
      $('voiceRoomName').value = '';
      await joinVoiceRoom(roomId, { name: roomName });
    } catch (error) {
      console.error('[ASGARD create voice room]', error);
      voiceMessage('방을 만들지 못했어요. Firebase 규칙과 마이크 권한을 확인해 주세요.', 'error');
    }
  });

  async function sendSignal(targetUid, type, payload) {
    if (!activeRoom || !currentUser) return;
    const signalRef = api.dbApi.push(api.dbApi.ref(db, `voiceSignals/${targetUid}`));
    await api.dbApi.set(signalRef, {
      fromUid: currentUser.uid,
      toUid: targetUid,
      roomId: activeRoom.id,
      type,
      payload,
      createdAt: api.dbApi.serverTimestamp()
    });
  }

  function getPeer(peerUid) {
    if (peers.has(peerUid)) return peers.get(peerUid);
    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    });
    localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
    pc.onicecandidate = (event) => {
      if (event.candidate) sendSignal(peerUid, 'ice', event.candidate.toJSON()).catch((error) => console.warn('[ASGARD voice ICE]', error));
    };
    pc.ontrack = (event) => {
      let audio = remoteAudios.get(peerUid);
      if (!audio) {
        const item = document.createElement('div');
        item.className = 'voice-audio-peer';
        const label = document.createElement('span');
        label.textContent = peerUid.slice(0, 7);
        audio = document.createElement('audio');
        audio.autoplay = true;
        audio.playsInline = true;
        item.append(label, audio);
        remoteAudio.appendChild(item);
        remoteAudios.set(peerUid, audio);
      }
      audio.srcObject = event.streams[0];
      audio.play().catch(() => voiceMessage('상대 음성을 재생하려면 페이지를 한 번 클릭해 주세요.', 'info'));
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') voiceMessage('일부 네트워크에서 직접 연결에 실패했어요. TURN 중계 서버 설정이 필요할 수 있습니다.', 'error');
    };
    peers.set(peerUid, pc);
    return pc;
  }

  async function startOffer(peerUid) {
    if (!activeRoom || peers.has(peerUid)) return;
    try {
      const pc = getPeer(peerUid);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await sendSignal(peerUid, 'offer', pc.localDescription.toJSON());
    } catch (error) {
      console.error('[ASGARD voice offer]', error);
      voiceMessage('음성 연결을 시작하지 못했어요.', 'error');
    }
  }

  async function flushIce(peerUid, pc) {
    const list = pendingIce.get(peerUid) || [];
    pendingIce.delete(peerUid);
    for (const candidate of list) {
      try { await pc.addIceCandidate(new RTCIceCandidate(candidate)); }
      catch (error) { console.warn('[ASGARD queued ICE]', error); }
    }
  }

  async function receiveSignal(snapshot) {
    const signal = snapshot.val();
    if (!signal || !activeRoom || signal.roomId !== activeRoom.id || signal.toUid !== currentUser.uid || signal.fromUid === currentUser.uid) {
      await api.dbApi.remove(snapshot.ref);
      return;
    }
    const peerUid = signal.fromUid;
    try {
      const pc = getPeer(peerUid);
      if (signal.type === 'offer') {
        await pc.setRemoteDescription(new RTCSessionDescription(signal.payload));
        await flushIce(peerUid, pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await sendSignal(peerUid, 'answer', pc.localDescription.toJSON());
      } else if (signal.type === 'answer') {
        if (!pc.currentRemoteDescription) {
          await pc.setRemoteDescription(new RTCSessionDescription(signal.payload));
          await flushIce(peerUid, pc);
        }
      } else if (signal.type === 'ice') {
        if (pc.remoteDescription) await pc.addIceCandidate(new RTCIceCandidate(signal.payload));
        else {
          const queue = pendingIce.get(peerUid) || [];
          queue.push(signal.payload);
          pendingIce.set(peerUid, queue);
        }
      }
    } catch (error) {
      console.error('[ASGARD voice signal]', error);
      voiceMessage('음성 신호를 처리하지 못했어요. 네트워크 연결을 확인해 주세요.', 'error');
    } finally {
      try { await api.dbApi.remove(snapshot.ref); } catch (_) { /* signal may already be removed */ }
    }
  }

  async function joinVoiceRoom(roomId, meta) {
    if (!currentUser || !api) return;
    if (activeRoom) return voiceMessage('먼저 현재 음성방에서 나가주세요.', 'error');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.isSecureContext) {
      return voiceMessage('음성채팅은 HTTPS 사이트에서 마이크 권한을 허용해야 사용할 수 있어요.', 'error');
    }
    if (typeof RTCPeerConnection === 'undefined') {
      return voiceMessage('이 브라우저는 WebRTC 음성채팅을 지원하지 않아요.', 'error');
    }
    try {
      voiceMessage('마이크 연결을 요청하고 있어요…', 'info');
      localStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
      activeRoom = { id: roomId, name: meta.name || 'ASGARD 음성방', uid: currentUser.uid };
      const memberRef = api.dbApi.ref(db, `voiceRooms/${roomId}/members/${currentUser.uid}`);
      await api.dbApi.set(memberRef, {
        uid: currentUser.uid,
        displayName: currentProfile.displayName || 'ASGARD 사용자',
        joinedAt: api.dbApi.serverTimestamp()
      });
      await api.dbApi.onDisconnect(memberRef).remove();
      const membersRef = api.dbApi.ref(db, `voiceRooms/${roomId}/members`);
      const signalsRef = api.dbApi.ref(db, `voiceSignals/${currentUser.uid}`);
      memberUnsubscribe = api.dbApi.onChildAdded(membersRef, (snapshot) => {
        const peerUid = snapshot.key;
        if (peerUid && peerUid !== currentUser.uid && currentUser.uid.localeCompare(peerUid) < 0) startOffer(peerUid);
      });
      signalUnsubscribe = api.dbApi.onChildAdded(signalsRef, receiveSignal);
      memberListUnsubscribe = api.dbApi.onValue(membersRef, (snapshot) => {
        const members = snapshot.val() || {};
        voiceMembers.replaceChildren();
        Object.values(members).forEach((member) => {
          const chip = document.createElement('span');
          chip.className = 'voice-member-chip';
          chip.textContent = member.displayName || '사용자';
          voiceMembers.appendChild(chip);
        });
        renderRooms();
      });
      voiceCurrentRoom.textContent = activeRoom.name;
      voiceCurrentRoom.hidden = false;
      $('voiceLeave').hidden = false;
      $('voiceMute').hidden = false;
      voiceMessage('음성방에 연결됐어요. 다른 참여자가 입장하면 자동으로 연결됩니다.', 'success');
      renderRooms();
    } catch (error) {
      console.error('[ASGARD join voice room]', error);
      const failedRoom = activeRoom;
      if (memberUnsubscribe) { try { memberUnsubscribe(); } catch (_) {} memberUnsubscribe = null; }
      if (memberListUnsubscribe) { try { memberListUnsubscribe(); } catch (_) {} memberListUnsubscribe = null; }
      if (signalUnsubscribe) { try { signalUnsubscribe(); } catch (_) {} signalUnsubscribe = null; }
      if (failedRoom && currentUser && api) {
        const memberRef = api.dbApi.ref(db, `voiceRooms/${failedRoom.id}/members/${currentUser.uid}`);
        try { await api.dbApi.onDisconnect(memberRef).cancel(); } catch (_) {}
        try { await api.dbApi.remove(memberRef); } catch (_) {}
      }
      if (localStream) localStream.getTracks().forEach((track) => track.stop());
      localStream = null;
      activeRoom = null;
      voiceCurrentRoom.hidden = true;
      $('voiceLeave').hidden = true;
      $('voiceMute').hidden = true;
      voiceMessage(error && error.name === 'NotAllowedError' ? '마이크 권한이 거부됐어요. 브라우저 주소창에서 마이크 권한을 허용해 주세요.' : '음성방에 입장하지 못했어요. 마이크와 Firebase 설정을 확인해 주세요.', 'error');
      renderRooms();
    }
  }

  async function leaveVoiceRoom(silent) {
    if (!activeRoom) return;
    const room = activeRoom;
    if (memberUnsubscribe) { try { memberUnsubscribe(); } catch (_) {} memberUnsubscribe = null; }
    if (memberListUnsubscribe) { try { memberListUnsubscribe(); } catch (_) {} memberListUnsubscribe = null; }
    if (signalUnsubscribe) { try { signalUnsubscribe(); } catch (_) {} signalUnsubscribe = null; }
    peers.forEach((pc) => { try { pc.close(); } catch (_) {} });
    peers.clear();
    pendingIce.clear();
    remoteAudios.clear();
    remoteAudio.replaceChildren();
    if (localStream) localStream.getTracks().forEach((track) => track.stop());
    localStream = null;
    const uid = room.uid || (currentUser && currentUser.uid);
    activeRoom = null;
    if (uid && db && api) {
      const memberRef = api.dbApi.ref(db, `voiceRooms/${room.id}/members/${uid}`);
      try { await api.dbApi.onDisconnect(memberRef).cancel(); } catch (_) {}
      try { await api.dbApi.remove(memberRef); } catch (_) {}
      try { await api.dbApi.remove(api.dbApi.ref(db, `voiceSignals/${uid}`)); } catch (_) {}
      try {
        const membersSnap = await api.dbApi.get(api.dbApi.ref(db, `voiceRooms/${room.id}/members`));
        if (!membersSnap.exists()) await api.dbApi.remove(api.dbApi.ref(db, `voiceRooms/${room.id}/meta`));
      } catch (_) { /* room metadata can be cleaned by its owner later */ }
    }
    voiceCurrentRoom.hidden = true;
    $('voiceLeave').hidden = true;
    $('voiceMute').hidden = true;
    $('voiceMute').textContent = '마이크 끄기';
    muted = false;
    voiceMembers.replaceChildren();
    renderRooms();
    if (!silent) voiceMessage('음성방에서 나왔어요.', 'info');
  }

  $('voiceLeave').addEventListener('click', () => leaveVoiceRoom(false));
  $('voiceMute').addEventListener('click', () => {
    if (!localStream) return;
    muted = !muted;
    localStream.getAudioTracks().forEach((track) => { track.enabled = !muted; });
    $('voiceMute').textContent = muted ? '마이크 켜기' : '마이크 끄기';
    voiceMessage(muted ? '마이크가 꺼져 있어요.' : '마이크가 켜져 있어요.', 'info');
  });

  if (bugReportForm) {
    bugReportForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const setBugStatus = (text, kind) => {
        bugReportStatus.textContent = text;
        bugReportStatus.dataset.kind = kind || 'info';
      };
      if (!currentUser || !api) {
        setBugStatus('제보하려면 먼저 친구·음성채팅 영역에서 ASGARD 계정으로 로그인해 주세요.', 'error');
        return;
      }
      const category = clean($('bugReportCategory').value, 40);
      const description = clean($('bugReportDescription').value, 1200);
      if (description.length < 10) {
        setBugStatus('문제 상황을 10자 이상 자세히 적어주세요.', 'error');
        return;
      }
      const submitButton = bugReportForm.querySelector('button[type="submit"]');
      submitButton.disabled = true;
      try {
        const reportRef = api.dbApi.push(api.dbApi.ref(db, 'bugReports'));
        await api.dbApi.set(reportRef, {
          uid: currentUser.uid,
          nickname: clean(currentProfile && currentProfile.displayName, 16) || 'ASGARD 사용자',
          category,
          description,
          createdAt: api.dbApi.serverTimestamp(),
          status: 'open'
        });
        bugReportForm.reset();
        setBugStatus('버그 제보가 접수되었습니다. 운영진이 확인할게요.', 'success');
      } catch (error) {
        console.error('[ASGARD bug report]', error);
        setBugStatus('제보를 제출하지 못했어요. Firebase 연결과 데이터베이스 보안 규칙을 확인해 주세요.', 'error');
      } finally {
        submitButton.disabled = false;
      }
    });
  }

  loginBtn.addEventListener('click', async () => {
    const email = clean($('socialEmail').value, 120);
    const password = $('socialPassword').value;
    if (!email || !password) return message('이메일과 비밀번호를 입력해 주세요.', 'error');
    try {
      await connect();
      pendingDisplayName = clean($('socialDisplayName').value, 16);
      await api.authApi.signInWithEmailAndPassword(auth, email, password);
      message('로그인 요청을 처리하고 있어요…', 'info');
    } catch (error) {
      console.error('[ASGARD social login]', error);
      message(error.code === 'auth/invalid-credential' ? '이메일 또는 비밀번호를 확인해 주세요.' : (error.message || '로그인하지 못했어요.'), 'error');
    }
  });

  signupBtn.addEventListener('click', async () => {
    const displayName = clean($('socialDisplayName').value, 16);
    const email = clean($('socialEmail').value, 120);
    const password = $('socialPassword').value;
    if (displayName.length < 2) return message('가입할 닉네임은 2글자 이상 입력해 주세요.', 'error');
    if (!email || password.length < 8) return message('이메일을 입력하고 비밀번호를 8자 이상 설정해 주세요.', 'error');
    try {
      await connect();
      pendingDisplayName = displayName;
      const credential = await api.authApi.createUserWithEmailAndPassword(auth, email, password);
      const profile = { displayName, normalizedName: normalize(displayName), createdAt: api.dbApi.serverTimestamp() };
      await Promise.all([
        api.dbApi.set(api.dbApi.ref(db, `userProfiles/${credential.user.uid}/displayName`), profile.displayName),
        api.dbApi.set(api.dbApi.ref(db, `userProfiles/${credential.user.uid}/normalizedName`), profile.normalizedName),
        api.dbApi.set(api.dbApi.ref(db, `userProfiles/${credential.user.uid}/createdAt`), profile.createdAt)
      ]);
      currentProfile = profile;
      message('회원가입이 완료됐어요. 친구 기능을 사용할 수 있습니다.', 'success');
    } catch (error) {
      console.error('[ASGARD social signup]', error);
      const detail = error.code === 'auth/email-already-in-use' ? '이미 사용 중인 이메일이에요.' : error.code === 'auth/weak-password' ? '비밀번호를 8자 이상으로 설정해 주세요.' : (error.message || '회원가입에 실패했어요.');
      message(detail, 'error');
    }
  });

  $('socialLogout').addEventListener('click', async () => {
    try {
      await leaveVoiceRoom(true);
      if (auth && api) await api.authApi.signOut(auth);
      message('로그아웃했어요.', 'info');
    } catch (error) {
      console.error('[ASGARD social logout]', error);
      message('로그아웃하지 못했어요.', 'error');
    }
  });

  if (!firebaseReady()) {
    message('친구와 음성채팅을 사용하려면 Firebase 연결이 필요해요. README의 커뮤니티 설정을 확인해 주세요.', 'error');
    voiceMessage('Firebase 연결 대기 중', 'error');
    makeEmpty(friendListEl, 'Firebase를 연결하면 친구 목록이 표시됩니다.');
    makeEmpty(incomingListEl, 'Firebase를 연결하면 받은 요청이 표시됩니다.');
    makeEmpty(outgoingListEl, 'Firebase를 연결하면 보낸 요청이 표시됩니다.');
    makeEmpty(voiceRoomList, 'Firebase를 연결하면 음성채팅 방이 표시됩니다.');
  } else {
    try {
      await connect();
      message('이메일과 비밀번호로 로그인하거나 새 계정을 만들어 주세요.', 'info');
    } catch (error) {
      console.error('[ASGARD social init]', error);
      message(error.message || '커뮤니티 기능을 초기화하지 못했어요.', 'error');
    }
  }
})();
