// Existing Naver Ads account: inquiry and phone-click conversion tracking.
export const naverAccountId = "s_3311cae277b0";
// New Naver Analytics site: visitor and page-view tracking.
export const naverAnalyticsId = "8a8c5807add238";

export function sendNaverAnalyticsPageView() {
  const naver = window as NaverWindow;
  if (!naver.wcs || !naver.wcs_do) return;

  naver.wcs_add = naver.wcs_add || {};
  const previousAccountId = naver.wcs_add.wa;
  try {
    naver.wcs_add.wa = naverAnalyticsId;
    naver.wcs_do();
  } finally {
    // Keep advertising conversions bound to their existing account.
    naver.wcs_add.wa = previousAccountId;
  }
}

export type NaverWindow = Window & {
  wcs_add?: { wa?: string };
  _nasa?: Record<string, unknown>;
  wcs?: {
    inflow: () => void;
    trans?: (conversion: { type: "lead" | "custom001" }) => void;
  };
  wcs_do?: () => void;
};

export function sendNaverLead() {
  sendNaverConversion("lead");
}

export function sendNaverPhoneClick() {
  sendNaverConversion("custom001");
}

function sendNaverConversion(type: "lead" | "custom001") {
  const naver = window as NaverWindow;
  if (!naver.wcs?.trans) return;
  naver.wcs_add = naver.wcs_add || {};
  naver.wcs_add.wa = naverAccountId;
  naver.wcs.trans({ type });
}
