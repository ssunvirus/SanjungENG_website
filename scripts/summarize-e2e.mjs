import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, cpSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const report = JSON.parse(readFileSync("test-results/results.json", "utf8"));
const cases = [];
function visit(suite, target = cases) {
  for (const spec of suite.specs || [])
    for (const test of spec.tests || [])
      target.push({
        file: spec.file,
        title: spec.title,
        project: test.projectName,
        status: test.status,
        results: test.results,
      });
  for (const child of suite.suites || []) visit(child, target);
}
visit(report);
const followup = [];
const followupReport = existsSync(".local/phone-followup-results.json")
  ? JSON.parse(readFileSync(".local/phone-followup-results.json", "utf8"))
  : null;
if (followupReport) visit(followupReport, followup);
const homeFollowupReport = existsSync(".local/home-followup-results.json")
  ? JSON.parse(readFileSync(".local/home-followup-results.json", "utf8"))
  : null;
if (homeFollowupReport) visit(homeFollowupReport, followup);
const latestMap = new Map(cases.map((c) => [`${c.project}|${c.title}`, c]));
for (const c of followup) latestMap.set(`${c.project}|${c.title}`, c);
const latest = [...latestMap.values()];
const latestSummary = {
  total: latest.length,
  passed: latest.filter((c) => c.status === "expected").length,
  failed: latest.filter((c) => c.status === "unexpected").length,
};
function attachment(item) {
  if (item.body) return JSON.parse(Buffer.from(item.body, "base64").toString());
  return JSON.parse(readFileSync(item.path, "utf8"));
}
const a11y = [],
  details = [],
  seo = [],
  safety = [],
  resources = [];
for (const c of cases)
  for (const result of c.results || [])
    for (const item of result.attachments || []) {
      if (item.name === "axe-results")
        for (const row of attachment(item))
          for (const violation of row.violations)
            a11y.push({
              page: c.title.split(": WCAG")[0],
              width: row.width,
              rule: violation.id,
              impact: violation.impact,
              nodes: violation.nodes,
            });
      if (item.name === "live-project-detail-inventory") details.push(...attachment(item));
      if (item.name === "seo-inventory") seo.push(attachment(item));
      if (item.name === "network-safety-and-runtime") safety.push(attachment(item));
      if (item.name === "image-inventory") resources.push({ title: c.title, ...attachment(item) });
    }
const summary = {
  total: cases.length,
  passed: cases.filter((c) => c.status === "expected").length,
  failed: cases.filter((c) => c.status === "unexpected").length,
  skipped: cases.filter((c) => c.status === "skipped").length,
  flaky: cases.filter((c) => c.status === "flaky").length,
  durationSeconds: Math.round(report.stats.duration / 1000),
};
const browserRows = [...new Set(latest.map((c) => c.project))]
  .map((p) => {
    const rows = latest.filter((c) => c.project === p);
    return `| ${p} | ${rows.length} | ${rows.filter((c) => c.status === "expected").length} | ${rows.filter((c) => c.status === "unexpected").length} |`;
  })
  .join("\n");
const groupRows = [...new Set(latest.map((c) => path.basename(c.file)))]
  .map((file) => {
    const rows = latest.filter((c) => path.basename(c.file) === file);
    return `| ${file} | ${rows.length} | ${rows.filter((c) => c.status === "expected").length} | ${rows.filter((c) => c.status === "unexpected").length} |`;
  })
  .join("\n");
const ruleRows = [...new Set(a11y.map((a) => a.rule))]
  .map((rule) => {
    const rows = a11y.filter((a) => a.rule === rule);
    return `| ${rule} | ${new Set(rows.map((r) => r.page)).size} | ${rows.reduce((n, r) => n + r.nodes.length, 0)} |`;
  })
  .join("\n");
const failures = latest
  .filter((c) => c.status !== "expected")
  .map(
    (c) =>
      `- **${c.project} / ${c.title}**: ${c.results
        .flatMap((r) => r.errors || [])
        .map((e) => (e.message || "").replace(/\u001b\[[0-9;]*m/g, "").split("\n")[0])
        .join("; ")}`,
  )
  .join("\n");
const history = existsSync(".local/history-visual-results.json")
  ? JSON.parse(readFileSync(".local/history-visual-results.json", "utf8"))
  : [];
const resourceSizes = new Map();
for (const entry of safety.flatMap((item) => item.resources || []))
  resourceSizes.set(entry.url, entry.bytes);
const largestResources = [...resourceSizes]
  .sort((a, b) => b[1] - a[1])
  .slice(0, 10)
  .map(([url, bytes]) => `| ${new URL(url).pathname} | ${Math.round(bytes / 1024)} KiB |`)
  .join("\n");
const data = {
  summary,
  latestSummary,
  cases,
  followup,
  a11y,
  details,
  seo,
  safety,
  resources,
  history,
};
if (existsSync(".local/phone-followup-report"))
  cpSync(".local/phone-followup-report", "playwright-report/followup", { recursive: true });
if (existsSync(".local/home-followup-report"))
  cpSync(".local/home-followup-report", "playwright-report/home-followup", { recursive: true });
writeFileSync(
  "playwright-report/summary.html",
  `<!doctype html><html lang="ko"><meta charset="utf-8"><title>산정 E2E 종합 결과</title><style>body{font:18px/1.7 sans-serif;max-width:900px;margin:40px auto;padding:24px;color:#102d4a}a{color:#006eb8}td,th{padding:10px;border:1px solid #ccc}table{border-collapse:collapse}</style><h1>종합 E2E·회귀 검사</h1><p>최근 확인: 고유 ${latestSummary.total}개 중 ${latestSummary.passed} 성공 / ${latestSummary.failed} 실패.</p><p>본 실행 원본 ${summary.total}개: ${summary.passed} 성공 / ${summary.failed} 실패. 테스트 도구 보정 후 ${followup.length}개 재검사: ${followup.filter((c) => c.status === "expected").length} 성공. 원본 실패를 숨기거나 삭제하지 않았습니다.</p><p>현재 남은 실패는 상세 보고서와 함께 확인하세요. 시각 후보는 승인된 기준이 아닙니다.</p><ul><li><a href="index.html">본 실행 Playwright 원본 보고서</a></li><li><a href="followup/index.html">전화·WebKit blob 처리 보정 후 재검사</a></li><li><a href="home-followup/index.html">Hero live reduced-motion follow-up</a></li><li><a href="history/index.html">과거 커밋 비교 후보</a></li></ul><h2>우선 검토</h2><ol><li>명도 대비</li><li>표시 문구와 접근 가능한 이름 일치</li><li>스크롤 영역 키보드 접근</li><li>설명 목록 HTML 구조</li></ol><p>실제 Cognito/관리자 쓰기, 영상 재생, 실기기·스크린리더·생산 환경 성능 등 미검증 범위는 Markdown 보고서에 명시했습니다.</p></html>`,
);
mkdirSync("playwright-report/history", { recursive: true });
for (const item of history)
  if (item.file && existsSync(item.file))
    copyFileSync(item.file, `playwright-report/history/${path.basename(item.file)}`);
const historyGroups = [...new Set(history.map((item) => `${item.route}|${item.width}`))];
writeFileSync(
  "playwright-report/history/index.html",
  `<!doctype html><html lang="ko"><meta charset="utf-8"><title>과거 커밋 시각 검토 후보</title><style>body{font:16px sans-serif;margin:24px;color:#102d4a}section{display:flex;gap:16px;align-items:flex-start}figure{margin:0;flex:1;min-width:0}img{width:100%;height:auto;border:1px solid #ddd}figcaption{padding:12px 0}</style><h1>과거 커밋 / 현재 화면 검토 후보</h1><p>승인된 기준 이미지가 아닙니다. 데이터·실행 모드·의존성 차이를 종합 보고서와 함께 검토하세요.</p>${historyGroups
    .map(
      (key) =>
        `<h2>${key}</h2><section>${history
          .filter((item) => `${item.route}|${item.width}` === key)
          .map(
            (item) =>
              `<figure><figcaption>${item.revision} · ${item.status || "capture failed"}</figcaption>${item.file ? `<img loading="lazy" src="${path.basename(item.file)}" alt="${item.revision} ${item.route} ${item.width}">` : "캡처 실패"}</figure>`,
          )
          .join("")}</section>`,
    )
    .join("")}</html>`,
);
writeFileSync(".local/e2e-analysis.json", JSON.stringify(data, null, 2));
const markdown = `# 산정엔지니어링 종합 E2E·회귀 검사 결과

검사일: 2026-12-03 (Asia/Seoul). 대상: 로컬 현재 작업 상태, 프로덕션 빌드 서버 localhost:3030. 운영 기능 코드·디자인은 이번 작업에서 수정하지 않았습니다. 발견한 실패를 유지했습니다.

## 전체 결과

| 항목 | 결과 |
| --- | --- |
| 공개 고정 페이지 | 12개 |
| 사이트맵 시공사례 상세 | ${new Set(details.map((d) => d.path)).size}개: 실제 AWS 읽기 전용 |
| 고유 테스트의 최근 확인 상태 | ${latestSummary.total}개 중 성공 ${latestSummary.passed} / 실패 ${latestSummary.failed} |
| 본 전체 실행 원본 | ${summary.total}개: 성공 ${summary.passed} / 실패 ${summary.failed} / skip ${summary.skipped} / flaky ${summary.flaky} |
| 도구 보정 후 별도 재검사 | ${followup.length}개: 성공 ${followup.filter((c) => c.status === "expected").length} / 실패 ${followup.filter((c) => c.status === "unexpected").length} |
| 본 실행 / 재검사 시간 | ${summary.durationSeconds}초 / ${followupReport ? Math.round((followupReport.stats.duration + (homeFollowupReport?.stats.duration || 0)) / 1000) : 0}초 |
| 자동 재시도 | 0회 |
| 화면 너비 | 26개: 320~2560px, 요청 범위 및 실제 CSS 경계값 포함 |
| 시각 비교 | 승인 baseline 없음. 후보 8개 저장이며 시각 회귀 통과로 해석하지 않음 |

테스트 작성 중 발견한 선택자·정리 처리 오류는 사이트 버그와 분리해 수정했습니다. 위 수치는 최종 실행이며 초기 탐색 실행은 포함하지 않습니다. Chromium 사전 전체 검사는 83개 중 69 성공·14 실패였으며, 그중 회사소개에 존재하지 않는 본문 CTA와 robots.txt에 반드시 /admin이 있어야 한다는 테스트 가정을 실제 소스 구조에 맞게 바로잡았습니다. 관리자 검색 제외는 noindex와 사이트맵 비노출을 검사합니다. 실제 접근성 실패는 완화하지 않았습니다.

본 실행에서 테스트 도구 계층의 문제가 7건 있었습니다. 전화 앱 실행 방지 listener가 추적을 먼저 막은 3건, WebKit blob URL을 HTTP 캐시에 넘긴 1건, Firefox 데스크톱의 Touch 생성자 부재 1건, iPhone의 클릭이 키보드 포커스를 주지 않는 동작 1건, WebKit 가상 시계/미디어 이벤트 동기화 차이 1건입니다. document 대신 window의 마지막 버블링 단계에서 전화 앱 실행을 막고, 실제 인터랙션으로 hydration을 확인했으며, blob URL은 HTTP fetch 대상에서 제외했습니다. 합성 DOM touch 이벤트를 사용하고 Escape 전에 키보드 포커스를 지정했습니다. WebKit 자동재생은 실제 7초 경과 후 슬라이드가 바뀌는 것을 별도 확인했으며, 가상 시계 대신 실제 시간으로 정지·재개와 reduced-motion 변경을 검증하도록 했습니다. 다른 엔진은 media change 전달을 확인한 뒤 가상 시간을 진행합니다. 기대 기능의 assertion을 없애거나 낮추지 않았고 Google 전화 이벤트 1회 확인도 추가했습니다. 관련 23개를 재검사하고, 실시간 reduced-motion 변경 assertion을 포함한 Hero 5개를 추가 확인했습니다. 위 '최근 확인'은 해당 결과를 반영한 고유 테스트 상태이며 본 실행 원본은 변경하지 않았습니다. 자동 재시도가 아닌 테스트 코드 보정 후 수동 재실행입니다. 본 실행 HTML·followup HTML·home-followup HTML을 함께 보존합니다.

### 브라우저별

| 환경 | 실행 | 성공 | 실패 |
| --- | --- | --- | --- |
${browserRows}

Android/iPhone은 엔진·기기 프리셋 에뮬레이션이며 실제 Android/iOS 기기 검증이 아닙니다. WebKit은 실제 iPhone Safari 자체가 아닙니다.

### 최종 기본 검사

이번 세션의 확인 결과이며, 원본 로그는 .local 아래에 있습니다.

| 명령 | 결과 | 로그 |
| --- | --- | --- |
| npm run lint | 통과 | e2e-lint-final.log |
| npx tsc --noEmit | 통과 | e2e-types-final.log |
| npm run format:check | 통과 | e2e-format-final.log |
| npm test | 167개 통과 | e2e-node-final.log |
| npm run build | 통과 | e2e-build-final.log |
| Playwright 본 실행·재검사 | 위 수치 참조, 접근성 실패 유지 | e2e-final.log / e2e-followup.log / e2e-home-followup.log |

### 기능별

| 파일 | 실행 | 성공 | 실패 |
| --- | --- | --- | --- |
${groupRows}

## 검증한 사용자 흐름

- 공개 12개 페이지 응답·본문·푸터, 404/noindex, 잘못된 쿼리, 기존 URL 리다이렉트.
- PC 호버 메뉴, 모바일 열기/닫기·Escape, 링크 Enter 조작, 뒤로/앞으로·새로고침, 섹션 이동·대상 ID, FAQ 열기/닫기, 작업 절차 카드 이동.
- 단일 Hero·고객사 영역, 인디케이터·앞뒤 버튼·화면 변경 상태 유지, 자동재생 정지/재개, reduced-motion, 합성 touch gesture.
- 실제 AWS 공개 목록 필터·상세·사진/설명 존재·목록 복귀, 전체 사이트맵 상세 구조 및 기존 시공사례 URL canonical 호환.
- PC/모바일/상세 문의의 정상·지연·실패·필수 동의·필드 보존/초기화·중복 전송 억제, 네트워크 중단·잘못된 JSON·400/401/403/429/500/503 모의 응답.
- 첨부 선택·제거·금지 확장자·대용량 준비 실패 및 모의 저장소 업로드 성공. 실제 전송은 없음.
- 성공 시 Google generate_lead/Ads conversion·네이버 lead 각각 1회, 실패 시 네이버 전환 없음, 전화 클릭 네이버 custom001 1회. 실제 외부 전송 차단.
- 비로그인 관리자 리다이렉트, 만료 안내, 관리자 GET 401/no-store, 관리자 분석 스크립트 비노출, 보안 응답 헤더.
- 한글 단어 분할·문서 전체 overflow, 실제 이미지 decode·HTTP 오류, 링크 인벤토리 및 PDF 시그니처, 메타데이터·구조화 데이터·사이트맵 응답.

## 발견된 문제

### 자동 접근성 위반 집계

중복되는 UI의 문제는 원인별로 묶었습니다. 아래 노드 수는 페이지·화면별 관찰 합계이며 고유 컴포넌트 수가 아닙니다. 전체 selector·HTML·실제 대비 수치는 HTML 보고서의 axe-results 첨부와 .local/e2e-analysis.json에 보존됩니다.

| 규칙 | 영향 페이지 수 | 관찰 노드 수 |
| --- | --- | --- |
${ruleRows}

### A11Y-01 — 브랜드 색상과 보조 설명의 명도 대비

- 심각도 **High**, 우선순위 P1. 페이지/화면: axe-results의 color-contrast 대상, Chromium 390/1440px.
- 재현: npm run test:e2e:a11y. 기대: 일반 텍스트 4.5:1, 큰 텍스트 3:1 이상. 실제 예: #00ADDB 위 흰색은 2.62:1, 고객사 제목 하늘색 글자는 배경 대비 약 2.42:1.
- 관련 소스: src/components/home/Hero.tsx, src/components/shared/SectionNavigation.tsx, src/components/home/Customers.tsx, src/components/estimate/EstimateFileUpload.tsx 등. 상세 위치는 아래 소스 근거 참조.
- 원인: 브랜드색/투명도 조합을 텍스트 대비 기준과 별도로 사용. 영향: 저시력·고령 사용자와 야외 모바일 환경의 가독성 저하.
- 권장: 장식 색은 유지하되 텍스트·버튼 조합을 별도로 검토하고 실제 대비를 재측정. 이번에는 수정하지 않음.
- 증거: 실패 screenshot/trace, axe-results의 failureSummary(전경·배경·글자 크기·측정 대비 포함).

### A11Y-02 — 표시 문구와 접근 가능한 이름 불일치

- 심각도 **Medium**, 우선순위 P1. 페이지/화면: 전체 모바일 TOP 링크 및 일부 냉동기 카드·시공사례 페이지 버튼, Chromium 390/1440px.
- 재현: 모바일 푸터의 “↑ TOP”과 aria-label “페이지 맨 위로 이동” 비교. 기대: 보이는 글자가 접근 가능한 이름에 포함. 실제: TOP이 이름에서 빠짐. 다른 카드·페이지 버튼도 axe-results 확인 필요.
- 관련 소스: src/components/layout/Footer.tsx, src/components/projects/ProjectGallery.tsx, src/components/chiller/Maintenance.tsx. 원인: aria-label이 보이는 문구를 대체함.
- 영향: 음성 명령과 화면 이름 매칭 실패 가능. 권장: 보이는 글자를 포함하는 이름으로 조정하고 한국어 음성 입력으로 수동 검증.
- 증거: label-content-name-mismatch axe node HTML 및 실패 화면.

### A11Y-03 — 스크롤 가능한 로고 영역의 키보드 접근

- 심각도 **Medium**, 우선순위 P2. 페이지: 메인 고객사 영역, Chromium 390/1440px.
- 재현: 고객사 로고 트랙을 키보드로 접근. 기대: 필요한 경우 키보드로 숨겨진 내용을 확인 가능. 실제: axe가 focus 가능한 내용이 없는 스크롤 영역을 탐지.
- 관련 소스: src/components/home/Customers.tsx 및 Customers.module.css. 원인: overflow/자동 이동 트랙의 포커스 설계.
- 영향: 키보드로 전체 로고를 확인하기 어려울 가능성. 권장: 실제 정보 의미와 애니메이션 정지/탐색 요구를 수동 검토한 후 포커스 또는 대체 정적 목록 적용.
- 증거: scrollable-region-focusable 결과. 자동 판정이므로 실제 키보드/스크린리더 확인 후 최종 조치 결정.

### 최종 실패 목록

${failures || "없음"}

접근성 외 최종 실패가 있다면 위 목록 및 trace를 기준으로 별도 분류해야 합니다. 테스트 인프라 가정과 제품 오류를 혼동하지 않습니다.

### A11Y-04 — 패브릭덕트 설명 목록의 HTML 구조

- 심각도 **Medium**, 우선순위 P2. 페이지: /fabric-duct, Chromium 390/1440px.
- 재현: 공기 분배 설계의 “검토 조건 / 검토 내용 / 설계 반영” 목록에 axe 실행.
- 기대: dl의 허용된 묶음 구조 안에서 dt/dd가 연관됨. 실제: div가 추가로 중첩되어 definition-list 및 dlitem 위반 발생.
- 소스: src/components/fabric-duct/AirFlowDesign.tsx:59, :72, :75. 원인: 시각 배치를 위한 추가 div가 설명 목록의 의미 구조를 끊음.
- 영향: 스크린리더가 항목 이름과 설명의 관계를 올바르게 전달하지 못할 가능성. 권장: 적법한 dl/div/dt/dd 구조로 단순화한 후 화면과 접근성 재검사.
- 증거: axe-results의 HTML·target·failureSummary 및 해당 실패 screenshot. 이번 작업에서 수정하지 않음.

### 소스 위치 근거

| 문제 | 관련 위치 |
| --- | --- |
| TOP 표시/접근 이름 | src/components/layout/Footer.tsx:137 |
| 시공사례 페이지 버튼 이름 | src/components/projects/ProjectGallery.tsx:167 |
| 유지보수 카드 이름 | src/components/chiller/Maintenance.tsx:89 |
| 고객사 스크롤 영역 | src/components/home/Customers.tsx:49 |
| 설명 목록 구조 | src/components/fabric-duct/AirFlowDesign.tsx:59 |

정확한 개별 대비 대상은 동일 페이지에도 여러 개가 있으므로 axe-results의 selector와 HTML을 함께 사용해야 합니다.

### PERF-01 — 일부 시공사례 이미지가 수 MB 원본으로 전달됨

- 심각도 **Medium**, 우선순위 P1. 영향: 해당 사진을 사용하는 목록/추천 카드 및 상세 갤러리. 관찰 환경: 본 실행 브라우저들의 실제 로컬 이미지 응답.
- 재현: image/API 요청 응답 크기 확인. 기대: 작은 카드에는 표시 크기에 맞는 파생 이미지 제공 검토. 실제: /api/project-images/ac0fb78a-3037-44af-aab5-d0b14f1049be.jpg가 4,432,477바이트, b1573424-e897-459e-8548-8c42543a8c91.jpg가 4,141,624바이트로 관찰됨.
- 소스: src/components/projects/ProjectCard.tsx:32, src/components/projects/detail/ProjectPhotoGallery.tsx:58, app/api/project-images/[key]/route.ts:19.
- 원인: API 사진은 unoptimized로 원본 전달하며 응답은 private, max-age=60. 영향: 느린 모바일 환경의 다운로드·데이터 사용량 증가 가능, 서버 경유 전송량 증가 가능. 실제 production LCP나 AWS 과금 영향은 이번 검사로 확정하지 않음.
- 권장: 대표 사진용 썸네일·파생 크기와 전달 캐시를 검토하되, 삭제·연결 해제 시 접근 차단 정책도 보존. 이번 작업에서는 변경하지 않음.
- 증거: 각 테스트의 network-safety-and-runtime resources 바이트 기록, 아래 큰 리소스 표 및 .local/e2e-analysis.json. 의도된 원본 갤러리와 작은 카드의 요구를 나누어 검토해야 함.

## 시각 비교와 과거 커밋

두 커밋 110b38f/32fdf3e는 git archive로 .local 아래에 복원했습니다. 현재 작업 디렉터리의 checkout/reset은 하지 않았습니다. 같은 Windows/Chromium·390/1440px에서 메인·냉동기 페이지 후보를 확보했습니다. 결과 ${history.filter((h) => h.status === 200).length}/${history.length} HTTP 200 캡처. 파일: .local/history-visual-results.json 및 history-*.png.

과거는 별도 개발 서버(3031/3032), 현재는 프로덕션(3030)이며 현재 설치된 의존성을 공유했습니다. 과거 lockfile을 별도 설치한 완전한 재현 환경이 아닙니다. AWS는 동일 읽기 전용 원본이지만 과거 로컬 데이터와 현재 데이터 구성, lazy 이미지 시점·자동 슬라이드가 달라질 수 있습니다. 따라서 이 이미지들은 사람의 검토용이며 pixel-level 회귀 통과/실패 판정을 하지 않았습니다. 기준으로 자동 승인하지 않았습니다.

32fdf3e 메인 390px 캡처는 첫 개발 서버 컴파일 중 45초 제한을 초과하여 확보하지 못했습니다. 실패 기록도 유지합니다. 역사 캡처의 폰트 대기는 최대 10초로 제한했으므로 당시 폰트/이미지 로딩 시점 차이까지 동일하다고 보장하지 않습니다. 나머지 후보를 포함해 실제 디자인 승인은 수동 검토 대상입니다.

## 리소스·성능·AWS 비용 관찰

크기가 큰 이미지/폰트 응답 상위 10개(브라우저 가로채기에서 관찰한 바이트 크기, 운영 AWS 청구량 아님):

| 경로 | 크기 |
| --- | --- |
${largestResources}

- 실제 이미지 검사: ${resources.length}개 대표 경로. 실패 리소스는 image-inventory 첨부에 저장.
- 브라우저 미디어 캐시 관찰 요청 ${safety.reduce((n, s) => n + (s.resources?.length || 0), 0)}건. 이는 검사 중 요청이며 운영 방문자 요청 수가 아닙니다.
- 본 실행에서 로컬 서버로부터 새로 읽은 이미지·폰트 합계 약 ${Math.round(
  safety
    .flatMap((s) => s.resources || [])
    .filter((r) => !r.cached)
    .reduce((n, r) => n + r.bytes, 0) / 1048576,
)} MiB, worker 캐시 재사용 합계 약 ${Math.round(
  safety
    .flatMap((s) => s.resources || [])
    .filter((r) => r.cached)
    .reduce((n, r) => n + r.bytes, 0) / 1048576,
)} MiB. 강제 eager 이미지 검사도 포함된 테스트 트래픽이며 S3/Amplify 청구 바이트와 동일하지 않습니다. 초기 탐색·역사 캡처·별도 재검사는 이 합계에 포함하지 않습니다.
- 외부 브라우저 요청 차단 ${safety.reduce((n, s) => n + s.blocked.length, 0)}건. 미설정 쓰기 요청 차단 ${safety.reduce((n, s) => n + s.mutations.length, 0)}건. 메일/운영 저장소 변경은 전부 모의 경로로 처리.
- performance.spec.ts는 navigation/resource entry와 관찰 LCP/CLS를 첨부합니다. 가로채기·worker 캐시가 있어 transferSize=0을 운영 비용 절감으로 해석하면 안 됩니다.
- 현재 /api/project-images는 서버 경유 원본을 사용하는 이미지가 있어 Next image sizes만 고쳐서는 전송량이 줄지 않습니다. 별도 리사이징·공개 전달 캐시 설계 검토가 필요합니다. 서버 SDK·CDN 캐시와 Amplify/S3 실제 비용은 이번 브라우저 검사로 확정하지 않았습니다.
- production CWV는 Lighthouse 반복 실행 및 실제 사용자 데이터로 별도 측정해야 합니다. 느린 네트워크·장시간 메모리 누수·실제 CDN 재방문 캐시는 미검증입니다.

## 미검증·수동 검토 항목

- 실제 Cognito 로그인/로그아웃, 유효 세션 만료, 인증된 관리자 CRUD·사진 편집·정렬·동시 관리자 UI·저장 후 공개 캐시 반영: 격리된 테스트 인증 환경 없음. 운영 계정 로그인이나 쓰기 시도를 하지 않았습니다.
- 관리자 인증·충돌·삭제·사진 검증·캐시 경계의 일부는 기존 Node 모의 테스트가 담당합니다. 이는 실제 관리자 E2E 성공과 다릅니다.
- 실제 영상 codec/오디오/재생·seek, 대용량 S3 Range/CDN 전달은 전송 비용을 제한하기 위해 미검증. video API는 광범위 실행에서 차단합니다.
- 외부 블로그/제조사 링크는 URL 구조를 검사했으며 외부 사이트의 응답 가능 여부는 미검증입니다. PDF는 발견한 로컬 문서만 실제 읽었습니다.
- AWS 장애/빈 데이터/삭제 프로젝트는 서버 렌더링이라 브라우저 route로 모의하지 않았습니다. 기존 public-projects.test.mjs 모의 테스트와 실제 없는 ID 404를 구분했습니다.
- 모바일 실제 손가락 스와이프, 가로모드 사용성, iOS 키보드, OS 글자 확대, 실제 브라우저 200% 확대, 스크린리더 읽기 순서·전체 디자인·터치 영역의 실사용 적합성은 수동 검토 대상입니다.
- 모든 클릭 요소를 무작정 누르지 않았습니다. 전화·외부 이동·로그인·쓰기 동작은 안전 경계를 유지하고 선택적으로 검사했습니다.
- 모든 갤러리의 사진 순서·caption이 과거와 같다는 판정은 전수 역사 데이터 비교가 없으므로 미검증입니다. 실제 저장된 갤러리 구조를 인벤토리로 남겼습니다.
- 화면 밖 Hero 타이머/모든 서비스 자동 애니메이션·작업 전후 비교·전체 이미지 원본 비율·전 이미지 다운로드 최적성·실제 네트워크 지연/오프라인 탐색·전 UI 연속 클릭은 완전한 전수 검사가 아닙니다.
- 실제 Google/네이버 검색 색인, 광고 계정 전환 수신·귀속, production 악성 입력/보안 스캔은 실행하지 않았습니다.

## 검사 체계와 다음 작업

Node 167개 테스트는 바이트 제한·파일 검증·인증·충돌·서버 실패 등의 세부 조합을 담당하고, 브라우저 테스트는 사용자 흐름을 담당합니다. 같은 검증 로직의 모든 입력 조합을 E2E에서 중복하지 않았습니다.

1. High 명도 대비부터 검토한 뒤 접근성 이름·키보드 탐색을 수정하고 관련 테스트 재실행.
2. 격리된 Cognito/테스트 DB·S3 환경을 마련해 관리자 전체 UI 회귀를 추가.
3. 사용자가 현재 시각 후보를 검토한 뒤에만 baseline 승인. 과거/현재 데이터 fixture를 고정한 비교를 별도로 구성.
4. AWS 이미지 크기·전달 경로·캐시 정책, 화면 밖 타이머, 모바일 터치·폰트 확대를 다음 심층 코드리뷰 대상으로 검토.

실행법과 안전 경계: [e2e-testing.md](./e2e-testing.md). HTML 보고서는 npm run test:e2e:report로 엽니다. 로그·trace·이미지 후보는 Git에서 제외됩니다. Git commit/push·배포는 하지 않았습니다.
`;
writeFileSync("docs/e2e-report-2026-12-03.md", markdown);
console.log(JSON.stringify(summary));
console.log(path.join(root, "docs/e2e-report-2026-12-03.md"));
