# E2E 테스트 실행 안내

## 실행 환경

- 기존 `npm test`는 Node 단위·API 테스트, Playwright는 브라우저 회귀 검사입니다.
- `npm run dev`로 로컬 3000 포트를 실행한 뒤 테스트합니다. 프로덕션 동작을 검사하려면 `npm run build` 후 `npm run start -- --port 3030`을 사용합니다.
- 기본 주소는 `http://localhost:3000`입니다. PowerShell에서 `$env:E2E_BASE_URL='http://localhost:3030'`으로 변경할 수 있습니다.
- 설정에서 localhost/loopback 주소만 허용합니다. 운영 사이트를 테스트 대상으로 지정하지 않습니다.
- 브라우저가 없다면 `npx playwright install`을 먼저 실행합니다.
- 실제 공개 시공사례를 검사하려면 기존 로컬 읽기 전용 AWS 설정 및 유효한 로그인 세션이 필요합니다. 비밀값을 테스트 파일에 넣지 않습니다.

## 명령어

| 명령                           | 범위                                             |
| ------------------------------ | ------------------------------------------------ |
| `npm run test:e2e:smoke`       | 공개 페이지 12개 × 브라우저·모바일 에뮬레이션    |
| `npm run test:e2e:core`        | 탐색·Hero·서비스·시공사례·문의·인증 경계·보안    |
| `npm run test:e2e:responsive`  | Chromium 세부 해상도와 줄바꿈                    |
| `npm run test:e2e:a11y`        | axe WCAG 2.2 AA 자동 검사                        |
| `npm run test:e2e:visual`      | 승인 기준이 있으면 비교, 없으면 검토 후보만 저장 |
| `npm run test:e2e:performance` | 로컬 성능·리소스 관찰 자료                       |
| `npm run test:e2e`             | 전체 종합 검사                                   |
| `npm run test:e2e:report`      | 마지막 HTML 보고서 열기                          |

실행 모습을 보려면 명령 끝에 `-- --headed`를 붙입니다. 실패 재시도는 기본 0회이며, 실패 화면과 trace를 보존합니다. 현재 확인된 접근성 문제로 전체 검사에 실패가 남아 있는 것이 정상적인 현황입니다. assertion이나 snapshot을 통과시키기 위해 임의 변경하지 않습니다.

## 안전 경계

- 모든 테스트는 `e2e/helpers/safe-test.ts`의 fixture를 사용합니다.
- 외부 브라우저 HTTP 요청은 빈 모의 응답으로 차단합니다. GA/GTM/Google Ads/네이버 스크립트 및 전송도 포함됩니다.
- 네이버 전환 함수는 init script로 모의 구현합니다. Google 이벤트는 로컬 dataLayer 호출을 검사합니다.
- 브라우저의 POST/PUT/PATCH/DELETE는 명시적 테스트 mock이 없으면 차단하고 테스트를 실패시킵니다.
- 실제 Cognito 로그인·로그아웃과 동영상 전송도 기본 차단합니다.
- Playwright APIRequestContext는 브라우저 route의 영향을 받지 않습니다. 테스트에서 사용한 것은 GET 읽기뿐입니다. 여기에 쓰기 메서드를 추가하지 않습니다.
- Next 서버의 AWS 조회는 브라우저 route로 가로챌 수 없습니다. 공개 데이터만 읽으며 서버 측 장애·빈 데이터·삭제 데이터는 기존 모의 Node 테스트로 검증합니다.
- 성공 이미지·폰트는 worker 내 메모리에서 재사용합니다. 병렬 worker는 1개입니다. 이 캐시는 운영 CDN 캐시 성능을 검증하는 장치가 아닙니다.

## 구성과 판정 범위

- Chromium: 전체 상세 검사. Firefox/WebKit: 주요 기능. Android/iPhone: 모바일 핵심 기능 에뮬레이션.
- `example.spec.ts`는 설치 시 생성된 playwright.dev 외부 사이트 예제입니다. 파일을 보존하되 서비스 회귀 검사에서는 제외했습니다.
- 반응형: 요청한 16개 너비 외에 CSS에서 발견한 640/768/960/1024/1200/1280/1440/1600/1920 경계 전후를 포함한 26개 너비입니다.
- 페이지 전체 overflow와 한글 단어 분할을 자동 판정합니다. 의도된 갤러리 트랙은 가로 스크롤 자체를 오류로 취급하지 않습니다.
- 720×450은 1440×900의 200% 확대 시 CSS 레이아웃 공간을 근사한 것입니다. 실제 브라우저 확대·OS 배율 테스트와 구분합니다.
- 시각 후보는 승인된 baseline이 아닙니다. `--update-snapshots`로 일괄 승인하지 않습니다. 사용자 검토 후 승인 이미지를 `testInfo.snapshotPath` 위치에 별도로 추가해야 실제 비교가 실행됩니다.
- axe 결과는 자동 판정입니다. 수동 스크린리더, 터치, 대비 판단 불가 항목(incomplete), 전체 디자인 검토는 별도입니다.
- 로컬 timing/transferSize는 가로채기·캐시의 영향을 받습니다. 실제 Amplify 요금, CDN 적중률, 현장 모바일 속도나 Core Web Vitals로 해석하지 않습니다.

## 테스트 결과

`playwright-report/`, `test-results/`, `.local/`은 Git·린트 검사 대상에서 제외됩니다. 새 테스트와 설정은 ESLint, TypeScript, Prettier에 포함됩니다.

최종 JSON 보고서에서 Markdown 요약을 재생성하려면 `node scripts/summarize-e2e.mjs`를 실행합니다. 발견된 문제를 수정한 뒤에는 관련 기능 테스트부터 재실행하고, 검토가 끝난 후 전체 검사를 수행합니다.
