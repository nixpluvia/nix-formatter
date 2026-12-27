# nix-formatter

CSS 속성 순서와 줄바꿈을 정리하고, 선택한 코드를 region 주석으로 감쌀 수 있는 VS Code 확장입니다. 모든 변환은 로컬에서 실행됩니다.

## CSS 변수 탐색

VS Code에서 프로젝트 폴더를 열고 CSS 속성 값에 `--`를 입력하면 변수 목록을 표시합니다. 선택한 변수는 `var(--이름)`으로 삽입합니다. `var(` 안에서도 사용할 수 있습니다. 변수 위에 마우스를 올리면 선언 값과 선택자, 파일과 줄 번호가 표시됩니다. F12 또는 Cmd/Ctrl + 클릭으로 선언으로 이동합니다.

같은 작업 영역 폴더의 CSS 파일을 검색하며 build, node_modules, coverage, .git, .vite, out 폴더와 .min.css 파일은 제외합니다. 여러 선언이 있으면 모두 표시합니다. 실제 브라우저의 상속 및 미디어 조건에 따른 최종 계산값은 개발자 도구에서 확인하세요.

### 호버 간소화

호버와 자동완성 설명에서 HEX, RGB, HSL, CSS 색상명은 색상 견본과 함께 표시됩니다. 변수 별칭은 선언 값이 하나로 일치할 때만 따라갑니다.

기본 CSS 속성 문서와 MDN 링크를 숨기려면 프로젝트의 `.vscode/settings.json`에 아래 설정을 추가하세요. CSS 파일 전체에 적용되며 두 항목을 삭제하면 사용자 설정을 따릅니다.

```json
{
  "css.hover.documentation": false,
  "css.hover.references": false
}
```

### 변수 검색에서 빌드 결과물 제외하기

VS Code에서 연 폴더의 최상위에 `.nixformatterignore` 파일을 만드세요. 예를 들어 다음 규칙은 프로젝트 루트의 합본 폴더, 모든 깊이의 generated 폴더, 이름이 .bundle.css로 끝나는 파일을 제외합니다.

```gitignore
/public/css/combined/
generated/
*.bundle.css
!source.bundle.css
```

경로는 Windows에서도 `/`로 구분합니다. `#`은 주석이고 `!`는 앞선 사용자 규칙의 예외입니다. `dist`는 기본 검색 대상입니다. 루트의 dist만 제외하려면 `/dist/`를, 모든 깊이의 dist를 제외하려면 `dist/`를 추가하세요.

파일을 저장하거나 삭제하면 폴더별로 규칙을 다시 읽습니다. 제외한 CSS는 열려 있어도 이 확장의 자동완성, 호버, F12에 선언을 제공하지 않습니다. 서식 지정과 Git 추적에는 영향을 주지 않습니다. 기존 `.gitignore`는 읽지 않습니다.

## 빠른 시작

CSS 파일에서 `Ctrl+Shift+P`를 누르고 `nix-formatter`를 검색해 명령을 선택하세요. 정렬, 줄 전환, 그룹 정리는 문서 전체에 적용됩니다.

예를 들어 다음 코드에 **속성 순서 정렬**과 **한 줄 / 여러 줄 전환**을 차례로 실행해 보세요.

```css
.menu {color: red; display: flex; position: relative;}
```

```css
.menu {
  position: relative;
  display: flex;
  color: red;
}
```

기본 CSS 포맷터로 지정하려면 기존 `settings.json`의 CSS 설정에 아래 항목을 추가하세요.

```json
{
  "[css]": {
    "editor.defaultFormatter": "nixpluvia.nix-formatter"
  }
}
```

## 단축키 (Windows)

Ctrl+Shift+P에서 ‘nix-formatter: 단축키 설정 열기’를 실행하면 키를 변경할 수 있습니다.
CSS 편집기에서 Ctrl+Alt+J를 누른 뒤 Alt를 놓고 Ctrl을 누른 채 다음 키를 누릅니다. 보조키는 단독으로 사용합니다.

| 두 번째 키 | 보조키 | 명령 |
| --- | --- | --- |
| Ctrl+Q | Alt+Shift+F4 | 전체 주석 틀 삽입 |
| Ctrl+W | Alt+Shift+F8 | 분류그룹 삽입 |
| Ctrl+E | Alt+Shift+F9 | interaction 삽입 |
| Ctrl+R | Alt+Shift+F10 | media 삽입 |
| Ctrl+A | Alt+Shift+F1 | 속성 순서 정렬 |
| Ctrl+S | Alt+Shift+F2 | 한 줄 / 여러 줄 전환 |
| Ctrl+D | Alt+Shift+F3 | 주석 그룹 정리 |
| Ctrl+Z | Alt+Shift+F6 | region 시작 삽입 |
| Ctrl+X | Alt+Shift+F5 | 선택 영역을 region으로 감싸기 |
| Ctrl+C | Alt+Shift+F7 | region 종료 삽입 |

Shift+Alt+F로 문서 서식을 지정할 때 nix-formatter를 선택합니다. 기존 Team CSS Formatter를 사용했다면 이전 확장을 비활성화하고 teamCss.propertyOrder 설정을 nixFormatter.propertyOrder로 옮겨 주세요.

전체 틀에 layout > footer > 관련 사이트를 입력하면 마지막 항목인 관련 사이트를 지역 이름으로 사용합니다. 선택 감싸기 외에는 현재 줄이 비어 있으면 그 자리에, 내용이 있으면 그 위에 삽입합니다.

region이 없는 분류는 @분류그룹 : 주석 다음부터 다음 분류 주석 직전 또는 블록 끝까지 정리합니다. 문서 최상위의 마지막 분류는 파일 끝까지 적용합니다.

서식 지정은 들여쓰기, 콜론 공백, 중괄호 간격, 마지막 세미콜론을 정리합니다. 혼합 문서에서 전환하면 먼저 한 줄로 통일합니다. 중첩 블록과 값 내부의 줄바꿈은 유지합니다.

기본 정렬은 위치, 레이아웃, 크기, 여백, 배경, 테두리, 글자, 효과 순입니다. settings.json에서 `"nixFormatter.propertyOrder": ["display", "position"]`처럼 우선순위를 지정합니다. 주석과 all 속성을 경계로 정렬합니다.

그룹 정리는 같은 깊이의 /* #region 이름 */ 과 /* #endregion 이름 */ 사이에서 일반 규칙, 상태 규칙, @media 순으로 배치합니다. :hover, :focus-visible, .is-*, .has-*, .active, 일부 aria 속성, data-state 등을 감지합니다. 선택자 목록 중 하나라도 해당하면 규칙 전체가 이동합니다. 일반 주석은 뒤의 규칙과 함께 이동합니다. 중첩 region은 안쪽만 정리하고 다른 종류의 at-rule이 섞인 그룹은 건너뜁니다.

정렬과 그룹 이동은 CSS 적용 결과를 바꿀 수 있습니다. 변경 내역을 확인하세요. 저장 시 이 두 명령을 자동 실행하지 않습니다.

이전 버전에서 이전할 때는 기존 확장을 비활성화하고 기본 포맷터 ID를 `nixpluvia.nix-formatter`로 변경하세요.

## 로컬 개발 및 설치

Node.js 24와 npm을 설치한 뒤 프로젝트 루트에서 실행합니다.

```sh
npm ci
npm test
npm run package
```

`npm run package`는 확장을 빌드하고 프로젝트 루트에 `nix-formatter-<버전>.vsix`를 생성합니다. VS Code 명령 팔레트에서 `Extensions: Install from VSIX...`를 실행해 생성된 파일을 선택하세요.

번들만 다시 만들려면 `npm run build`를 실행합니다. 의존성 버전을 고정하는 `package-lock.json`은 Git에 포함하고, `node_modules/`, `dist/`, `*.vsix`는 제외합니다.
