/* ASGARD 사이트 설정
 * 이 파일만 수정하면 지도와 실시간 채팅을 연결할 수 있어요. (README 참고) */
window.ASGARD_CONFIG = {
  // 실시간 지도 주소 (BlueMap, Dynmap 등). 비워 두면 "준비 중" 안내가 보여요.
  // 예: "https://map.example.com"
  mapUrl: "",

  // 모드팩 다운로드 주소 (관리자 메뉴에서 Firebase로 변경할 수 있어요).
  modpackUrl: "https://drive.google.com/drive/folders/1MqHJhi0W1pWsF3ScRxhEZcfSEPRC_nMD?usp=sharing",

  // 공식 트레일러 YouTube 주소. 비워 두면 COMING SOON 화면이 표시돼요.
  trailerUrl: "",

  // 실시간 채팅(Firebase Realtime Database) 설정.
  // YOUR_ 로 시작하는 값이 남아 있으면 채팅은 "이 기기 전용 모드"로 동작해요.
  firebase: {
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_PROJECT.firebaseapp.com",
    databaseURL: "https://YOUR_PROJECT-default-rtdb.firebaseio.com",
    projectId: "YOUR_PROJECT",
    appId: "YOUR_APP_ID"
  }
};
