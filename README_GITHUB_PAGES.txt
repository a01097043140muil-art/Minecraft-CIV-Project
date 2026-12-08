[GitHub Pages 업로드 방법 - 1분 완성]

1. 이 ZIP 파일의 압축을 풉니다.
2. 압축을 푼 폴더 안의 모든 파일(index.html, 404.html, .nojekyll, assets 폴더, src 폴더)을
   GitHub 저장소(Repository) 최상위(root)에 그대로 업로드합니다.
   ※ 주의: 바깥 폴더가 아니라 'index.html'과 '.nojekyll'이 저장소 맨 위에 있어야 합니다!
3. GitHub 저장소 -> Settings -> Pages 에서
   Source: Deploy from a branch / Branch: main / Folder: /(root) 선택 후 Save 합니다.
4. (Google 로그인 필수 설정)
   Firebase Console -> Authentication -> Settings -> 승인된 도메인(Authorized domains)에
   본인의 GitHub Pages 주소(예: 아이디.github.io)를 추가해 주세요!
