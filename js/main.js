/* ASGARD · 인트로 시퀀스, 내비게이션, 주소 복사, 지도, 채팅 로더 */
(function () {
  'use strict';

  var root = document.documentElement;
  var cfg = window.ASGARD_CONFIG || {};
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 1) 인트로: ASGARD가 떠오른 뒤 흐려지며 4분할 허브로 전환 */
  var INTRO_HOLD = 1700;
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

  /* 5) 채팅: 화면 근처에 오면 모듈을 불러와 연결 */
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
