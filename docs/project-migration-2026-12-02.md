# 시공사례 AWS 이관 — 2026-12-02

> 2026-12-03 후속 정리: 로컬 데이터·전용 페이지·사진·영상과 병합 코드를 제거하고 AWS 단일 조회 구조로 전환했습니다. 아래 내용은 최초 이관 당시 기록입니다. 현재 로컬 실행 및 공유 이미지 처리 방법은 [로컬 개발 안내](./local-project-development.md)를 참고하세요. 완료된 일회성 이관/영상 연결 스크립트는 제거했고 검증 스크립트는 AWS 전용으로 변경했습니다.

- 계정: 235390156511, 리전: ap-southeast-2
- DynamoDB: sanjung-projects
- S3: sanjung-project-images-235390156511 (비공개 유지)
- 기존 AWS 9건 보존, 로컬 사례 18건 중 없는 13건 추가 → 총 22건
- 동일 ID는 AWS 글 정보·사진 목록·순서·대표 사진·설명 우선. 구형 대표 사진만 저장된 사례는 기존 화면의 갤러리 보완 동작을 먼저 적용.
- 로컬 사진 177개를 `projects/{UUID}`로 복사하고 다운로드 SHA-256 검증. DB의 활성 사진 참조 215개 중 `/images/` 참조 0개.
- 로컬에서 정의한 사례·갤러리 전체 JSON 및 영상·포스터·보조 이미지도 `projects/migration-.../`에 보관. AWS에서 제외한 로컬 사진을 공개 갤러리에 다시 추가하지 않음.
- 의약품 냉장창고 사례의 S3 영상·포스터 키를 DB에 추가. 기존 AWS 데이터는 조건부 쓰기로 동시 수정 보호.
- 원본 public 파일은 삭제하지 않음. 기존 상세 URL 유지.

## 검증

- `.local/project-migration/verification.json`: 기존 AWS 필드·사진 순서·설명·대표 사진 보존 대조 통과
- `.local/project-migration/*backup.json`: 이관 전 DB 원본, `*journal.json`: 파일 경로 대응 및 체크섬
- `npm test`: 165/165, TypeScript 및 lint, `npm run build` 통과
- 운영 `/projects`와 이관 사진 API 200
- 로컬 빌드: 상세 200, 영상 API 302 → S3 MP4 범위 요청 206, 포스터 200, 없는 영상 404

## 운영 배포 대기

DB/S3 데이터 이관은 완료. 사진 caption·가로세로·표시 폭을 DB 저장/조회에서 유지하고, DB 영상 키로 재생하는 소스 변경은 아직 운영에 배포하지 않음. 운영 영상은 현재 기존 public 경로로 계속 재생됨.

배포 후 사진 비율·설명과 `/api/project-videos/pharmaceutical-cold-storage-fabric-duct` 및 포스터를 운영에서도 확인해야 함. 그 전에는 관리자에서 이관 사례를 다시 저장하지 않는 편이 좋음: 현재 배포된 구형 파서는 추가 사진 메타데이터와 영상 필드를 유지하지 못함.

프로젝트에 기존 미커밋 변경이 있었음. 배포 시 이 작업 변경과 기존 변경을 구분해서 검토해야 함. 로컬 파일/정적 fallback 제거는 다른 화면 사용처와 배포 결과 확인 후 별도 진행.

## 도구

- `scripts/migrate-projects-to-aws.mjs`: 기본 dry run, `--apply`, 중단 시 `--resume-latest`; PROJECTS_* 환경변수 및 AWS_PROFILE 필요
- `scripts/link-project-videos.mjs`: 이관 기록의 영상·포스터를 기존 DB에 조건부 연결
- `scripts/verify-project-migration.mjs`: 이관 전 백업 대비 보존 여부와 로컬 사진 참조 검사

`.local/`은 Git에서 제외됨. 해당 폴더에는 복구용 데이터가 있으므로 검증 완료 전 삭제하지 말 것.
