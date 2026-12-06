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
