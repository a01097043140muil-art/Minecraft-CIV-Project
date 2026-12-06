/* ASGARD · 인트로 시퀀스, 내비게이션, 주소 복사, 지도, 채팅 로더 */
(function () {
  'use strict';

  var root = document.documentElement;
  var cfg = window.ASGARD_CONFIG || {};
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 1) 인트로: 빠른 고주파 진동과 광원 후, 왼쪽으로 여유 있게 퇴장 */
  var INTRO_HOLD = 2650;
  var INTRO_EXIT_DURATION = 1800;
  if (reduceMotion) {
    root.classList.add('is-ready', 'is-revealed', 'is-panels-in');
  } else {
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { root.classList.add('is-ready'); });
    });
    /* ASGARD 타이틀이 왼쪽으로 퇴장한 다음 네 방향에서 메인 UI가 모입니다. */
    var panelsShown = false;
    function showPanels() {
      if (panelsShown) return;
      panelsShown = true;
      root.classList.add('is-panels-in');
    }
    var introTitle = document.querySelector('.intro');
    if (introTitle) {
      introTitle.addEventListener('animationend', function (event) {
        if (event.animationName === 'intro-depart') showPanels();
      });
    }
    setTimeout(function () {
      root.classList.add('is-revealed');
      /* animationend가 지원되지 않거나 탭이 비활성화된 경우에도 UI 전환을 보장 */
      setTimeout(showPanels, INTRO_EXIT_DURATION + 180);
    }, INTRO_HOLD);
  }

  /* 2) 스크롤: 배경 농도, 상단 내비게이션, 진행 바, 맨 위 버튼 */
  var nav = document.getElementById('nav');
  var progressBar = document.getElementById('scrollProgress');
  var backToTop = document.getElementById('backToTop');
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      var vh = window.innerHeight || 1;
      var y = window.scrollY || window.pageYOffset || 0;
      var p = Math.min(Math.max(y / vh, 0), 1);
      var scrollable = Math.max(1, document.documentElement.scrollHeight - vh);
      var progress = Math.min(100, Math.max(0, (y / scrollable) * 100));
      root.style.setProperty('--dim', (p * 0.6).toFixed(3));
      root.style.setProperty('--scroll-progress', (progress / 100).toFixed(4));
      if (nav) nav.classList.toggle('is-on', y > vh * 0.55);
      if (progressBar) progressBar.setAttribute('aria-valuenow', String(Math.round(progress)));
      if (backToTop) backToTop.classList.toggle('is-visible', y > vh * 0.6);
      ticking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  if (backToTop) backToTop.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  });
  onScroll();

  /* 3) 서버 주소 복사 */
  var copyBtn = document.getElementById('copyAddr');
  var copyMsg = document.getElementById('copyMsg');
  var copyTimer;
  function showCopied(ok) {
    copyMsg.textContent = ok ? '복사했어요!' : '복사하지 못했어요. 주소를 직접 선택해 주세요.';
    clearTimeout(copyTimer);
    copyTimer = setTimeout(function () { copyMsg.textContent = ''; }, 2200);
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:-100px;opacity:0';
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      var text = copyBtn.getAttribute('data-copy');
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () { showCopied(true); },
          function () { showCopied(fallbackCopy(text)); });
      } else {
        showCopied(fallbackCopy(text));
      }
    });
  }

  /* 3-1) JVM 프리셋 복사 */
  document.querySelectorAll('[data-copy-target]').forEach(function (button) {
    button.addEventListener('click', function () {
      var source = document.getElementById(button.getAttribute('data-copy-target'));
      if (!source) return;
      var text = source.textContent.trim();
      var original = button.textContent;
      function finish(ok) {
        button.textContent = ok ? '복사 완료' : '복사 실패';
        window.setTimeout(function () { button.textContent = original; }, 1800);
      }
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () { finish(true); }, function () { finish(fallbackCopy(text)); });
      } else {
        finish(fallbackCopy(text));
      }
    });
  });

  /* 4) 실시간 지도 (config.js 의 mapUrl 이 있을 때만 표시) */
  var mapFrame = document.getElementById('mapFrame');
  if (mapFrame && /^https:\/\//i.test(cfg.mapUrl || '')) {
    var iframe = document.createElement('iframe');
    iframe.src = cfg.mapUrl;
    iframe.title = 'ASGARD 실시간 세계 지도';
    iframe.loading = 'lazy';
    iframe.referrerPolicy = 'no-referrer';
    mapFrame.textContent = '';
    mapFrame.classList.add('has-map');
    mapFrame.appendChild(iframe);
  }

  /* 5) 스크롤 진입: 섹션 콘텐츠가 부드럽게 올라오며 등장 */
  var revealTargets = document.querySelectorAll(
    '.section .sec-head, .discord .wrap > h2, .discord .wrap > .lead, .discord .wrap > .btn, .trailer-frame, .addr-block, .shot, .step, .note, .restart-notice, .map-frame, .country-section, .chat, .team, .footer-inner, .social-auth-card, .social-card, .bug-report-card, .feedback-card, .notice-wall-card, .jvm-card, .jarfix-card, .setup-check-card, .faq-item, .server-status-card, .manifesto-wrap, .formal-steve'
  );
  revealTargets.forEach(function (el, index) {
    el.classList.add('reveal');
    el.style.setProperty('--reveal-delay', (index % 4 * 28) + 'ms');
  });
  if (!reduceMotion && 'IntersectionObserver' in window) {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        /* 화면에 들어올 때 재생하고, 벗어나면 초기화해 다음 스크롤에서 다시 재생 */
        entry.target.classList.toggle('is-visible', entry.isIntersecting);
      });
    }, { threshold: 0.04, rootMargin: '0px 0px -12px 0px' });
    revealTargets.forEach(function (el) { revealObserver.observe(el); });
  } else {
    revealTargets.forEach(function (el) { el.classList.add('is-visible'); });
  }

  /* 6) 최적화된 푸른 입자: 사전 렌더링 스프라이트 + FPS 제한 + 자동 절전 */
  var canvas = document.getElementById('emberCanvas');
  if (canvas && !reduceMotion) {
    var ctx = canvas.getContext('2d', { alpha: true, desynchronized: true });
    var particles = [];
    var width = 0, height = 0, dpr = 1, emberRAF = 0;
    var lastFrameAt = 0, resizeTimer = 0;
    var frameInterval = 1000 / 24;
    var normalSprite = null, flareSprite = null;

    /* 매 프레임 블러 필터를 계산하지 않도록 광원 이미지를 단 한 번 생성 */
    function createGlowSprite(isFlare) {
      var sprite = document.createElement('canvas');
      sprite.width = sprite.height = 64;
      var spriteCtx = sprite.getContext('2d');
      var gradient = spriteCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
      if (isFlare) {
        gradient.addColorStop(0, 'rgba(245,252,255,.98)');
        gradient.addColorStop(.13, 'rgba(190,229,255,.88)');
        gradient.addColorStop(.35, 'rgba(91,165,255,.42)');
        gradient.addColorStop(1, 'rgba(35,104,255,0)');
      } else {
        gradient.addColorStop(0, 'rgba(225,244,255,.9)');
        gradient.addColorStop(.16, 'rgba(134,197,255,.7)');
        gradient.addColorStop(.43, 'rgba(63,139,255,.28)');
        gradient.addColorStop(1, 'rgba(35,104,255,0)');
      }
      spriteCtx.fillStyle = gradient;
      spriteCtx.fillRect(0, 0, 64, 64);
      return sprite;
    }
    normalSprite = createGlowSprite(false);
    flareSprite = createGlowSprite(true);

    function resizeCanvas() {
      var lite = root.classList.contains('effects-lite');
      dpr = Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.12);
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      /* 이전 48~96개에서 12~40개로 제한. 배경의 깊이감은 광원 스프라이트로 유지 */
      var area = width * height;
      var amount = lite
        ? Math.max(12, Math.min(22, Math.round(area / 105000)))
        : Math.max(22, Math.min(42, Math.round(area / 65000)));
      frameInterval = 1000 / (lite ? 24 : 30);
      particles = Array.from({ length: amount }, function () {
        var flare = Math.random() < .14;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - .5) * (lite ? .24 : .32),
          vy: -(lite ? .16 : .2) - Math.random() * (lite ? .42 : .56),
          size: flare ? 27 + Math.random() * 12 : 15 + Math.random() * 10,
          flare: flare,
          phase: Math.random() * Math.PI * 2,
          seed: Math.random()
        };
      });
      lastFrameAt = 0;
    }

    function drawEmbers(timestamp) {
      emberRAF = 0;
      if (document.hidden) return;
      var now = typeof timestamp === 'number' ? timestamp : performance.now();
      if (lastFrameAt && now - lastFrameAt < frameInterval) {
        emberRAF = requestAnimationFrame(drawEmbers);
        return;
      }
      var delta = lastFrameAt ? Math.min(2, (now - lastFrameAt) / 16.67) : 1;
      lastFrameAt = now;
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';

      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        p.phase += (p.flare ? .023 : .018) * delta;
        p.x += (p.vx + Math.sin(p.phase) * (p.flare ? .13 : .08)) * delta;
        p.y += p.vy * delta;
        if (p.y < -30 || p.x < -35 || p.x > width + 35) {
          p.x = Math.random() * width;
          p.y = height + 12 + Math.random() * 35;
          p.vy = -(root.classList.contains('effects-lite') ? .16 : .2) - Math.random() * .45;
        }
        var pulse = .72 + (Math.sin(p.phase * 1.4) + 1) * .14;
        var sprite = p.flare ? flareSprite : normalSprite;
        var drawSize = p.size * pulse;
        ctx.globalAlpha = p.flare ? .9 : .68;
        ctx.drawImage(sprite, p.x - drawSize / 2, p.y - drawSize / 2, drawSize, drawSize);

        /* 꼬리는 일부 큰 입자에만, 그림자 필터 없이 한 번의 선으로 */
        if (p.flare && p.seed > .45) {
          ctx.globalAlpha = .35;
          ctx.strokeStyle = 'rgba(115,190,255,.8)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y + 3);
          ctx.lineTo(p.x - p.vx * 13, p.y + 11);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      emberRAF = requestAnimationFrame(drawEmbers);
    }

    function startEmbers() {
      if (!document.hidden && !emberRAF) emberRAF = requestAnimationFrame(drawEmbers);
    }
    function stopEmbers() {
      if (emberRAF) cancelAnimationFrame(emberRAF);
      emberRAF = 0;
      lastFrameAt = 0;
    }
    function scheduleResize() {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(resizeCanvas, 140);
    }
    resizeCanvas();
    window.addEventListener('resize', scheduleResize, { passive: true });
    window.addEventListener('asgard-effects-change', resizeCanvas);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stopEmbers(); else startEmbers();
    });
    startEmbers();
  }

  /* 6-1) 한국 시간 기준 다음 정기 재시작 카운트다운 */
  var restartCountdown = document.getElementById('restartCountdown');
  function updateRestartCountdown() {
    if (!restartCountdown) return;
    /* UTC 시각에 9시간을 더하고 UTC getter를 사용해 접속자 시간대와 무관하게 KST 계산 */
    var kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
    var hour = kst.getUTCHours();
    var nextHour = hour < 5 ? 5 : (hour < 17 ? 17 : 5);
    var nextDay = new Date(Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate(), nextHour, 0, 0));
    if (hour >= 17) nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    var remaining = Math.max(0, nextDay.getTime() - kst.getTime());
    var totalSeconds = Math.floor(remaining / 1000);
    var hours = Math.floor(totalSeconds / 3600);
    var minutes = Math.floor((totalSeconds % 3600) / 60);
    var seconds = totalSeconds % 60;
    restartCountdown.textContent = String(hours).padStart(2, '0') + ':' + String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
  }
  updateRestartCountdown();
  window.setInterval(updateRestartCountdown, 1000);

  /* 6-2) 설치 체크리스트: 현재 브라우저에만 저장 */
  var setupChecks = Array.prototype.slice.call(document.querySelectorAll('[data-setup-check]'));
  var setupCheckProgress = document.getElementById('setupCheckProgress');
  var setupCheckMeter = document.getElementById('setupCheckMeter');
  var resetSetupChecks = document.getElementById('resetSetupChecks');
  var setupStorageKey = 'asgardSetupChecklistV1';
  function updateSetupChecklist(save) {
    var completed = setupChecks.filter(function (input) { return input.checked; }).length;
    if (setupCheckProgress) setupCheckProgress.textContent = completed + ' / ' + setupChecks.length + ' 완료';
    if (setupCheckMeter) setupCheckMeter.value = completed;
    if (save) {
      try {
        var values = {};
        setupChecks.forEach(function (input) { values[input.getAttribute('data-setup-check')] = input.checked; });
        localStorage.setItem(setupStorageKey, JSON.stringify(values));
      } catch (_) {}
    }
  }
  try {
    var savedSetup = JSON.parse(localStorage.getItem(setupStorageKey) || '{}');
    setupChecks.forEach(function (input) { input.checked = savedSetup[input.getAttribute('data-setup-check')] === true; });
  } catch (_) {}
  setupChecks.forEach(function (input) { input.addEventListener('change', function () { updateSetupChecklist(true); }); });
  if (resetSetupChecks) resetSetupChecks.addEventListener('click', function () {
    setupChecks.forEach(function (input) { input.checked = false; });
    updateSetupChecklist(true);
  });
  updateSetupChecklist(false);

  /* 7) 마인크래프트풍 UI 효과음: 짧은 합성 클릭음 */
  var audioContext = null;
  var soundEnabled = true;
  try { soundEnabled = localStorage.getItem('asgardSoundEnabled') !== 'false'; } catch (_) {}
  var soundToggle = document.getElementById('soundToggle');
  function updateSoundButton() {
    if (!soundToggle) return;
    soundToggle.textContent = soundEnabled ? '🔊 효과음 ON' : '🔇 효과음 OFF';
    soundToggle.setAttribute('aria-pressed', String(soundEnabled));
  }
  if (soundToggle) {
    updateSoundButton();
    soundToggle.addEventListener('click', function () {
      soundEnabled = !soundEnabled;
      try { localStorage.setItem('asgardSoundEnabled', String(soundEnabled)); } catch (_) {}
      updateSoundButton();
    });
  }

  /* 시각 효과 절전 토글: 입자 수와 광량을 낮춰 모바일·저사양 기기 부담 완화 */
  var effectsToggle = document.getElementById('effectsToggle');
  var deviceMemory = Number(navigator.deviceMemory || 0);
  var cpuCores = Number(navigator.hardwareConcurrency || 0);
  var saveData = Boolean(navigator.connection && navigator.connection.saveData);
  /* 기기 사양이 낮거나 정보가 없으면 우선 절전 모드로 시작 */
  var autoLite = saveData || (deviceMemory > 0 && deviceMemory <= 8) || (cpuCores > 0 && cpuCores <= 6) || (!deviceMemory && !cpuCores);
  var effectsLite = autoLite;
  try {
    var savedEffectsMode = localStorage.getItem('asgardEffectsLite');
    if (savedEffectsMode !== null) effectsLite = savedEffectsMode === 'true';
  } catch (_) {}
  function updateEffectsButton() {
    if (!effectsToggle) return;
    effectsToggle.textContent = effectsLite ? '✨ 절전 효과 ON' : '✨ 절전 효과 OFF';
    effectsToggle.setAttribute('aria-pressed', String(effectsLite));
  }
  function applyEffectsMode() {
    root.classList.toggle('effects-lite', effectsLite);
    updateEffectsButton();
    window.dispatchEvent(new Event('asgard-effects-change'));
  }
  if (effectsToggle) {
    applyEffectsMode();
    effectsToggle.addEventListener('click', function () {
      effectsLite = !effectsLite;
      try { localStorage.setItem('asgardEffectsLite', String(effectsLite)); } catch (_) {}
      applyEffectsMode();
    });
  } else if (effectsLite) {
    root.classList.add('effects-lite');
  }

  function playBlockClick() {
    if (!soundEnabled) return;
    try {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      audioContext = audioContext || new AudioCtx();
      if (audioContext.state === 'suspended') audioContext.resume();
      var now = audioContext.currentTime;
      /* 깊은 나무 블록 타격음 + 짧은 청량한 금속 공명 */
      var bodyOsc = audioContext.createOscillator();
      var bodyGain = audioContext.createGain();
      bodyOsc.type = 'sine';
      bodyOsc.frequency.setValueAtTime(118, now);
      bodyOsc.frequency.exponentialRampToValueAtTime(58, now + .14);
      bodyGain.gain.setValueAtTime(.0001, now);
      bodyGain.gain.exponentialRampToValueAtTime(.12, now + .012);
      bodyGain.gain.exponentialRampToValueAtTime(.0001, now + .19);
      bodyOsc.connect(bodyGain); bodyGain.connect(audioContext.destination);
      bodyOsc.start(now); bodyOsc.stop(now + .2);
      var chime = audioContext.createOscillator();
      var chimeGain = audioContext.createGain();
      chime.type = 'triangle';
      chime.frequency.setValueAtTime(430, now + .006);
      chime.frequency.exponentialRampToValueAtTime(285, now + .095);
      chimeGain.gain.setValueAtTime(.0001, now);
      chimeGain.gain.exponentialRampToValueAtTime(.026, now + .014);
      chimeGain.gain.exponentialRampToValueAtTime(.0001, now + .13);
      chime.connect(chimeGain); chimeGain.connect(audioContext.destination);
      chime.start(now); chime.stop(now + .14);
    } catch (_) { /* 오디오 미지원 시 무음 */ }
  }
  document.addEventListener('click', function (event) {
    var target = event.target.closest('button, .panel, .nav a, .scroll-hint, .admin-close, .country-remove');
    if (target && !target.disabled) playBlockClick();
  }, true);

  /* 8) 채팅: 화면 근처에 오면 모듈을 불러와 연결 */
  var plaza = document.getElementById('plaza');
  var chatLoaded = false;
  function loadChat() {
    if (chatLoaded) return;
    chatLoaded = true;
    var s = document.createElement('script');
    s.src = 'js/chat.js';
    document.body.appendChild(s);
  }
  if ('IntersectionObserver' in window && plaza) {
    var io = new IntersectionObserver(function (entries) {
      if (entries.some(function (e) { return e.isIntersecting; })) { loadChat(); io.disconnect(); }
    }, { rootMargin: '600px 0px' });
    io.observe(plaza);
  } else {
    loadChat();
  }

  /* 9) 공지방: 공지 섹션 근처에 도달하면 Firebase 구독 모듈 로드 */
  var noticeSection = document.getElementById('notices');
  var noticesLoaded = false;
  function loadNotices() {
    if (noticesLoaded) return;
    noticesLoaded = true;
    var script = document.createElement('script');
    script.src = 'js/notices.js';
    script.onerror = function () {
      var status = document.getElementById('noticeStatus');
      if (status) status.textContent = '공지 모듈을 불러오지 못했어요. 페이지를 새로고침해 주세요.';
    };
    document.body.appendChild(script);
  }
  if ('IntersectionObserver' in window && noticeSection) {
    var noticeObserver = new IntersectionObserver(function (entries) {
      if (entries.some(function (entry) { return entry.isIntersecting; })) {
        loadNotices(); noticeObserver.disconnect();
      }
    }, { rootMargin: '700px 0px' });
    noticeObserver.observe(noticeSection);
  } else if (noticeSection) {
    loadNotices();
  }

  /* 7) Crafty Controller 상태: 비밀 API 토큰이 없는 공개 중계 주소만 호출 */
  var statusUrl = String(cfg.craftyStatusUrl || '').trim();
  var statusPanel = document.getElementById('serverStatusPanel');
  var statusValue = document.getElementById('serverStatusValue');
  var statusPlayers = document.getElementById('serverPlayers');
  var statusUpdated = document.getElementById('serverStatusUpdated');
  var statusHint = document.getElementById('serverStatusHint');
  async function refreshPublicServerStatus() {
    if (!statusPanel || !statusUrl) {
      if (statusValue) statusValue.textContent = '상태 연동 준비 중';
      if (statusPlayers) statusPlayers.textContent = '운영진이 서버 관제 연결을 준비하고 있어요.';
      if (statusUpdated) statusUpdated.textContent = 'Crafty Controller 중계 주소 설정 후 표시됩니다.';
      return;
    }
    try {
      var response = await fetch(statusUrl, { cache: 'no-store' });
      if (!response.ok) throw new Error('status ' + response.status);
      var payload = await response.json();
      var server = payload.server || (Array.isArray(payload.servers) ? payload.servers[0] : payload);
      var running = Boolean(server.running);
      statusPanel.dataset.state = running ? 'online' : 'offline';
      statusValue.textContent = running ? '서버 실행 중' : '서버 오프라인';
      statusPlayers.textContent = '접속자 ' + (server.online_players ?? server.online ?? 0) + ' / ' + (server.max_players ?? server.max ?? '?');
      statusUpdated.textContent = '마지막 확인 ' + new Date().toLocaleTimeString('ko-KR');
      if (statusHint) statusHint.textContent = running ? '지금 아스가르드의 문이 열려 있어요. 어서 합류해 볼까요?' : '서버가 쉬어 가는 중이에요. 잠시 후 다시 확인해 주세요.';
    } catch (error) {
      statusPanel.dataset.state = 'error';
      statusValue.textContent = '상태 확인 지연';
      statusPlayers.textContent = '서버 관제 연결을 확인하고 있어요.';
      statusUpdated.textContent = '잠시 후 자동으로 다시 확인합니다.';
    }
  }
  refreshPublicServerStatus();
  if (statusUrl) window.setInterval(refreshPublicServerStatus, 15000);

  /* 8) 가끔 고개를 내밀고 인사하는 작은 스티브 */
  var stevePop = document.getElementById('stevePop');
  if (stevePop && !reduceMotion) {
    var steveTimer = 0;
    function showSteve() {
      if (document.hidden || window.matchMedia('(max-width: 640px)').matches && Math.random() < .45) { steveTimer = window.setTimeout(showSteve, 18000); return; }
      stevePop.classList.add('is-waving');
      window.setTimeout(function () { stevePop.classList.remove('is-waving'); }, 4300);
      steveTimer = window.setTimeout(showSteve, 26000 + Math.random() * 24000);
    }
    steveTimer = window.setTimeout(showSteve, 9000 + Math.random() * 8000);
    document.addEventListener('visibilitychange', function () { if (document.hidden) stevePop.classList.remove('is-waving'); });
  }

})();
