# ASGARD · Minecraft CIV Project 사이트

GitHub Pages에 그대로 올리면 동작하는 정적 사이트예요. (빌드 도구 필요 없음)

```
index.html        페이지 본문
css/style.css     디자인
js/config.js      지도 · 채팅 설정 (여기만 수정)
js/main.js        인트로 시퀀스, 내비게이션, 주소 복사
js/chat.js        외교 광장 채팅
assets/           배경(bg.jpg), 서버 사진(server.jpg), 파비콘
```

## GitHub Pages 배포

1. GitHub에서 새 저장소를 만들고 이 폴더의 파일을 전부 올려요. (`index.html`이 저장소 맨 위에 있어야 해요)
2. 저장소 **Settings → Pages**에서 Source를 `Deploy from a branch`, Branch를 `main` / `(root)`로 저장해요.
3. 1~2분 뒤 `https://아이디.github.io/저장소이름/`에서 열려요.
4. `index.html`의 `og:image`를 `https://아이디.github.io/저장소이름/assets/server.jpg`처럼 전체 주소로 바꾸면 디스코드 링크 미리보기에 서버 사진이 나와요.

## 자주 바꾸는 곳

| 바꾸고 싶은 것 | 위치 |
| --- | --- |
| 서버 주소 | `index.html`에서 `chords-trainer.tun.ply.gg` 검색 (2곳) |
| 디스코드 초대 링크 | `index.html`에서 `discord.gg/5cCmmJNDmy` 검색 |
| 모드 다운로드 링크 | `index.html`의 `drive.google.com` 링크 |
| NeoForge 버전 표기 | `index.html`의 `class="mcv"` (현재 1.21.1) |
| 실시간 지도 | `js/config.js`의 `mapUrl`에 BlueMap/Dynmap 주소 (https) |
| 인트로 길이 | `js/main.js`의 `INTRO_HOLD` (밀리초) |

## 실시간 채팅 연결 (Firebase, 무료)

GitHub Pages는 서버가 없어서 모든 방문자가 함께 쓰는 채팅은 외부 DB가 필요해요.
연결 전에는 "이 기기 전용" 모드로 동작하니 사이트는 먼저 올려도 괜찮아요.

1. [Firebase 콘솔](https://console.firebase.google.com)에서 프로젝트를 만들어요.
2. **Build → Realtime Database → 데이터베이스 만들기**를 눌러요. (잠금 모드로 시작)
3. **규칙** 탭에 아래 내용을 붙여넣고 게시해요.
4. **프로젝트 설정 → 일반 → 내 앱 → 웹 앱(</>)** 을 추가하고, 나오는 설정값을 `js/config.js`의 `firebase`에 넣어요. `databaseURL`은 Realtime Database 화면 상단 주소를 그대로 써요.
5. 다시 올리면 모든 방문자가 같은 채팅방을 봐요.

```json
{
  "rules": {
    "messages": {
      ".read": true,
      "$id": {
        ".write": "!data.exists() && newData.exists()",
        ".validate": "newData.hasChildren(['name','text','ts']) && newData.child('name').isString() && newData.child('name').val().length <= 16 && newData.child('text').isString() && newData.child('text').val().length <= 300 && newData.child('ts').val() == now",
        "name": {}, "text": {}, "ts": {},
        "$other": { ".validate": false }
      }
    }
  }
}
```

- 이 규칙은 글자 수 제한과 수정·삭제 금지만 막아 줘요. 로그인 없이 누구나 쓸 수 있으니, 도배나 욕설은 Firebase 콘솔의 `messages`에서 직접 지워 주세요.
- 도배가 심해지면 Firebase **App Check**를 켜거나 디스코드 로그인 같은 인증을 붙이는 걸 추천해요.
- `apiKey`는 공개되어도 되는 값이에요. 보안은 위 규칙이 담당해요.
