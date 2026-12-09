# 강사카드 및 개인정보 동의서 수집 웹앱

선생님은 웹에서 정보 입력 → 동의·서명만 하고, 담당자는 관리자 화면에서 원본 양식 모양의 PDF로 출력합니다.

```
[GitHub Pages]  index.html (입력·서명)  /  admin.html (목록·PDF 출력)
       │  POST (JSON)
[Google Apps Script]  apps-script/Code.gs
       │
[구글 스프레드시트]  시트 「응답」(입력값) + 시트 「서명」(서명 이미지)
```

| 파일 | 역할 |
|---|---|
| `index.html` | 선생님 입력 화면 (1. 강사 정보 → 2. 동의·서명 → 3. 완료, 본인 PDF 저장 가능) |
| `admin.html` | 관리자 화면 (비밀번호 확인, 강좌별 목록, 선택 PDF 출력, 삭제) |
| `card.js` | 강사카드 A4 양식 렌더링 (1쪽 카드 + 1쪽 동의 내용) |
| `config.js` | **API 주소·강좌명 설정 (여기만 수정)** |
| `apps-script/Code.gs` | 스프레드시트에 붙일 서버 코드 |

## 설치 (처음 1회, 약 10분)

### 1. 스프레드시트 + Apps Script
1. 구글 드라이브에서 새 스프레드시트를 만든다 (예: `강사카드_2026`).
2. 메뉴 **확장 프로그램 > Apps Script** → 기본 코드를 지우고 `apps-script/Code.gs` 내용을 붙여 넣고 저장.
3. 왼쪽 **프로젝트 설정(톱니)** > **스크립트 속성 추가**: 속성 `ADMIN_KEY`, 값 = 관리자 비밀번호.
4. 편집기 위쪽 함수 목록에서 `setup` 선택 → **실행** → 권한 승인. 시트에 「응답」「서명」 탭이 생긴다.
5. **배포 > 새 배포** → 유형 **웹 앱**, 실행 사용자 **나**, 액세스 권한 **모든 사용자** → 배포 → 웹 앱 URL(`…/exec`) 복사.

### 2. config.js 수정
```js
API_URL: 'https://script.google.com/macros/s/……/exec',
COURSES: ['2026 일반고 교육과정 운영 성과 공유회 및 담당자 배움자리'],
```
- 강좌가 여러 개면 배열에 추가. 링크 끝에 `?c=0`, `?c=1` 을 붙이면 해당 강좌로 고정된다.

### 3. GitHub Pages 게시
1. GitHub에서 새 저장소 생성 (예: `instructor-card`).
2. 이 폴더 파일을 모두 올린다 (`apps-script` 폴더는 올려도 무방, 비밀번호 없음).
3. 저장소 **Settings > Pages** → Branch `main`, 폴더 `/ (root)` → Save.
4. 1~2분 뒤 주소 확인:
   - 선생님 안내용: `https://<계정>.github.io/instructor-card/`
   - 관리자용: `https://<계정>.github.io/instructor-card/admin.html`

> 현재 게시 위치: `cnehighsupport/SSAM` 저장소의 `instructor-card/` 폴더
> - 선생님용: https://cnehighsupport.github.io/SSAM/instructor-card/
> - 관리자용: https://cnehighsupport.github.io/SSAM/instructor-card/admin.html

## PDF 출력
admin.html → 비밀번호 → 강사 선택 → **선택 PDF 출력** → 인쇄 창에서 **PDF로 저장**, 용지 A4, 여백 없음, 배경 그래픽 체크.
- 1명 선택 시 파일명 `강사카드_성명`, 여러 명 선택 시 한 파일에 1인 2쪽씩 이어서 출력.

## 유의 사항
- **Code.gs를 고친 뒤에는** 배포 > 배포 관리 > 연필 > 버전 「새 버전」으로 다시 배포해야 반영된다 (URL은 그대로).
- 개인정보(생년월일·계좌번호)는 스프레드시트에만 저장되고 GitHub에는 남지 않는다. 스프레드시트 공유 범위는 담당자만으로 제한하고, 지급·정산이 끝나면 관리자 화면의 삭제 또는 시트 행 삭제로 파기한다.
- 관리자 비밀번호는 스크립트 속성에만 있다. 바꾸려면 `ADMIN_KEY` 값만 수정 (재배포 불필요).
- 직장 Google Workspace 계정에서 액세스 권한 「모든 사용자」가 막혀 있으면, 해당 도메인 밖 선생님은 제출할 수 없다. 이때는 「모든 사용자」를 쓸 수 있는 계정으로 스프레드시트를 만든다.
- 서명은 PNG 이미지로 「서명」 시트에 저장된다 (긴 경우 여러 칸으로 나눠 저장).
