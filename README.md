# ASGARD · Minecraft CIV Project 사이트

GitHub Pages에 그대로 올리면 동작하는 정적 사이트예요. 별도 빌드 도구는 필요하지 않습니다.

```text
index.html        페이지 본문과 관리자 창
css/style.css     디자인, 인트로/스크롤 애니메이션
js/config.js      Firebase 연결값과 기본 모드팩 주소
js/main.js        인트로, 스크롤, 입자, 효과음, 주소 복사
js/admin.js       관리자 로그인, 국가/사이트 설정 관리
js/chat.js        외교 광장 채팅
assets/           배경(bg.jpg), 서버 사진(server.jpg), 파비콘
```

## GitHub Pages 배포

1. GitHub에서 저장소를 만들고 이 폴더 안의 파일과 폴더를 전부 저장소 최상위에 올려요. `index.html`이 저장소 맨 위에 있어야 합니다.
2. 저장소 **Settings → Pages**에서 Source를 `Deploy from a branch`, Branch를 `main` / `(root)`로 설정해요.
3. 배포가 끝나면 `https://아이디.github.io/저장소이름/`에서 열립니다.
4. 디스코드 링크 미리보기를 바꾸려면 `index.html`의 `og:image`를 사이트 전체 주소로 수정하면 돼요.

## 자주 바꾸는 곳

| 바꾸고 싶은 것 | 위치 |
| --- | --- |
| 서버 주소 | `index.html`에서 `chords-trainer.tun.ply.gg` 검색 |
| 디스코드 초대 링크 | `index.html`에서 `discord.gg/5cCmmJNDmy` 검색 |
| 기본 모드팩 다운로드 주소 | `js/config.js`의 `modpackUrl` |
| 실시간 지도 기본 주소 | `js/config.js`의 `mapUrl` |
| 기본 트레일러 주소 | `js/config.js`의 `trailerUrl` 또는 관리자 메뉴 |
| NeoForge 버전 표기 | `index.html`의 `class="mcv"` |
| 인트로 유지 시간 | `js/main.js`의 `INTRO_HOLD` |

## 관리자 메뉴 연결 (필수 설정)

관리자 메뉴는 **Firebase Authentication 이메일/비밀번호 로그인**과 **Realtime Database 보안 규칙**을 사용합니다. 관리자 비밀번호를 HTML이나 JavaScript에 적어두지 않습니다. 비밀번호 변경도 Firebase 계정에 실제로 반영됩니다.

### 1. Firebase 프로젝트 준비

1. [Firebase Console](https://console.firebase.google.com/)에서 프로젝트를 만들거나 기존 채팅 프로젝트를 사용해요.
2. **Build → Authentication → Sign-in method**에서 `Email/Password` 로그인을 활성화해요. 이메일 링크 방식이 아닌 일반 이메일/비밀번호 항목을 켜면 됩니다.
3. Authentication의 **Users** 탭에서 서버장 본인의 관리자 계정을 직접 추가해요. 공개 회원가입은 사이트에 제공하지 않습니다.
4. **Build → Realtime Database**에서 데이터베이스를 만들어요. 기존 채팅이 연결되어 있다면 같은 데이터베이스를 사용해도 됩니다.
5. Realtime Database의 **데이터** 탭 또는 화면 상단에서 `databaseURL`을 확인해요.

### 2. 웹 앱 설정값 넣기

1. Firebase 프로젝트 설정(톱니바퀴) → **프로젝트 설정 → 일반 → 내 앱**에서 웹 앱(</>)을 추가해요.
2. 표시되는 `firebaseConfig` 값을 `js/config.js`의 `firebase` 항목에 복사해요.
3. `apiKey`, `authDomain`, `databaseURL`, `projectId`, `appId`가 모두 실제 값인지 확인해요. `YOUR_` 문구가 남아 있으면 연결되지 않습니다.

Firebase 웹 설정의 `apiKey`는 브라우저에서 사용하는 공개 식별값입니다. 관리자 비밀번호나 서비스 계정 비밀키를 이 파일에 넣으면 안 됩니다. 실제 쓰기 권한은 아래 데이터베이스 규칙이 제한합니다.

### 3. 서버장 UID로 저장 권한 잠그기

1. Firebase Console → Authentication → Users에서 방금 만든 서버장 계정의 **UID**를 복사해요.
2. Realtime Database → **규칙** 탭에서 아래 규칙을 사용해요.
3. `REPLACE_WITH_ADMIN_UID`를 복사한 UID로 바꾸고 **게시**를 누릅니다.

아래 예시는 기존 외교 광장 채팅 규칙과 관리자 설정 규칙을 함께 포함합니다.

```json
{
  "rules": {
    "messages": {
      ".read": true,
      "$id": {
        ".write": "!data.exists() && newData.exists()",
        ".validate": "newData.hasChildren(['name','text','ts']) && newData.child('name').isString() && newData.child('name').val().length <= 16 && newData.child('text').isString() && newData.child('text').val().length <= 300 && newData.child('ts').val() == now",
        "name": {},
        "text": {},
        "ts": {},
        "$other": { ".validate": false }
      }
    },
    "publicSite": {
      ".read": true,
      ".write": "auth != null && auth.uid == 'REPLACE_WITH_ADMIN_UID'"
    }
  }
}
```

`publicSite` 데이터는 사이트 방문자에게 읽기만 허용되고, 쓰기는 지정한 UID로 로그인한 관리자에게만 허용됩니다. UID를 정확히 바꾸지 않거나 규칙을 게시하지 않으면 관리자 저장 기능이 거부됩니다. 다른 사람에게 관리자 계정 비밀번호를 알려주지 마세요.

### 4. 관리자 메뉴 사용

사이트 상단 **관리자** 버튼을 누르고 Firebase에서 만든 이메일/비밀번호로 로그인합니다.

- **사이트 설정:** BlueMap/Dynmap 등 HTTPS 지도 주소, 모드팩 다운로드 주소, YouTube 트레일러 주소를 수정하고 저장합니다. 트레일러는 `youtu.be`, YouTube 영상 주소 또는 embed 주소를 지원합니다.
- **국가 데이터베이스:** 국가를 추가/삭제하고 국가명, 쉼표로 구분한 성향 키워드, 짧은 국가 소개를 편집합니다. 저장 후 방문자 화면의 국가 목록에도 반영됩니다.
- **관리자 비밀번호 변경:** 현재 비밀번호를 확인한 뒤 새 비밀번호를 설정합니다. 새 비밀번호는 8자 이상이어야 합니다.

데이터는 Firebase에 저장되므로 같은 사이트에 접속하는 다른 사람에게도 동일하게 보입니다. Firebase 연결 전에는 사이트의 기본 지도/모드팩 주소와 트레일러 준비 중 화면이 보이며, 관리자 저장은 작동하지 않습니다.

트레일러 영상은 상단 메뉴의 **트레일러** 섹션에서 재생됩니다. 관리자로 로그인한 뒤 YouTube 주소를 저장하면 전체 방문자에게 반영됩니다. 비워 두면 `COMING SOON` 안내 화면이 표시됩니다. 서버 정기 재시작 시간은 매일 오전 5:00과 오후 5:00(KST)으로 안내됩니다.

## 실시간 채팅만 연결하고 싶다면

위 Firebase 연결 과정을 완료하고 `js/config.js`에 같은 Firebase 웹 설정값을 넣으면 외교 광장도 실시간으로 연결됩니다. 관리자 설정 데이터와 채팅 메시지는 서로 다른 경로(`publicSite`, `messages`)에 저장됩니다.

채팅은 로그인 없이 누구나 쓸 수 있는 구조예요. 위 규칙은 메시지 수정/삭제를 막고 글자 수를 제한하지만, 도배를 자동으로 차단하지는 않습니다. 도배가 많아지면 App Check나 별도 인증/속도 제한을 추가하세요.

## 보안 안내

GitHub Pages는 서버 코드를 실행하지 않는 정적 호스팅입니다. 이 사이트는 Firebase Authentication과 Realtime Database 규칙을 통해 관리자 저장을 보호합니다. **Firebase를 연결하지 않고 브라우저 안에 비밀번호만 설정하는 방식은 안전한 관리자 인증이 아니므로 사용하지 않습니다.** Firebase 보안 규칙을 위 예시대로 게시하고, `publicSite` 쓰기 권한이 서버장 UID 하나로 제한되어 있는지 꼭 확인해 주세요.
