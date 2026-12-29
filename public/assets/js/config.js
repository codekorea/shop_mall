/**
 * 쇼핑몰 설정 — 고객사마다 바꾸는 값은 여기에 모음
 */
export default {
  brand: 'HERKS FIT',
  brandKo: '헉스핏',
  tagline: '매일 입는 데일리룩, 4,900원부터',
  // 토스페이먼츠 결제위젯 클라이언트 키 — 지금은 토스 문서에 공개된 테스트 키(실제 결제 안 됨).
  // 실제 쇼핑몰: 토스 개발자센터 › API 키 › 결제위젯 연동 키 (시크릿 키는 Pages 시크릿 TOSS_SECRET_KEY)
  toss: { clientKey: 'test_gck_docs_Ovk5rk1EwkEbP0W43n07xlzm' },
  // 샘플 기능: 데모 결제 · 배송 단계 진행 버튼 (실제 쇼핑몰에서는 false + Pages 변수 DEMO_MODE=off)
  demo: true,
  freeShip: 50000,
  shipFee: 3000,
  pointRate: 0.01,
  cs: { phone: '010-0000-0000', hours: '평일 10:00 ~ 17:00 (점심 12:30 ~ 13:30)', email: 'herks82@gmail.com' },
  biz: {
    name: 'herks (헉스)', ceo: '허경수', no: '697-06-02629', mailOrder: '샘플 사이트 — 통신판매업 신고 전',
    address: '전북특별자치도 전주시 완산구 석구동 192번지', email: 'herks82@gmail.com',
  },
};
