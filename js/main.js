/* ASGARD · 인트로 시퀀스, 내비게이션, 주소 복사, 지도, 채팅 로더 */
(function () {
  'use strict';

  var root = document.documentElement;
  var cfg = window.ASGARD_CONFIG || {};
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 1) 인트로: ASGARD가 떠오른 뒤 흐려지며 4분할 허브로 전환 */
  var INTRO_HOLD = 2200;
  if (reduceMotion) {
    root.classList.add('is-ready', 'is-revealed');
  } else {
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { root.classList.add('is-ready'); });
    });
    setTimeout(function () { root.classList.add('is-revealed'); }, INTRO_HOLD);
  }

  /* 2) 스크롤: 배경 어둡게 + 내비게이션 표시 */
  var nav = document.getElementById('nav');
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      var vh = window.innerHeight || 1;
      var p = Math.min(Math.max(window.scrollY / vh, 0), 1);
      root.style.setProperty('--dim', (p * 0.6).toFixed(3));
      nav.classList.toggle('is-on', window.scrollY > vh * 0.55);
      ticking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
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
    '.section .sec-head, .discord .wrap > h2, .discord .wrap > .lead, .discord .wrap > .btn, .trailer-frame, .addr-block, .shot, .step, .note, .restart-notice, .map-frame, .country-section, .chat, .team, .footer-inner'
  );
  revealTargets.forEach(function (el, index) {
    el.classList.add('reveal');
    el.style.setProperty('--reveal-delay', (index % 4 * 28) + 'ms');
  });
  if (!reduceMotion && 'IntersectionObserver' in window) {
    var revealObserver = new IntersectionObserver(function (entries, observer) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.04, rootMargin: '0px 0px -16px 0px' });
    revealTargets.forEach(function (el) { revealObserver.observe(el); });
  } else {
    revealTargets.forEach(function (el) { el.classList.add('is-visible'); });
  }

  /* 6) 푸른 불꽃 입자: 가벼운 캔버스 애니메이션 */
  var canvas = document.getElementById('emberCanvas');
  if (canvas && !reduceMotion) {
    var ctx = canvas.getContext('2d');
    var particles = [];
    var width = 0, height = 0, dpr = 1;
    function resizeCanvas() {
      dpr = Math.min(window.devicePixelRatio || 1, 1.45);
      width = window.innerWidth; height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var amount = Math.max(28, Math.min(62, Math.round(width * height / 30000)));
      particles = Array.from({ length: amount }, function () {
        return { x: Math.random() * width, y: Math.random() * height, vx: (Math.random() - .5) * .34, vy: -.18 - Math.random() * .55, r: .7 + Math.random() * 1.65, phase: Math.random() * Math.PI * 2, life: Math.random() };
      });
    }
    function drawEmbers() {
      ctx.clearRect(0, 0, width, height);
      particles.forEach(function (p) {
        p.phase += .018;
        p.x += p.vx + Math.sin(p.phase) * .16;
        p.y += p.vy;
        p.life += .0018;
        if (p.y < -12 || p.x < -15 || p.x > width + 15 || p.life > 1.7) {
          p.x = Math.random() * width; p.y = height + 8 + Math.random() * 35; p.life = 0; p.vy = -.18 - Math.random() * .55;
        }
        var alpha = .26 + (Math.sin(p.phase * 1.7) + 1) * .2;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.shadowBlur = 13;
        ctx.shadowColor = 'rgba(55,145,255,.95)';
        ctx.fillStyle = '#83c4ff';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = alpha * .48;
        ctx.strokeStyle = 'rgba(91,169,255,.75)';
        ctx.lineWidth = p.r * .8;
        ctx.beginPath(); ctx.moveTo(p.x, p.y + 2); ctx.lineTo(p.x - p.vx * 11, p.y + 7); ctx.stroke();
        ctx.restore();
      });
      requestAnimationFrame(drawEmbers);
    }
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas, { passive: true });
    drawEmbers();
  }

  /* 7) 마인크래프트풍 UI 효과음: 짧은 합성 클릭음 */
  var audioContext = null;
  function playBlockClick() {
    try {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      audioContext = audioContext || new AudioCtx();
      if (audioContext.state === 'suspended') audioContext.resume();
      var now = audioContext.currentTime;
      var osc = audioContext.createOscillator();
      var gain = audioContext.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(390, now + .065);
      gain.gain.setValueAtTime(.0001, now);
      gain.gain.exponentialRampToValueAtTime(.055, now + .008);
      gain.gain.exponentialRampToValueAtTime(.0001, now + .085);
      osc.connect(gain); gain.connect(audioContext.destination);
      osc.start(now); osc.stop(now + .09);
      var tick = audioContext.createOscillator();
      var tickGain = audioContext.createGain();
      tick.type = 'square';
      tick.frequency.setValueAtTime(1180, now + .012);
      tick.frequency.exponentialRampToValueAtTime(760, now + .038);
      tickGain.gain.setValueAtTime(.0001, now);
      tickGain.gain.exponentialRampToValueAtTime(.012, now + .014);
      tickGain.gain.exponentialRampToValueAtTime(.0001, now + .045);
      tick.connect(tickGain); tickGain.connect(audioContext.destination);
      tick.start(now); tick.stop(now + .05);
    } catch (_) { /* 오디오를 지원하지 않는 환경은 무음으로 진행 */ }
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
})();
