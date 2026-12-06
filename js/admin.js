/* ASGARD CONTROL ROOM · Firebase Authentication + Realtime Database
 * 관리자 인증과 저장 권한은 반드시 Firebase Realtime Database 규칙에서 제한합니다.
 * GitHub Pages의 브라우저 코드에 비밀번호나 비밀 API 키를 저장하지 않습니다. */
(function () {
  'use strict';

  const cfg = window.ASGARD_CONFIG || {};
  const fb = cfg.firebase || {};
  const $ = (id) => document.getElementById(id);
  const modal = $('adminModal');
  const loginView = $('adminLoginView');
  const dashboard = $('adminDashboard');
  const feedback = $('adminFeedback');
  const countryEditor = $('countryEditor');
  const mapFrame = $('mapFrame');
  const countryGrid = $('countryGrid');
  const countEl = $('countryCount');
  const modpackLink = $('modpackDownload');
  const DEFAULT_MODPACK = cfg.modpackUrl || 'https://drive.google.com/drive/folders/1MqHJhi0W1pWsF3ScRxhEZcfSEPRC_nMD?usp=sharing';

  let backendPromise = null;
  let auth = null;
  let db = null;
  let currentUser = null;
  let remoteSettings = {};
  let countriesDirty = false;
  let settingsDirty = false;
  let authListenerAttached = false;
  let bugReportsUnsubscribe = null;
  let noticePostsUnsubscribe = null;

  function showMessage(message, kind) {
    feedback.textContent = message || '';
    feedback.dataset.kind = kind || 'info';
  }

  function firebaseConfigured() {
    return Boolean(fb.apiKey && fb.authDomain && fb.databaseURL && fb.appId) &&
      !/YOUR_/i.test([fb.apiKey, fb.authDomain, fb.databaseURL, fb.appId].join(' '));
  }

  async function connectFirebase() {
    if (!firebaseConfigured()) {
      throw new Error('Firebase 설정이 아직 비어 있어요. README의 Firebase 연결 순서를 먼저 완료해 주세요.');
    }
    if (!backendPromise) {
      backendPromise = Promise.all([
        import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js'),
        import('https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js')
      ]).then(([appApi, authApi, dbApi]) => {
        const existing = appApi.getApps().find((app) => app.name === 'asgard-admin');
        const app = existing || appApi.initializeApp(fb, 'asgard-admin');
        auth = authApi.getAuth(app);
        db = dbApi.getDatabase(app);
        return { appApi, authApi, dbApi };
      });
    }
    return backendPromise;
  }

  function safeHttpsUrl(value, allowBlank) {
    const text = String(value || '').trim();
    if (!text && allowBlank) return '';
    if (!text) throw new Error('주소를 입력해 주세요.');
    let url;
    try { url = new URL(text); } catch (_) { throw new Error('올바른 주소 형식이 아니에요.'); }
    if (url.protocol !== 'https:') throw new Error('보안을 위해 HTTPS 주소만 사용할 수 있어요.');
    return url.href;
  }

  function renderMap(url) {
    const cleanUrl = String(url || '').trim();
    mapFrame.replaceChildren();
    if (/^https:\/\//i.test(cleanUrl)) {
      const iframe = document.createElement('iframe');
      iframe.src = cleanUrl;
      iframe.title = 'ASGARD 실시간 세계 지도';
      iframe.loading = 'lazy';
      iframe.referrerPolicy = 'no-referrer';
      iframe.allow = 'fullscreen';
      mapFrame.classList.add('has-map');
      mapFrame.appendChild(iframe);
    } else {
      mapFrame.classList.remove('has-map');
      const empty = document.createElement('div');
      empty.className = 'map-empty';
      const title = document.createElement('strong');
      title.textContent = '지도를 준비하고 있어요';
      const desc = document.createElement('p');
      desc.textContent = '서버 지도가 열리면 이곳에서 바로 볼 수 있어요. 지도 주소는 관리자 메뉴에서 설정할 수 있습니다.';
      empty.append(title, desc);
      mapFrame.appendChild(empty);
    }
  }

  function normalizeTrailerUrl(value, allowBlank) {
    const text = String(value || '').trim();
    if (!text && allowBlank) return '';
    if (!text) return '';
    let url;
    try { url = new URL(text); } catch (_) { throw new Error('트레일러 주소 형식을 확인해 주세요.'); }
    if (url.protocol !== 'https:') throw new Error('트레일러는 HTTPS YouTube 주소만 사용할 수 있어요.');
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    let videoId = '';
    if (host === 'youtu.be') videoId = url.pathname.split('/').filter(Boolean)[0] || '';
    else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (url.pathname === '/watch') videoId = url.searchParams.get('v') || '';
      else if (url.pathname.startsWith('/embed/')) videoId = url.pathname.split('/')[2] || '';
      else if (url.pathname.startsWith('/shorts/')) videoId = url.pathname.split('/')[2] || '';
    }
    if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) {
      throw new Error('유효한 YouTube 영상 주소를 입력해 주세요. (youtu.be 또는 youtube.com/watch?v=...)');
    }
    return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`;
  }

  function renderTrailer(value) {
    const frame = $('trailerFrame');
    if (!frame) return;
    const url = String(value || '').trim();
    frame.replaceChildren();
    let embedUrl = '';
    if (url) {
      try { embedUrl = normalizeTrailerUrl(url, true); } catch (error) { console.warn('[ASGARD trailer URL]', error); }
    }
    if (embedUrl) {
      const iframe = document.createElement('iframe');
      iframe.src = embedUrl;
      iframe.title = 'ASGARD 공식 트레일러';
      iframe.loading = 'lazy';
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      iframe.allowFullscreen = true;
      frame.appendChild(iframe);
      frame.classList.add('has-trailer');
      return;
    }
    frame.classList.remove('has-trailer');
    const empty = document.createElement('div');
    empty.className = 'trailer-empty';
    const kicker = document.createElement('span');
    kicker.className = 'trailer-kicker';
    kicker.textContent = 'ASGARD ORIGINAL TRAILER';
    const title = document.createElement('strong');
    title.textContent = 'COMING SOON';
    const desc = document.createElement('p');
    desc.textContent = '공식 트레일러가 공개되면 이 공간에서 바로 재생됩니다.';
    empty.append(kicker, title, desc);
    frame.appendChild(empty);
  }

  function splitKeywords(value) {
    return String(value || '').split(/[,，|\n]/).map((item) => item.trim()).filter(Boolean).slice(0, 12);
  }

  function renderCountries(items) {
    const list = Array.isArray(items) ? items : [];
    countEl.textContent = `${list.length}개 국가`;
    countryGrid.replaceChildren();
    if (!list.length) {
      const empty = document.createElement('p');
      empty.className = 'country-empty';
      empty.textContent = '아직 등록된 국가가 없어요. 세계관 속 국가들이 등록되면 이곳에 표시됩니다.';
      countryGrid.appendChild(empty);
      return;
    }

    list.forEach((country, index) => {
      if (!country || !String(country.name || '').trim()) return;
      const card = document.createElement('article');
      card.className = 'country-card';
      const number = document.createElement('span');
      number.className = 'country-index';
      number.textContent = `NATION / ${String(index + 1).padStart(2, '0')}`;
      const title = document.createElement('h4');
      title.textContent = country.name;
      card.append(number, title);
      const detail = document.createElement('p');
      detail.className = 'country-detail';
      detail.textContent = country.detail || '등록된 국가 정보';
      card.appendChild(detail);
      const tags = document.createElement('div');
      tags.className = 'country-tags';
      splitKeywords(country.keywords).forEach((word) => {
        const tag = document.createElement('span');
        tag.className = 'country-tag';
        tag.textContent = word.replace(/^#/, '');
        tags.appendChild(tag);
      });
      if (tags.childElementCount) card.appendChild(tags);
      countryGrid.appendChild(card);
    });
  }

  function applyPublicSettings(data) {
    remoteSettings = data && typeof data === 'object' ? data : {};
    const mapUrl = Object.prototype.hasOwnProperty.call(remoteSettings, 'mapUrl') ? remoteSettings.mapUrl : cfg.mapUrl;
    const modpackUrl = Object.prototype.hasOwnProperty.call(remoteSettings, 'modpackUrl') ? remoteSettings.modpackUrl : DEFAULT_MODPACK;
    const trailerUrl = Object.prototype.hasOwnProperty.call(remoteSettings, 'trailerUrl') ? remoteSettings.trailerUrl : (cfg.trailerUrl || '');
    renderMap(mapUrl);
    renderTrailer(trailerUrl);
    renderCountries(remoteSettings.countries || []);
    if (modpackLink && /^https:\/\//i.test(String(modpackUrl || ''))) {
      modpackLink.href = modpackUrl;
    }
    if (currentUser && !settingsDirty) {
      $('settingMapUrl').value = mapUrl || '';
      $('settingModpackUrl').value = modpackUrl || DEFAULT_MODPACK;
      $('settingTrailerUrl').value = trailerUrl || '';
    }
  }

  async function loadPublicSettings() {
    if (!firebaseConfigured()) {
      applyPublicSettings({ mapUrl: cfg.mapUrl || '', modpackUrl: DEFAULT_MODPACK, trailerUrl: cfg.trailerUrl || '', countries: [] });
      return;
    }
    try {
      const api = await connectFirebase();
      api.dbApi.onValue(api.dbApi.ref(db, 'publicSite'), (snapshot) => {
        applyPublicSettings(snapshot.val() || {});
        if (currentUser && !countriesDirty) buildCountryEditor(remoteSettings.countries || []);
      }, (error) => console.warn('[ASGARD settings read]', error));
    } catch (error) {
      console.warn('[ASGARD settings]', error);
      applyPublicSettings({ mapUrl: cfg.mapUrl || '', modpackUrl: DEFAULT_MODPACK, trailerUrl: cfg.trailerUrl || '', countries: [] });
    }
  }

  function makeField(labelText, value, className, placeholder, multiline) {
    const label = document.createElement('label');
    label.className = 'country-field ' + (className || '');
    label.appendChild(document.createTextNode(labelText));
    const field = document.createElement(multiline ? 'textarea' : 'input');
    if (!multiline) field.type = 'text';
    field.value = value || '';
    field.placeholder = placeholder || '';
    field.maxLength = multiline ? 240 : 120;
    field.addEventListener('input', () => { countriesDirty = true; });
    label.appendChild(field);
    return label;
  }

  function buildCountryEditor(items) {
    countryEditor.replaceChildren();
    const list = Array.isArray(items) ? items : [];
    if (!list.length) {
      const empty = document.createElement('p');
      empty.className = 'admin-empty';
      empty.textContent = '아직 등록된 국가가 없습니다. 아래 버튼으로 첫 국가를 추가하세요.';
      countryEditor.appendChild(empty);
    }
    list.forEach((country) => addCountryRow(country));
    countriesDirty = false;
  }

  function addCountryRow(country) {
    const row = document.createElement('div');
    row.className = 'country-admin-row';
    row.appendChild(makeField('국가명', country && country.name, 'country-name-field', '예: 청호 연방', false));
    row.appendChild(makeField('성향 키워드 (쉼표로 구분)', country && country.keywords, 'country-keywords-field', '예: 산업주의, 중립 외교, 해양국가', false));
    row.appendChild(makeField('국가 소개 / 특징', country && country.detail, 'country-detail-field', '국가의 특징이나 운영 방향을 짧게 적어 주세요.', true));
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'country-remove';
    remove.textContent = '국가 삭제';
    remove.addEventListener('click', () => { row.remove(); countriesDirty = true; });
    row.appendChild(remove);
    const empty = countryEditor.querySelector('.admin-empty');
    if (empty) empty.remove();
    countryEditor.appendChild(row);
    countriesDirty = true;
  }

  function collectCountries() {
    return Array.from(countryEditor.querySelectorAll('.country-admin-row')).map((row) => ({
      name: row.querySelector('.country-name-field input').value.trim().slice(0, 40),
      keywords: row.querySelector('.country-keywords-field input').value.trim().slice(0, 180),
      detail: row.querySelector('.country-detail-field textarea').value.trim().slice(0, 240)
    })).filter((item) => item.name);
  }

  function normalizedNickname(value) {
    return String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 16).toLocaleLowerCase('ko-KR');
  }

  function buildTitleUserRow(uid, profile) {
    const row = document.createElement('div');
    row.className = 'admin-user-row';
    const info = document.createElement('div');
    info.className = 'admin-user-info';
    const name = document.createElement('strong');
    name.textContent = profile.displayName || '이름 없는 사용자';
    const details = document.createElement('small');
    details.textContent = `UID 끝자리: ${String(uid).slice(-7)} · 현재 칭호: ${profile.title || '없음'}`;
    info.append(name, details);

    const controls = document.createElement('div');
    controls.className = 'admin-user-controls';
    const select = document.createElement('select');
    select.setAttribute('aria-label', `${profile.displayName || '사용자'} 칭호 선택`);
    [
      { value: '', label: '칭호 없음' },
      { value: 'Level1', label: 'Level1' },
      { value: 'Level2', label: 'Level2' },
      { value: 'Level3', label: 'Level3' }
    ].forEach((optionData) => {
      const option = document.createElement('option');
      option.value = optionData.value;
      option.textContent = optionData.label;
      select.appendChild(option);
    });
    select.value = ['Level1', 'Level2', 'Level3'].includes(profile.title) ? profile.title : '';
    const save = document.createElement('button');
    save.type = 'button';
    save.className = 'btn btn-sm btn-primary';
    save.textContent = '칭호 저장';
    save.addEventListener('click', async () => {
      if (!currentUser) return showMessage('먼저 관리자 로그인을 해 주세요.', 'error');
      save.disabled = true;
      try {
        const api = await connectFirebase();
        const titleRef = api.dbApi.ref(db, `userProfiles/${uid}/title`);
        if (select.value) await api.dbApi.set(titleRef, select.value);
        else await api.dbApi.remove(titleRef);
        showMessage(`${profile.displayName || '사용자'}님의 칭호를 ${select.value || '없음'}으로 변경했습니다.`, 'success');
        details.textContent = `UID 끝자리: ${String(uid).slice(-7)} · 현재 칭호: ${select.value || '없음'}`;
      } catch (error) {
        console.error('[ASGARD title update]', error);
        showMessage('칭호를 저장하지 못했어요. 서버장 UID가 데이터베이스 규칙에 정확히 등록됐는지 확인해 주세요.', 'error');
      } finally {
        save.disabled = false;
      }
    });
    controls.append(select, save);
    row.append(info, controls);
    return row;
  }

  $('titleSearchForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!currentUser) return showMessage('먼저 관리자 로그인을 해 주세요.', 'error');
    const search = normalizedNickname($('titleSearchInput').value);
    if (search.length < 2) return showMessage('닉네임을 2글자 이상 입력해 주세요.', 'error');
    const results = $('titleSearchResults');
    results.replaceChildren();
    const loading = document.createElement('p');
    loading.className = 'admin-empty';
    loading.textContent = '사용자를 검색하고 있어요…';
    results.appendChild(loading);
    try {
      const api = await connectFirebase();
      const query = api.dbApi.query(api.dbApi.ref(db, 'userProfiles'), api.dbApi.orderByChild('normalizedName'), api.dbApi.equalTo(search));
      const snapshot = await api.dbApi.get(query);
      const entries = Object.entries(snapshot.val() || {});
      results.replaceChildren();
      if (!entries.length) {
        const empty = document.createElement('p');
        empty.className = 'admin-empty';
        empty.textContent = '일치하는 사용자가 없습니다. 닉네임을 다시 확인해 주세요.';
        results.appendChild(empty);
        return;
      }
      entries.forEach(([uid, profile]) => results.appendChild(buildTitleUserRow(uid, profile || {})));
      showMessage(`${entries.length}명의 사용자를 찾았습니다.`, 'success');
    } catch (error) {
      console.error('[ASGARD title search]', error);
      results.replaceChildren();
      const empty = document.createElement('p');
      empty.className = 'admin-empty';
      empty.textContent = '사용자 검색 권한이 없어요. 관리자 UID와 Firebase 보안 규칙을 확인해 주세요.';
      results.appendChild(empty);
      showMessage('사용자를 검색하지 못했습니다.', 'error');
    }
  });

  function renderAdminBugReports(data) {
    const container = $('adminBugReports');
    const entries = Object.entries(data || {}).filter(([, report]) => report && typeof report === 'object');
    entries.sort((a, b) => Number(b[1].createdAt || 0) - Number(a[1].createdAt || 0));
    container.replaceChildren();
    if (!entries.length) {
      const empty = document.createElement('p');
      empty.className = 'admin-empty';
      empty.textContent = '아직 접수된 버그 제보가 없습니다.';
      container.appendChild(empty);
      return;
    }
    entries.slice(0, 50).forEach(([reportId, report]) => {
      const row = document.createElement('article');
      row.className = 'admin-report-row';
      const copy = document.createElement('div');
      copy.className = 'admin-report-copy';
      const title = document.createElement('strong');
      title.textContent = `${report.category || '기타'} · ${report.nickname || 'ASGARD 사용자'}`;
      const state = document.createElement('span');
      const resolved = report.status === 'resolved';
      state.className = 'admin-report-state' + (resolved ? '' : ' is-open');
      state.textContent = resolved ? '처리 완료' : '미처리';
      const date = document.createElement('small');
      date.textContent = Number(report.createdAt) ? new Date(Number(report.createdAt)).toLocaleString('ko-KR') : '접수 시간 확인 불가';
      const description = document.createElement('p');
      description.textContent = report.description || '';
      copy.append(title, state, date, description);
      const controls = document.createElement('div');
      controls.className = 'admin-user-controls';
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'btn btn-sm';
      toggle.textContent = resolved ? '미처리로 변경' : '처리 완료';
      toggle.addEventListener('click', async () => {
        try {
          const api = await connectFirebase();
          await api.dbApi.update(api.dbApi.ref(db, `bugReports/${reportId}`), { status: resolved ? 'open' : 'resolved' });
          showMessage('버그 제보 상태를 변경했습니다.', 'success');
        } catch (error) {
          console.error('[ASGARD bug status]', error);
          showMessage('제보 상태를 변경하지 못했습니다. 관리자 권한을 확인해 주세요.', 'error');
        }
      });
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'btn btn-sm social-danger';
      remove.textContent = '삭제';
      remove.addEventListener('click', async () => {
        if (!window.confirm('이 버그 제보를 삭제할까요?')) return;
        try {
          const api = await connectFirebase();
          await api.dbApi.remove(api.dbApi.ref(db, `bugReports/${reportId}`));
          showMessage('버그 제보를 삭제했습니다.', 'success');
        } catch (error) {
          console.error('[ASGARD bug delete]', error);
          showMessage('제보를 삭제하지 못했습니다. 관리자 권한을 확인해 주세요.', 'error');
        }
      });
      controls.append(toggle, remove);
      row.append(copy, controls);
      container.appendChild(row);
    });
  }

  async function watchAdminBugReports(user) {
    if (bugReportsUnsubscribe) {
      bugReportsUnsubscribe();
      bugReportsUnsubscribe = null;
    }
    const container = $('adminBugReports');
    if (!user) return;
    try {
      const api = await connectFirebase();
      bugReportsUnsubscribe = api.dbApi.onValue(api.dbApi.ref(db, 'bugReports'), (snapshot) => {
        renderAdminBugReports(snapshot.val() || {});
      }, (error) => {
        console.warn('[ASGARD bug report inbox]', error);
        container.replaceChildren();
        const note = document.createElement('p');
        note.className = 'admin-empty';
        note.textContent = '제보함 조회 권한이 없습니다. Firebase 규칙에 서버장 UID를 설정했는지 확인해 주세요.';
        container.appendChild(note);
      });
    } catch (error) {
      console.warn('[ASGARD bug report inbox]', error);
    }
  }

  function renderAdminNotices(data) {
    const container = $('adminNoticeList');
    const entries = Object.entries(data || {}).filter(([, notice]) => notice && typeof notice === 'object');
    entries.sort((a, b) => Number(b[1].createdAt || 0) - Number(a[1].createdAt || 0));
    container.replaceChildren();
    if (!entries.length) {
      const empty = document.createElement('p');
      empty.className = 'admin-empty';
      empty.textContent = '아직 게시된 공지가 없습니다.';
      container.appendChild(empty);
      return;
    }
    entries.slice(0, 40).forEach(([noticeId, notice]) => {
      const row = document.createElement('article');
      row.className = 'admin-notice-row';
      const copy = document.createElement('div');
      copy.className = 'admin-notice-copy';
      const title = document.createElement('strong');
      title.textContent = String(notice.title || 'ASGARD 공지');
      const date = document.createElement('small');
      date.textContent = Number(notice.createdAt) ? new Date(Number(notice.createdAt)).toLocaleString('ko-KR') : '게시 시간 정보 없음';
      const body = document.createElement('p');
      body.textContent = String(notice.content || '');
      copy.append(title, date, body);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'btn btn-sm social-danger';
      remove.textContent = '공지 삭제';
      remove.addEventListener('click', async () => {
        if (!window.confirm('이 공지를 삭제할까요?')) return;
        try {
          const api = await connectFirebase();
          await api.dbApi.remove(api.dbApi.ref(db, `notices/${noticeId}`));
          showMessage('공지를 삭제했습니다.', 'success');
        } catch (error) {
          console.error('[ASGARD notice delete]', error);
          showMessage('공지를 삭제하지 못했습니다. 서버장 UID와 Firebase 규칙을 확인해 주세요.', 'error');
        }
      });
      row.append(copy, remove);
      container.appendChild(row);
    });
  }

  async function watchAdminNotices(user) {
    if (noticePostsUnsubscribe) {
      noticePostsUnsubscribe();
      noticePostsUnsubscribe = null;
    }
    const container = $('adminNoticeList');
    if (!user) return;
    try {
      const api = await connectFirebase();
      noticePostsUnsubscribe = api.dbApi.onValue(api.dbApi.ref(db, 'notices'), (snapshot) => {
        renderAdminNotices(snapshot.val() || {});
      }, (error) => {
        console.warn('[ASGARD notices admin]', error);
        container.replaceChildren();
        const note = document.createElement('p');
        note.className = 'admin-empty';
        note.textContent = '공지 관리 권한이 없습니다. Firebase 규칙의 서버장 UID를 확인해 주세요.';
        container.appendChild(note);
      });
    } catch (error) {
      console.warn('[ASGARD notices admin init]', error);
    }
  }

  function showDashboard(user) {
    currentUser = user || null;
    loginView.hidden = Boolean(user);
    dashboard.hidden = !user;
    if (user) {
      $('adminSessionName').textContent = `${user.email || '관리자'} 인증됨`;
      settingsDirty = false;
      $('settingMapUrl').value = Object.prototype.hasOwnProperty.call(remoteSettings, 'mapUrl') ? remoteSettings.mapUrl : (cfg.mapUrl || '');
      $('settingModpackUrl').value = Object.prototype.hasOwnProperty.call(remoteSettings, 'modpackUrl') ? remoteSettings.modpackUrl : DEFAULT_MODPACK;
      $('settingTrailerUrl').value = Object.prototype.hasOwnProperty.call(remoteSettings, 'trailerUrl') ? remoteSettings.trailerUrl : (cfg.trailerUrl || '');
      buildCountryEditor(remoteSettings.countries || []);
      watchAdminBugReports(user);
      watchAdminNotices(user);
    } else {
      if (bugReportsUnsubscribe) {
        bugReportsUnsubscribe();
        bugReportsUnsubscribe = null;
      }
      if (noticePostsUnsubscribe) {
        noticePostsUnsubscribe();
        noticePostsUnsubscribe = null;
      }
    }
  }

  async function openModal() {
    modal.hidden = false;
    document.body.classList.add('admin-opened');
    showMessage(firebaseConfigured() ? 'Firebase 관리자 계정으로 로그인하세요.' : '관리자 기능을 사용하려면 README의 Firebase 설정이 필요합니다.', firebaseConfigured() ? 'info' : 'error');
    $('adminEmail').focus();
    if (firebaseConfigured()) {
      try {
        const api = await connectFirebase();
        if (!authListenerAttached) {
          authListenerAttached = true;
          api.authApi.onAuthStateChanged(auth, (user) => showDashboard(user));
        }
      } catch (error) {
        showMessage(error.message || 'Firebase 연결에 실패했어요.', 'error');
      }
    }
  }

  function closeModal() {
    modal.hidden = true;
    document.body.classList.remove('admin-opened');
  }

  $('adminOpen').addEventListener('click', openModal);
  modal.querySelectorAll('[data-admin-close]').forEach((el) => el.addEventListener('click', closeModal));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !modal.hidden) closeModal();
  });

  $('adminLoginForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      const api = await connectFirebase();
      await api.authApi.signInWithEmailAndPassword(auth, $('adminEmail').value.trim(), $('adminPassword').value);
      $('adminPassword').value = '';
      showMessage('관리자 인증이 완료되었습니다.', 'success');
    } catch (error) {
      console.error('[ASGARD admin login]', error);
      showMessage(error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password' ? '이메일 또는 비밀번호를 확인해 주세요.' : (error.message || '로그인에 실패했어요.'), 'error');
    }
  });

  $('adminLogout').addEventListener('click', async () => {
    try {
      const api = await connectFirebase();
      await api.authApi.signOut(auth);
      showMessage('로그아웃했습니다.', 'success');
    } catch (error) { showMessage(error.message || '로그아웃에 실패했어요.', 'error'); }
  });

  ['settingMapUrl', 'settingModpackUrl', 'settingTrailerUrl'].forEach((id) => {
    $(id).addEventListener('input', () => { settingsDirty = true; });
  });

  $('siteSettingsForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!currentUser) return showMessage('먼저 관리자 로그인을 해 주세요.', 'error');
    try {
      const api = await connectFirebase();
      const mapUrl = safeHttpsUrl($('settingMapUrl').value, true);
      const modpackUrl = safeHttpsUrl($('settingModpackUrl').value, false);
      const trailerUrl = normalizeTrailerUrl($('settingTrailerUrl').value, true);
      await api.dbApi.update(api.dbApi.ref(db, 'publicSite'), { mapUrl, modpackUrl, trailerUrl });
      settingsDirty = false;
      showMessage('지도, 모드팩, 트레일러 설정을 저장했습니다. 방문자 화면에도 반영됩니다.', 'success');
    } catch (error) {
      console.error('[ASGARD settings save]', error);
      showMessage(error.message || '저장하지 못했어요. Firebase 데이터베이스 규칙을 확인해 주세요.', 'error');
    }
  });

  $('adminNoticeForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!currentUser) return showMessage('먼저 관리자 로그인을 해 주세요.', 'error');
    const title = String($('adminNoticeTitle').value || '').trim().slice(0, 80);
    const content = String($('adminNoticeContent').value || '').trim().slice(0, 1500);
    if (!title || content.length < 2) return showMessage('공지 제목과 내용을 입력해 주세요.', 'error');
    const submit = $('adminNoticeForm').querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      const api = await connectFirebase();
      const noticeRef = api.dbApi.push(api.dbApi.ref(db, 'notices'));
      await api.dbApi.set(noticeRef, {
        title,
        content,
        author: 'ASGARD 운영진',
        createdAt: Date.now()
      });
      $('adminNoticeForm').reset();
      showMessage('공지를 게시했습니다. 모든 방문자에게 실시간으로 표시됩니다.', 'success');
    } catch (error) {
      console.error('[ASGARD notice publish]', error);
      showMessage('공지를 게시하지 못했습니다. 서버장 UID와 Firebase notices 규칙을 확인해 주세요.', 'error');
    } finally {
      submit.disabled = false;
    }
  });

  $('addCountry').addEventListener('click', () => addCountryRow({ name: '', keywords: '', detail: '' }));
  $('saveCountries').addEventListener('click', async () => {
    if (!currentUser) return showMessage('먼저 관리자 로그인을 해 주세요.', 'error');
    try {
      const api = await connectFirebase();
      const countries = collectCountries();
      await api.dbApi.set(api.dbApi.ref(db, 'publicSite/countries'), countries);
      countriesDirty = false;
      showMessage(`국가 ${countries.length}개를 저장했습니다.`, 'success');
    } catch (error) {
      console.error('[ASGARD countries save]', error);
      showMessage(error.message || '국가 목록을 저장하지 못했어요. 데이터베이스 규칙을 확인해 주세요.', 'error');
    }
  });

  $('passwordForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!currentUser || !currentUser.email) return showMessage('관리자 계정으로 다시 로그인해 주세요.', 'error');
    const current = $('currentAdminPassword').value;
    const next = $('newAdminPassword').value;
    const confirm = $('confirmAdminPassword').value;
    if (next.length < 8) return showMessage('새 비밀번호는 8자 이상으로 설정해 주세요.', 'error');
    if (next !== confirm) return showMessage('새 비밀번호가 서로 일치하지 않습니다.', 'error');
    try {
      const api = await connectFirebase();
      const credential = api.authApi.EmailAuthProvider.credential(currentUser.email, current);
      await api.authApi.reauthenticateWithCredential(currentUser, credential);
      await api.authApi.updatePassword(currentUser, next);
      $('passwordForm').reset();
      showMessage('관리자 비밀번호를 변경했습니다. 다음 로그인부터 새 비밀번호를 사용하세요.', 'success');
    } catch (error) {
      console.error('[ASGARD password change]', error);
      const message = error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential'
        ? '현재 비밀번호가 올바르지 않습니다.'
        : error.code === 'auth/requires-recent-login'
          ? '보안을 위해 로그아웃 후 다시 로그인한 다음 변경해 주세요.'
          : (error.message || '비밀번호를 변경하지 못했어요.');
      showMessage(message, 'error');
    }
  });

  loadPublicSettings();
})();
