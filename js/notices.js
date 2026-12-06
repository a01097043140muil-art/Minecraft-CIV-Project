/* ASGARD 공지방 · Firebase Realtime Database 공개 열람 */
(function () {
  'use strict';
  var config = window.ASGARD_CONFIG || {};
  var fb = config.firebase || {};
  var status = document.getElementById('noticeStatus');
  var list = document.getElementById('noticeList');
  if (!status || !list) return;

  function showEmpty(message) {
    list.replaceChildren();
    var empty = document.createElement('p');
    empty.className = 'notice-empty';
    empty.textContent = message;
    list.appendChild(empty);
  }

  function render(data) {
    var entries = Object.entries(data || {}).filter(function (entry) {
      return entry[1] && typeof entry[1] === 'object';
    });
    entries.sort(function (a, b) {
      return Number(b[1].createdAt || 0) - Number(a[1].createdAt || 0);
    });
    list.replaceChildren();
    if (!entries.length) {
      showEmpty('아직 등록된 공지가 없습니다. 새로운 소식이 등록되면 이곳에 표시됩니다.');
      return;
    }
    entries.slice(0, 30).forEach(function (entry) {
      var notice = entry[1];
      var article = document.createElement('article');
      article.className = 'notice-item';
      var head = document.createElement('div');
      head.className = 'notice-item-head';
      var title = document.createElement('h3');
      title.textContent = String(notice.title || 'ASGARD 공지').slice(0, 80);
      var time = document.createElement('time');
      var stamp = Number(notice.createdAt || 0);
      if (stamp > 0) {
        time.dateTime = new Date(stamp).toISOString();
        time.textContent = new Date(stamp).toLocaleString('ko-KR');
      } else {
        time.textContent = '게시 시간 정보 없음';
      }
      head.append(title, time);
      var content = document.createElement('p');
      content.className = 'notice-content';
      content.textContent = String(notice.content || '').slice(0, 1500);
      var author = document.createElement('span');
      author.className = 'notice-author';
      author.textContent = String(notice.author || 'ASGARD 운영진').slice(0, 24);
      article.append(head, content, author);
      list.appendChild(article);
    });
  }

  var ready = Boolean(fb.apiKey && fb.authDomain && fb.databaseURL && fb.appId) &&
    !/YOUR_/i.test([fb.apiKey, fb.authDomain, fb.databaseURL, fb.appId].join(' '));
  if (!ready) {
    status.textContent = 'Firebase 연결 필요';
    showEmpty('공지방은 Firebase 연결 후 사용할 수 있습니다. 서버장이 공지를 게시하면 이곳에 표시됩니다.');
    return;
  }

  var base = 'https://www.gstatic.com/firebasejs/10.12.2/';
  Promise.all([
    import(base + 'firebase-app.js'),
    import(base + 'firebase-database.js')
  ]).then(function (apis) {
    var appApi = apis[0];
    var dbApi = apis[1];
    var app = appApi.getApps().find(function (item) { return item.name === 'asgard-notice-wall'; }) ||
      appApi.initializeApp(fb, 'asgard-notice-wall');
    var database = dbApi.getDatabase(app);
    status.textContent = '실시간 공지 동기화 중';
    dbApi.onValue(dbApi.ref(database, 'notices'), function (snapshot) {
      render(snapshot.val() || {});
      status.textContent = '실시간 연결됨';
    }, function (error) {
      console.error('[ASGARD notices]', error);
      status.textContent = '공지 연결 오류';
      showEmpty('공지를 불러오지 못했습니다. Firebase 데이터베이스 읽기 규칙을 확인해 주세요.');
    });
  }).catch(function (error) {
    console.error('[ASGARD notices init]', error);
    status.textContent = '연결 실패';
    showEmpty('공지 서버에 연결하지 못했습니다. 잠시 후 새로고침해 주세요.');
  });
})();
