# 견적문의 UI 컴포넌트 추출

PC 간편 문의·모바일 간편 문의·상세 문의는 각자의 양식과 전송 처리를 유지하고, 반복 UI만 `src/components/estimate/`로 추출했습니다. 이 작업은 컴포넌트 추출(Extract Component) 리팩터링입니다.

| 파일                       | 역할                                                 |
| -------------------------- | ---------------------------------------------------- |
| EstimateField.tsx          | 입력·본문 필드, 라벨, 필수 표시와 표시 방식별 스타일 |
| EstimateCategorySelect.tsx | 간편 문의 선택 목록 및 상세 문의 라디오 버튼         |
| EstimatePrivacyConsent.tsx | 필수 동의 체크박스와 개인정보 처리방침 링크          |
| EstimateHoneypot.tsx       | 키보드·보조기술에서 제외한 스팸 방지 필드            |
| EstimateSubmitStatus.tsx   | 상태 안내, 양식별 색상·여백·라이브 영역              |
| EstimateFileUpload.tsx     | 파일 선택·목록·삭제 및 드래그 영역 UI                |

`variant="compact" | "mobile" | "detailed"`로 기존 양식별 표현을 유지합니다. 필드의 `name`, 필수 여부, 자동완성, 글자 수 제한과 textarea 크기는 기존 값을 그대로 전달합니다. 첨부파일의 선택 상태·중복 제거·검증·전송은 `InquiryForm`에 남겨 두었습니다.

`use-estimate-form.ts`, `submit-estimate.ts`, `estimate-rules.ts`와 서버 API·메일·광고 전환 로직은 수정하지 않았습니다.

## 검증

- 전체 테스트 164개, 타입 검사, lint, 포맷 검사, 프로덕션 빌드 통과.
- 실제 Edge 브라우저에서 모바일 간편 문의(390px), PC 간편 문의(1280px), 상세 문의(390·1280px)의 변경 전후 필드 속성·폼 크기·처리방침 링크 일치 확인.
- 필수 동의 누락 시 요청 차단, 전송 중 비활성화, 실패 시 입력 유지, 성공 시 초기화 확인. 상세 문의의 파일이 전송 데이터에 포함되는 것도 확인.
- 모든 전송 요청을 브라우저에서 모의 응답으로 처리했습니다. 실제 API·메일·S3 업로드를 실행하지 않았으며 광고 전환 이벤트를 발생시키지 않는 응답으로 검증했습니다.
- 스크린샷과 모의 전송 검증 기록은 `.local/estimate-components/`에 보관(Git 제외).
- 운영 배포는 진행하지 않았습니다. 사용자의 최종 시각적 확인은 별도로 필요합니다.
