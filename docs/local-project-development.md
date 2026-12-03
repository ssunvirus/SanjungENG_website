# 시공사례 데이터와 로컬 개발

목록·상세·메인 추천·관리자는 DynamoDB `sanjung-projects`만 조회합니다. 로컬 사례 배열이나 갤러리 보완 데이터는 없습니다. 사진과 영상은 비공개 S3에서 서버 API를 통해 제공합니다.

## 로컬 실행

`.env.local`은 아래 값으로 설정되어 있습니다. Git에는 포함하지 않습니다.

```dotenv
AWS_PROFILE=sanjung-website
PROJECTS_AWS_REGION=ap-southeast-2
PROJECTS_TABLE_NAME=sanjung-projects
PROJECTS_IMAGES_BUCKET=sanjung-project-images-235390156511
PROJECTS_READ_ONLY=true
```

프로젝트 `web` 폴더의 PowerShell에서 로그인 후 실행합니다.

```powershell
& 'C:/Program Files/Amazon/AWSCLIV2/aws.exe' login --profile sanjung-website --region ap-southeast-2
npm run dev
```

세션이 만료되면 로그인 명령을 다시 실행합니다. 인터넷과 AWS 조회 권한이 필요합니다. AWS 연결이 없으면 과거 로컬 데이터를 대신 표시하지 않습니다.

`PROJECTS_READ_ONLY=true`는 관리자 API의 저장·삭제·사진 업로드·정리를 차단하는 앱 설정입니다. AWS 프로필 자체의 IAM 권한을 줄이지는 않습니다. 관리자 쓰기 테스트는 별도 테스트 테이블·버킷에 연결해 진행합니다.

운영에서는 `AWS_PROFILE`을 지정하지 않고 기존 Amplify 컴퓨팅 역할을 사용합니다. 운영 관리자 기능을 사용하려면 `PROJECTS_READ_ONLY`를 설정하지 않거나 `false`로 지정합니다.

## 주소와 공유 이미지

- 기존 주소는 공통 `/projects/[id]` 페이지로 처리합니다. `/projects/wonsam-nonghyup`은 DB ID `nonghyup-cold-storage`를 조회합니다.
- 메인 추천 ID와 URL 호환 규칙만 `src/lib/project-routing.ts`에 남습니다. 제목·설명·사진·영상은 AWS에서 읽습니다.
- `config/image-aliases.json`은 과거 이미지 URL을 S3 API로 연결하는 주소 호환표입니다.
- 다른 화면에서 공유하던 사진은 S3 `projects/shared-site/`에 분리했습니다. `config/site-project-images.json`에 등록된 키만 `/api/site-images/`에서 제공하므로, 사례 삭제·미사용 사진 정리와 독립적입니다.
- 블로그 로고 등 공통 화면 장식은 `public/images/shared/`의 정적 자산으로 유지합니다.

## 확인

```powershell
node --env-file=.env.local --experimental-strip-types scripts/verify-project-migration.mjs
npm test
npm run build
```

로컬 사례 전용 데이터·페이지·사진·영상과 완료된 일회성 이관 스크립트는 제거했습니다. 이관 백업은 S3에 보관되어 있으며 작업용 `.local/` 복구 기록은 Git에서 제외됩니다.

## 2026-12-03 정리 검증

- 개별 상세 페이지 18개를 공통 페이지로 통합. 추적되던 중복 이미지·영상 217개, 약 240MB 제거.
- 기존 화면의 표시 순서 22개를 DynamoDB 순서 항목에 보존. 기존 사례의 내용·사진·설명은 유지하고, 코드가 보완하던 누락 블로그 링크 3건과 카드 이미지 맞춤 설정 2건만 DB에 추가(사례 4건).
- 공유 사진 12개는 S3 내부 복사 후 크기·ETag 일치를 확인. 기존 사례 사진이나 백업은 S3에서 삭제하지 않음.
- 테스트 157개, lint, 포맷 검사, 프로덕션 빌드 통과.
- 실제 AWS에 연결한 로컬 빌드에서 상세 22개·주요 페이지 11개·공유 사진 12개·과거 이미지 주소 3개 정상 응답. Next 이미지 최적화 응답 200, S3 영상 범위 요청 206, 없는 사례 404 확인.
- `.local/project-cleanup-2026-12-03/`에 데이터 보존 대조 및 HTTP 확인 결과 보관.
- 운영 코드 배포는 진행하지 않음. 배포 후에도 주요 화면과 과거 이미지 주소를 확인할 것.
