// ===== 여기만 고치면 됩니다 =====
window.APP_CONFIG = {
  // Apps Script 웹 앱 배포 후 받은 URL (…/exec)
  API_URL: 'https://script.google.com/macros/s/AKfycbwVVKRiCwpVPEN_h_LX6KT-t0ANJ_3GdnWx5OXIjjcvprSDZGLnaN9ZzucJnHPJNVg/exec',

  // 강좌명·카드 일자는 관리자 화면(admin.html) 「강좌 관리」에서 등록합니다.

  // 직위 빠른 선택 (첫 번째가 기본값)
  POSITIONS: ['교사', '수석교사', '교감', '교장', '장학사', '교육연구사'],

  // 직종 구분 선택지 (첫 번째가 기본값)
  JOB_TYPES: ['충청남도교육청', '타 시·도교육청', '대학', '기타'],

  // 문의처 (입력 화면 하단 표시)
  CONTACT: '충청남도교육청 중등교육과',

  // 동의서 문구 중 보유기간 등 (원본 양식 그대로)
  RETENTION: '수집된 개인정보의 보유기간은 개인정보 제출 후 준영구 또는 개인정보 삭제 신청 시까지입니다. 또한 삭제 요청 시 충청남도교육연수원은 개인의 정보를 재생이 불가능한 방법으로 즉시 파기합니다.',
  UNIQUE_RETENTION: '2026 년도 이후 파기',
};
