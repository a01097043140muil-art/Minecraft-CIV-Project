# ASGARD · Minecraft CIV Project 사이트

**COMMUNITY HUB UPDATE · 2026-12-08**

기존 서버 소개·관리자 기능을 유지하면서 커뮤니티 허브, 채팅 관리, UI 정리와 설치 안내를 보강한 빌드입니다.

GitHub Pages에 그대로 올리면 동작하는 정적 사이트예요. 별도 빌드 도구는 필요하지 않습니다.

```text
index.html        페이지 본문, 커뮤니티 화면, 관리자 창
css/style.css     디자인, 인트로/스크롤 애니메이션, 커뮤니티 스타일
js/config.js      Firebase 연결값과 기본 지도/모드팩 설정
js/main.js        인트로 시퀀스, 스크롤, 입자, 효과음, KST 재시작 카운트다운, 설치 체크리스트
js/admin.js       관리자 로그인, 국가/사이트/칭호/공지 관리, 버그 제보함
js/chat.js        외교 광장 자유 채팅
js/notices.js     공지방 실시간 공개 열람
js/social.js      회원가입/로그인, 친구 요청, WebRTC 음성채팅, 버그 제보 제출
database.rules.json Firebase Realtime Database 보안 규칙 예시
assets/           배경(bg.jpg), 서버 사진(server.jpg), 파비콘
```

## 배포 방법

1. ZIP 압축을 풀고 이 폴더 안의 파일과 폴더를 모두 GitHub 저장소 최상위에 올려요. `index.html`이 저장소 맨 위에 있어야 합니다.
2. 저장소 **Settings → Pages**에서 Source를 `Deploy from a branch`, Branch를 `main` / `(root)`로 설정해요.
3. 배포가 끝나면 `https://아이디.github.io/저장소이름/`에서 열립니다.
4. GitHub 업로드 후 사이트 주소가 HTTPS로 열리는지 확인하세요. 음성채팅은 HTTPS 또는 localhost에서만 브라우저 마이크 접근이 허용됩니다.

## V10 변경 사항

- 메뉴 링크는 한 줄로 유지하고, 폭이 부족한 경우 메뉴 영역만 가로 스크롤되도록 정리했습니다. 작은 화면에서는 상단 메뉴 링크를 숨겨 제목과 버튼이 겹치지 않게 했습니다.
- ASGARD 타이틀 퇴장을 1.8초로 부드럽게 조정하고, 텍스트와 자체 광원이 함께 자연스럽게 사라지도록 변경했습니다. 메인 UI는 퇴장 애니메이션 종료 이벤트 후 등장합니다.
- 버튼 누름 피드백, 키보드 포커스, 선택 색상, 스크롤바와 섹션 앵커 여백 등 세부 UI를 다듬었습니다.

## 주요 설정 위치

| 바꾸고 싶은 것 | 위치 |
| --- | --- |
| 서버 주소 | `index.html`에서 `chords-trainer.tun.ply.gg` 검색 |
| 디스코드 초대 링크 | `index.html`에서 `discord.gg/5cCmmJNDmy` 검색 |
| 기본 모드팩 다운로드 주소 | `js/config.js`의 `modpackUrl` |
| 실시간 지도 기본 주소 | `js/config.js`의 `mapUrl` |
| 기본 트레일러 주소 | `js/config.js`의 `trailerUrl` 또는 관리자 메뉴 |
| NeoForge 설치 버전 | Minecraft 1.21.1 / NeoForge 21.1.265 |
| 인트로 유지 시간 | `js/main.js`의 `INTRO_HOLD` |
| 타이틀 퇴장 후 UI 등장 대기 | `js/main.js`의 `INTRO_EXIT_DURATION` |
| 인트로 진동/광원/퇴장 연출 | `css/style.css` 하단의 `FINAL BUILD V10` 성능 최적화 섹션 |
| 푸른 입자 밀도/밝기 | `js/main.js`의 `resizeCanvas()` 및 `drawEmbers()` |

## Firebase 연결: 관리자·자유 채팅·친구·음성방 공통

관리자 설정, 외교 광장 채팅, 친구 시스템, 음성방, 버그 제보, 사용자 칭호, 공지방은 Firebase Realtime Database를 사용합니다. Firebase를 아직 연결하지 않아도 정적 페이지는 보이지만, 이 기능들은 실제 Firebase 프로젝트를 연결해야 다른 방문자와 함께 작동합니다.

### 1. Firebase 프로젝트 준비

1. [Firebase Console](https://console.firebase.google.com/)에서 프로젝트를 만들거나 기존 ASGARD 프로젝트를 사용합니다.
2. **Build → Authentication → Sign-in method**에서 **Email/Password** 로그인을 활성화합니다.
3. 관리자 메뉴를 사용하려면 **Authentication → Users**에서 서버장 계정을 직접 생성합니다.
4. 커뮤니티 회원가입을 허용하려면 Email/Password 공급자를 켜 둡니다. 사이트에는 공개 회원가입 버튼이 생기며, 이용자가 이메일·비밀번호·닉네임으로 직접 계정을 만들 수 있습니다.
5. **Build → Realtime Database**에서 데이터베이스를 생성합니다. 기존 채팅 데이터베이스를 사용해도 됩니다.
6. 프로젝트 설정 → 일반 → 내 앱에서 웹 앱(</>)을 추가하고 `apiKey`, `authDomain`, `databaseURL`, `projectId`, `appId`를 확인합니다.
7. `js/config.js`의 `firebase` 항목에 실제 값을 입력합니다. `YOUR_`로 시작하는 예시 문구가 남아 있으면 연결되지 않습니다.

Firebase 웹 설정의 `apiKey`는 브라우저에서 사용하는 공개 식별값입니다. 관리자 비밀번호, 서비스 계정 비밀키, 영구 TURN 비밀번호를 이 파일에 넣으면 안 됩니다.

### 2. Realtime Database 보안 규칙 설정

Firebase Console → Realtime Database → **규칙** 탭에서 `database.rules.json`의 내용을 붙여 넣거나, 아래 규칙을 사용합니다. `REPLACE_WITH_ADMIN_UID`만 Authentication → Users에서 복사한 서버장 UID로 바꾸세요. 이 규칙은 공개 프로필에는 닉네임과 관리자 부여 칭호만 저장하고, 이메일은 Firebase Authentication 안에 남깁니다. 일반 사용자는 자신의 닉네임 정보만 쓸 수 있고, 칭호는 서버장 UID만 변경할 수 있습니다. 버그 제보는 로그인한 사용자만 새 항목을 등록하며, 제보함 조회·처리·삭제는 서버장만 가능합니다. 공지는 모든 방문자가 읽을 수 있고, 작성·삭제는 서버장만 가능합니다.

기존에 사용 중인 규칙을 아래 내용으로 교체할 경우 기존 `messages`와 `publicSite` 경로도 포함되어 있으므로 외교 광장 채팅과 관리자 설정을 유지합니다.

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
        "$other": {
          ".validate": false
        }
      }
    },
    "publicSite": {
      ".read": true,
      ".write": "auth != null && auth.uid == 'REPLACE_WITH_ADMIN_UID'"
    },
    "userProfiles": {
      ".read": "auth != null",
      ".indexOn": [
        "normalizedName"
      ],
      "$uid": {
        "displayName": {
          ".write": "auth != null && auth.uid == $uid",
          ".validate": "newData.isString() && newData.val().length >= 2 && newData.val().length <= 16"
        },
        "normalizedName": {
          ".write": "auth != null && auth.uid == $uid",
          ".validate": "newData.isString() && newData.val().length >= 2 && newData.val().length <= 16"
        },
        "createdAt": {
          ".write": "auth != null && auth.uid == $uid",
          ".validate": "newData.isNumber()"
        },
        "title": {
          ".write": "auth != null && auth.uid == 'REPLACE_WITH_ADMIN_UID'",
          ".validate": "newData.val() == 'Level1' || newData.val() == 'Level2' || newData.val() == 'Level3'"
        },
        "$other": {
          ".validate": false
        }
      }
    },
    "friendRequests": {
      "$toUid": {
        ".read": "auth != null && auth.uid == $toUid",
        "$requestId": {
          ".write": "auth != null && ((!data.exists() && auth.uid == newData.child('fromUid').val() && newData.child('toUid').val() == $toUid && newData.child('status').val() == 'pending') || (data.exists() && auth.uid == $toUid && data.child('status').val() == 'pending' && newData.child('fromUid').val() == data.child('fromUid').val() && newData.child('toUid').val() == $toUid && (newData.child('status').val() == 'accepted' || newData.child('status').val() == 'declined')) || (!newData.exists() && auth.uid == data.child('fromUid').val() && data.child('status').val() == 'pending'))",
          ".validate": "newData.hasChildren(['fromUid','fromName','toUid','status','createdAt']) && newData.child('fromUid').isString() && newData.child('fromName').isString() && newData.child('fromName').val().length <= 16 && newData.child('toUid').val() == $toUid && (newData.child('status').val() == 'pending' || newData.child('status').val() == 'accepted' || newData.child('status').val() == 'declined')",
          "fromUid": {},
          "fromName": {},
          "toUid": {},
          "status": {},
          "createdAt": {},
          "$other": {
            ".validate": false
          }
        }
      }
    },
    "friendOutbox": {
      "$fromUid": {
        ".read": "auth != null && auth.uid == $fromUid",
        "$requestId": {
          ".write": "auth != null && ((!data.exists() && auth.uid == $fromUid && newData.child('fromUid').val() == $fromUid && newData.child('toUid').exists() && newData.child('status').val() == 'pending') || (data.exists() && auth.uid == data.child('toUid').val() && newData.child('fromUid').val() == $fromUid && newData.child('toUid').val() == data.child('toUid').val() && (newData.child('status').val() == 'accepted' || newData.child('status').val() == 'declined')) || (!newData.exists() && auth.uid == $fromUid))",
          ".validate": "newData.hasChildren(['fromUid','toUid','toName','status','createdAt']) && newData.child('fromUid').val() == $fromUid && newData.child('toUid').isString() && newData.child('toName').isString() && newData.child('toName').val().length <= 16 && (newData.child('status').val() == 'pending' || newData.child('status').val() == 'accepted' || newData.child('status').val() == 'declined')",
          "fromUid": {},
          "toUid": {},
          "toName": {},
          "status": {},
          "createdAt": {},
          "$other": {
            ".validate": false
          }
        }
      }
    },
    "friends": {
      "$uid": {
        ".read": "auth != null && auth.uid == $uid",
        "$friendUid": {
          ".write": "auth != null && auth.uid == $uid",
          ".validate": "newData.hasChildren(['uid','displayName']) && newData.child('uid').val() == $friendUid && newData.child('displayName').isString() && newData.child('displayName').val().length <= 16",
          "uid": {},
          "displayName": {},
          "since": {},
          "$other": {
            ".validate": false
          }
        }
      }
    },
    "voiceRooms": {
      ".read": "auth != null",
      "$roomId": {
        "meta": {
          ".write": "auth != null && ((!data.exists() && newData.child('createdBy').val() == auth.uid) || (!newData.exists() && (data.child('createdBy').val() == auth.uid || !root.child('voiceRooms').child($roomId).child('members').exists())))",
          ".validate": "newData.hasChildren(['name','createdBy','createdByName','createdAt']) && newData.child('name').isString() && newData.child('name').val().length >= 2 && newData.child('name').val().length <= 24 && newData.child('createdBy').isString() && newData.child('createdByName').isString() && newData.child('createdByName').val().length <= 16",
          "name": {},
          "createdBy": {},
          "createdByName": {},
          "createdAt": {},
          "$other": {
            ".validate": false
          }
        },
        "members": {
          "$memberUid": {
            ".write": "auth != null && auth.uid == $memberUid",
            ".validate": "newData.hasChildren(['uid','displayName','joinedAt']) && newData.child('uid').val() == $memberUid && newData.child('displayName').isString() && newData.child('displayName').val().length <= 16",
            "uid": {},
            "displayName": {},
            "joinedAt": {},
            "$other": {
              ".validate": false
            }
          }
        }
      }
    },
    "voiceSignals": {
      "$targetUid": {
        ".read": "auth != null && auth.uid == $targetUid",
        "$signalId": {
          ".write": "auth != null && ((!data.exists() && auth.uid == newData.child('fromUid').val() && newData.child('toUid').val() == $targetUid && root.child('voiceRooms').child(newData.child('roomId').val()).child('members').child(auth.uid).exists() && root.child('voiceRooms').child(newData.child('roomId').val()).child('members').child($targetUid).exists()) || (data.exists() && auth.uid == $targetUid && !newData.exists()))",
          ".validate": "newData.hasChildren(['fromUid','toUid','roomId','type','payload','createdAt']) && newData.child('fromUid').isString() && newData.child('toUid').val() == $targetUid && newData.child('roomId').isString() && (newData.child('type').val() == 'offer' || newData.child('type').val() == 'answer' || newData.child('type').val() == 'ice') && newData.child('payload').exists()",
          "fromUid": {},
          "toUid": {},
          "roomId": {},
          "type": {},
          "payload": {},
          "createdAt": {},
          "$other": {
            ".validate": false
          }
        }
      }
    },
    "notices": {
      ".read": true,
      ".write": "auth != null && auth.uid == 'REPLACE_WITH_ADMIN_UID'",
      "$noticeId": {
        ".validate": "newData.hasChildren(['title','content','author','createdAt']) && newData.child('title').isString() && newData.child('title').val().length >= 1 && newData.child('title').val().length <= 80 && newData.child('content').isString() && newData.child('content').val().length >= 2 && newData.child('content').val().length <= 1500 && newData.child('author').isString() && newData.child('author').val().length <= 24 && newData.child('createdAt').isNumber()",
        "title": {},
        "content": {},
        "author": {},
        "createdAt": {},
        "$other": {
          ".validate": false
        }
      }
    },
    "bugReports": {
      ".read": "auth != null && auth.uid == 'REPLACE_WITH_ADMIN_UID'",
      "$reportId": {
        ".write": "auth != null && (auth.uid == 'REPLACE_WITH_ADMIN_UID' || (!data.exists() && newData.child('uid').val() == auth.uid))",
        ".validate": "newData.hasChildren(['uid','nickname','category','description','createdAt','status']) && newData.child('uid').isString() && newData.child('nickname').isString() && newData.child('nickname').val().length <= 16 && newData.child('category').isString() && newData.child('category').val().length <= 40 && newData.child('description').isString() && newData.child('description').val().length >= 10 && newData.child('description').val().length <= 1200 && newData.child('createdAt').isNumber() && (newData.child('status').val() == 'open' || newData.child('status').val() == 'resolved')",
        "uid": {},
        "nickname": {},
        "category": {},
        "description": {},
        "createdAt": {},
        "status": {
          ".validate": "newData.val() == 'open' || newData.val() == 'resolved'"
        },
        "$other": {
          ".validate": false
        }
      }
    }
  }
}
```

규칙을 붙여 넣은 다음 `REPLACE_WITH_ADMIN_UID`를 실제 서버장 UID로 바꾸고 **게시**를 눌러야 합니다. UID를 바꾸지 않으면 관리자 저장 기능은 작동하지 않습니다.

## 관리자 메뉴

사이트 상단의 **관리자** 버튼에서 Firebase Auth 관리자 이메일/비밀번호로 로그인합니다.

- **사이트 설정:** 세계 지도, 모드팩 다운로드, YouTube 트레일러 주소를 변경합니다.
- **국가 데이터베이스:** 국가명, 성향 키워드, 국가 소개를 추가·수정·삭제합니다.
- **사용자 칭호 관리:** 닉네임을 검색한 뒤 `Level1`, `Level2`, `Level3` 중 하나를 부여하거나 칭호를 해제합니다. 사용자 화면의 프로필과 친구 목록에 칭호가 표시됩니다.
- **버그 제보함:** 접수된 제보를 확인하고 처리 완료/미처리 상태를 변경하거나 삭제합니다.
- **공지 작성 및 관리:** 제목과 내용을 입력해 공지를 게시합니다. 게시 내용은 모든 방문자의 공지방에 실시간 표시되며, 관리자 패널에서 삭제할 수 있습니다.
- **관리자 비밀번호 변경:** 현재 비밀번호를 확인한 뒤 Firebase 계정 비밀번호를 변경합니다.

관리자 인증과 커뮤니티 사용자 인증은 같은 Firebase 프로젝트를 사용하지만 별도 앱 세션으로 동작합니다. 커뮤니티 로그아웃이 관리자 인증을 로그아웃시키지는 않습니다.

## 친구 시스템 사용법

1. 페이지의 **친구·음성채팅** 섹션에서 닉네임, 이메일, 비밀번호를 입력합니다.
2. 새 사용자는 **회원가입**, 이미 계정이 있으면 **로그인**을 누릅니다. 비밀번호는 8자 이상이어야 합니다.
3. 친구 검색에 상대방의 닉네임을 정확히 입력하고 검색합니다.
4. **친구 요청**을 보내면 상대방의 받은 요청 목록에 나타납니다.
5. 상대방이 **수락**하면 서로의 친구 목록에 반영됩니다. 거절하거나 보낸 요청을 취소할 수도 있습니다.
6. 친구 삭제는 본인의 친구 목록에서 해당 항목을 제거합니다.

닉네임은 2~16자이며 현재 중복 닉네임을 허용합니다. 검색 결과가 여러 개일 수 있으니 상대방에게 정확한 닉네임을 확인하세요. 공개 프로필에는 닉네임과 서버장이 부여한 칭호(Level1/Level2/Level3)만 들어가며 이메일 주소는 Firebase Authentication에만 저장됩니다. 사용자는 자신의 칭호를 직접 수정할 수 없고, 서버장 UID로 로그인한 관리자만 부여·해제할 수 있습니다.

## 공지방 사용법

1. 페이지 상단 메뉴의 **공지방**으로 이동하면 최신 공지가 게시 시간순으로 표시됩니다.
2. 공지방은 Firebase Realtime Database의 `notices` 경로를 실시간 구독합니다.
3. 서버장은 관리자 메뉴 → **공지 작성 및 관리**에서 제목과 내용을 입력하고 **공지 게시**를 누릅니다.
4. 공지 삭제도 관리자 패널의 게시 목록에서 수행할 수 있습니다.
5. 방문자는 읽기만 가능하며 게시·삭제 권한은 Firebase 규칙에서 서버장 UID로 제한됩니다.

## JVM 자료실 및 Jarfix

- **표준 G1GC**와 **저사양 G1GC** 인수는 요청자가 제공한 텍스트를 기준으로 사이트에 수록했습니다. 코드 블록의 복사 버튼으로 런처 JVM 인수에 복사할 수 있습니다.
- 저사양 프로필 설명은 요청자 제공 문구인 `GTX series · 메모리 8GB 이하`를 그대로 표기했습니다.
- 자료실은 정보 제공용입니다. 옵션이 모든 Java 버전이나 모드 구성에서 최적이라는 보장은 없으므로, 적용 전 기존 JVM 인수를 백업하세요.
- Jarfix 바로가기는 [https://jarfix.softonic.kr/](https://jarfix.softonic.kr/)로 연결됩니다.

## 버그 제보 사용법

1. 먼저 친구·음성채팅 영역에서 ASGARD 계정으로 로그인합니다.
2. **버그 제보** 영역에서 문제 유형을 선택하고, 어떤 화면에서 어떤 문제가 발생했는지 10자 이상 적습니다.
3. **제보 제출**을 누르면 Firebase에 접수됩니다. 이메일 주소는 제보 레코드에 저장되지 않습니다.
4. 서버장은 관리자 메뉴의 **버그 제보함**에서 내용을 확인하고 처리 완료 또는 미처리로 상태를 바꾸거나 삭제할 수 있습니다.

로그인하지 않은 방문자에게도 제보 양식은 보이지만, 실제 제출은 로그인한 계정만 가능합니다.

## 음성채팅 사용법

1. 친구·음성채팅 섹션에 로그인합니다.
2. 방 이름을 입력하고 **방 만들기**를 누르거나, 목록에서 기존 방에 입장합니다.
3. 브라우저에서 마이크 권한을 허용합니다. 방에 있는 다른 사용자와 연결되면 음성이 오갑니다.
4. **마이크 끄기/켜기**로 음소거를 전환하고 **방 나가기**로 연결을 종료합니다.
5. 비어 있는 방은 방장 또는 참여자가 나갈 때 자동 정리됩니다. 현재 방 인원은 목록에 표시됩니다.

음성은 브라우저 WebRTC P2P 연결이며 기본 ICE 설정은 Google STUN 서버입니다. GitHub Pages의 HTTPS 주소에서 사용해야 하고, 이용자마다 마이크 권한이 필요합니다. 일부 학교·회사 네트워크, 통신사 NAT, 방화벽 환경에서는 STUN만으로 연결되지 않을 수 있습니다. 이런 환경까지 안정적으로 지원하려면 서버에서 발급하는 TURN 중계 자격 증명과 TURN 서버 구성이 추가로 필요합니다. 이 프로젝트는 영구 TURN 비밀번호를 정적 JavaScript에 넣지 않습니다.

친구 요청 남용을 막기 위한 계정별 요청 횟수 제한·이메일 인증·차단 기능은 아직 별도 구현되어 있지 않습니다. 공개 가입을 운영할 때는 Firebase Authentication의 이메일/비밀번호 정책과 사용량 알림을 설정하고, 필요하면 App Check 또는 Cloud Functions 기반 제한을 추가하세요.

## 기타 주의 사항

- 외교 광장 자유 채팅은 현재 가입 없이 사용할 수 있고, 보안 규칙에서 메시지 수정/삭제를 제한하지만 강력한 도배 방지 기능은 아닙니다.
- Firebase Realtime Database 보안 규칙은 반드시 위 내용을 적용해야 합니다. 테스트 목적으로 데이터베이스를 `test mode` 또는 전체 공개 읽기/쓰기로 두지 마세요.
- 서버 정기 재시작 안내는 매일 오전 5:00과 오후 5:00(KST)입니다.
- NeoForge 설치 가이드는 Minecraft 1.21.1 / NeoForge 21.1.265 기준입니다.

## FINAL BUILD V8 추가 기능

- **시네마틱 ASGARD 인트로:** 타이틀 진동 구간의 떨림 빈도를 높이고, 흰색-아이스 블루 그라데이션과 다층 텍스트 광원 및 후광을 적용했습니다. 퇴장 애니메이션은 왼쪽으로 이동하는 시간을 늘려 급하게 사라지지 않도록 조정했습니다.
- **강화된 푸른 입자:** 입자 수와 광륜, 중심광, 빛 꼬리를 강화했습니다. 브라우저 탭이 숨겨져 있으면 애니메이션을 일시 정지해 불필요한 GPU/CPU 사용을 줄입니다.
- **절전 효과 토글:** 화면 오른쪽 아래의 `절전 효과` 버튼을 켜면 배경 입자 수와 광량이 줄어듭니다. 선택은 현재 브라우저에 저장됩니다.
- **효과음 토글:** Minecraft풍 버튼 소리를 켜거나 끌 수 있으며 선택은 현재 브라우저에 저장됩니다.
- **읽기 진행 바:** 페이지 상단에 전체 스크롤 진행률이 표시됩니다.
- **맨 위로 버튼:** 아래로 스크롤하면 우측 하단에 나타납니다.
- **KST 재시작 카운트다운:** 서버의 정기 재시작 시각인 오전 5시와 오후 5시를 기준으로 다음 재시작까지 남은 시간을 계산합니다. 방문자의 PC 시간대가 달라도 한국 시간(KST)으로 계산합니다. 이 카운트다운은 공지된 일정 표시이며 서버의 실제 온라인/오프라인 상태를 감지하는 상태 모니터는 아닙니다.
- **FAQ:** NeoForge 버전, 모드 설치 위치, JVM 인수, 정기 재시작, 음성채팅 마이크, 버그 제보 안내를 접을 수 있는 질문/답변으로 제공합니다.
- **설치 체크리스트:** Java 25, Minecraft 1.21.1, NeoForge 21.1.265, 모드팩, JVM 인수, 서버 주소 등록의 완료 여부를 체크할 수 있습니다. 체크 상태는 Firebase가 아닌 현재 브라우저의 `localStorage`에 저장됩니다. 다른 기기나 브라우저와 동기화되지는 않습니다.

V8에서는 신규 Firebase 경로를 추가하지 않았으므로 V7의 `database.rules.json`과 Firebase 설정을 그대로 사용할 수 있습니다. 기존 GitHub Pages 파일을 V8 내용물로 전체 교체해 배포하면 됩니다. `js/config.js`의 실제 Firebase 설정을 덮어쓰지 않도록, 이미 연결한 프로젝트 설정값이 있다면 V8 업로드 후에도 같은 값이 유지되는지 확인하세요.



## V9 성능 최적화 안내

이번 빌드는 심한 렉을 줄이기 위해 배경 입자 렌더링과 GPU 효과를 경량화했습니다.

- 입자 수를 기존 48~96개에서 절전 12~22개, 일반 22~42개로 제한했습니다.
- 입자마다 매 프레임 실행되던 `shadowBlur`와 `save/restore`를 제거하고, 미리 만든 광원 스프라이트를 재사용합니다.
- 배경 입자 렌더링을 절전 24FPS, 일반 30FPS로 제한했습니다.
- 캔버스 해상도 배율을 절전 1.0, 일반 최대 1.12로 제한했습니다.
- 메모리 8GB 이하, CPU 논리 코어 6개 이하, 데이터 절약 모드 또는 하드웨어 정보 미지원 환경은 절전 모드로 자동 시작합니다.
- `.reveal` 요소에 화면 전체 레이어를 강제하던 `will-change`를 제거했습니다.
- 절전 모드에서는 배경 blur와 큰 그림자를 줄입니다. 설정 버튼으로 고성능 효과를 다시 켤 수 있습니다.

기존 Firebase 설정 파일 `js/config.js`는 이 배포 패키지의 기존 상태를 유지했습니다. Firebase 프로젝트를 이미 연결했다면 업로드 전에 실제 설정값이 들어 있는 `js/config.js`를 덮어쓰지 않도록 주의하세요.


## ASGARD V11 소셜·픽셀 UI 업데이트

- **효과음:** 기존의 얇고 높은 클릭음을 낮은 나무 블록 타격음과 짧은 청량한 공명음으로 교체했습니다. 효과음 설정은 기존 토글을 그대로 사용합니다.
- **픽셀 아이콘:** 메인 허브의 검·지도·두루마리·대화 아이콘을 선명한 픽셀 SVG로 교체했습니다.
- **픽셀 채팅 이모티콘:** 외교 광장에 이모티콘 선택기를 추가했습니다. 검, 방패, 곡괭이, 도끼, 다이아몬드, 벽돌, 불꽃, 물약, 두루마리, 성, 나무, 표정, 하트 아이콘을 지원합니다. 메시지에 삽입된 전용 토큰은 픽셀 SVG로 표시됩니다.
- **공개 채팅방:** 외교 광장에서 공개 채팅방을 생성하고, 생성된 방을 선택해 대화할 수 있습니다. Firebase Realtime Database 연결과 아래의 새 보안 규칙 적용이 필요합니다. Firebase가 연결되지 않은 로컬 모드에서는 방 생성이 비활성화됩니다.
- **공개/비밀 음성방:** 음성방 생성 시 공개 또는 비밀을 선택할 수 있습니다. 비밀방은 무작위 초대 코드를 생성해 한 번 표시하고, 입장 시 코드 확인 UI를 거칩니다.

### 비밀방 보안 범위

비밀 음성방 초대 코드는 SHA-256 해시로 저장하고 평문은 저장하지 않습니다. 다만 이 사이트는 정적 GitHub Pages 클라이언트이므로, Firebase Realtime Database 규칙만으로 입력 코드를 서버 측에서 검증하는 완전한 접근 제어를 구현할 수는 없습니다. 따라서 이 비밀방 코드는 일반 방문자의 우발적 입장을 막는 초대 게이트이며, 민감한 대화의 보안 경계로 간주하면 안 됩니다. 완전한 비공개 방을 운영하려면 Cloud Functions 또는 별도 서버에서 초대 코드를 검증하고 멤버 권한을 발급해야 합니다.

### V11 배포

1. ZIP 압축을 풉니다.
2. 내부 파일 전체를 GitHub 저장소 최상위에 업로드합니다.
3. Firebase를 이미 연결했다면 `js/config.js`의 실제 설정값을 보존합니다.
4. Firebase Realtime Database의 Rules에 패키지의 `database.rules.json` 전체를 적용하고 `REPLACE_WITH_ADMIN_UID`를 서버장 UID로 교체합니다. V11은 `chatRooms` 경로와 음성방 공개 범위 필드를 추가하므로 규칙 갱신이 필요합니다.
5. 사이트를 HTTPS로 열고 로그인한 뒤 공개 채팅방과 음성방을 테스트합니다. 음성은 마이크 권한이 필요하며, 일부 네트워크에서는 TURN 서버가 필요합니다.


## V12 추가 기능 및 연결 안내

### Crafty Controller 실시간 상태

1. Node.js 환경에서 `npm install -g wrangler`를 실행하고 `wrangler login`으로 Cloudflare에 로그인합니다.
2. 프로젝트의 `cloudflare-worker` 폴더로 이동해 `wrangler secret put CRAFTY_BASE_URL`, `wrangler secret put CRAFTY_API_TOKEN`을 차례로 실행하고 각 값을 입력합니다. 필요하면 `wrangler secret put CRAFTY_SERVER_ID`도 실행합니다.
3. `wrangler.toml`의 `ALLOWED_ORIGIN`을 실제 GitHub Pages 사이트 Origin으로 바꾸고 `wrangler deploy`를 실행합니다.
4. Crafty API 토큰은 절대로 `js/config.js`, GitHub 저장소, 브라우저 코드에 넣지 마세요. 이 Worker는 서버 상태 조회만 공개하고 시작/중지/콘솔 제어는 노출하지 않습니다.
5. 배포된 Worker의 `/status` 주소를 `js/config.js`의 `craftyStatusUrl`에 입력합니다.

Crafty Controller v4의 상태 조회 경로는 `/api/v2/servers/status/`입니다. Crafty 서버의 API 접근 권한과 TLS 인증서를 올바르게 구성하세요. 기본 자체 서명 인증서 환경에서 Worker가 TLS 오류를 내면 유효한 HTTPS 인증서를 Crafty 앞단에 설치해야 합니다.

### 사이트 공개/비공개 및 접근 목록

- 관리자 패널에서 전체 공개 / 관리자 전용 / 화이트리스트 전용을 선택합니다.
- 화이트리스트와 블랙리스트에는 Firebase Authentication UID를 입력합니다. UID는 Firebase Console → Authentication → Users에서 확인할 수 있어요.
- `database.rules.json` 전체를 Firebase Realtime Database Rules에 반영하고, `REPLACE_WITH_ADMIN_UID`를 `database.rules.json` 전체와 `js/config.js`의 `adminUid`에 실제 서버장 UID로 바꿔야 합니다.
- 이 GitHub Pages 버전의 비공개 화면은 클라이언트 접근 게이트입니다. HTML/CSS/JS 정적 파일 자체는 GitHub Pages에서 공개되므로, 소스와 모든 페이지 파일까지 비공개해야 한다면 Cloudflare Access 또는 인증이 적용된 서버 호스팅으로 옮겨야 합니다. Firebase 규칙은 데이터 쓰기/접근을 별도로 보호합니다.
- 블랙리스트/화이트리스트는 Firebase Rules에서도 검사되도록 구성했습니다. 다만 Firebase Rules 배포 후 테스트 계정으로 반드시 접근 테스트를 진행하세요.

### 피드백 및 채팅 이모티콘

- 새 피드백은 Firebase `feedback` 경로에 저장되며 관리자 패널에서 확인/삭제할 수 있습니다. 공개 제출 폼이므로 악성 스팸 방지를 강화하려면 Cloudflare Turnstile 또는 서버 측 rate limit을 추가하세요.
- 채팅 이모티콘은 `:gold:`, `:emerald:`, `:redstone:`, `:torch:`, `:cake:`, `:book:`, `:crown:`, `:villager:`, `:creeper:`, `:wolf:` 등이 추가됐습니다.
- 작은 스티브는 일정 간격으로 화면 오른쪽에서 인사하고, 페이지 하단에는 정장 차림 안내자가 표시됩니다.

### Firebase 설정 주의

기존 `js/config.js`의 Firebase 프로젝트 값은 유지하고 `craftyStatusUrl`만 추가/수정하세요. 새 `database.rules.json`을 적용하기 전에 현재 Rules를 백업하세요. 특히 관리자 UID 치환을 빠뜨리면 관리자 기능이 작동하지 않습니다.


## 커뮤니티 이용 안내

커뮤니티 메뉴를 누르면 메인 페이지 위에 별도의 커뮤니티 허브가 열립니다. 허브 안에서 외교 광장 채팅, 친구 관리, 음성채팅을 한 화면에서 이용하고, 오른쪽 위 **메인으로 돌아가기**로 나올 수 있어요.

- 채팅 메시지 수정·삭제는 로그인한 작성자 본인만 가능해요. 서버장 UID를 `js/config.js`의 `adminUid`에 등록하면 서버장도 관리할 수 있습니다.
- 수정·삭제 기능을 사용하려면 아래의 최신 `database.rules.json` 규칙을 Firebase Realtime Database 규칙 탭에 다시 적용해야 해요. 기존 규칙을 백업한 뒤 교체해 주세요.
- 예전에 작성된 메시지 중 `uid`가 저장되지 않은 메시지는 작성자 확인이 불가능해서 일반 계정으로 수정·삭제할 수 없어요.
- Firebase 연결 전 로컬 모드에서는 메시지가 이 브라우저에만 저장되므로, 계정 기반 수정·삭제는 사용할 수 없습니다.

## Lithium 설정 파일 교체 방법

1. Minecraft를 완전히 종료해 주세요.
2. 기존 파일을 백업해 주세요.
3. 운영진이 별도로 전달한 Lithium 설정 파일을 `.minecraft/config` 폴더에 복사해 주세요.
4. 같은 이름의 기존 설정 파일이 있으면 교체(덮어쓰기)해 주세요.
5. Minecraft를 다시 실행하면 새 설정이 적용됩니다.

**중요:** 이번 ZIP에는 Lithium 설정 파일 자체가 포함되어 있지 않습니다. 따라서 교체할 파일은 ASGARD 운영진이 별도로 제공한 파일이어야 해요. 파일 이름이나 확장자가 다르면 임의로 이름을 바꾸지 말고 먼저 확인해 주세요.
