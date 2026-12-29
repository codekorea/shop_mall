# HERKS FIT 쇼핑몰 (shop_mall)

저가 데일리 의류 패션몰 — Cloudflare Pages + Pages Functions + D1 로 만든 쇼핑몰입니다.
빌드 도구 없이 `public/` 의 정적 파일(바닐라 JS 모듈)과 `functions/` 의 API 로 동작합니다.

## 주요 기능

| 구분 | 내용 |
|---|---|
| 회원 | 이메일 가입 · 로그인(PBKDF2 비밀번호, HttpOnly 세션 쿠키), 체험 계정 바로 시작, 가입 쿠폰 2장 + 1,000P |
| 상품 | 카테고리 · BEST · NEW · SALE, 색상별 옵션 · 옵션별 재고(품절 · n개 남음), 실측 사이즈표, 후기(별점 · 사이즈 평가), 비슷한 상품 · 함께 본 상품 |
| 검색 | 자연어 검색어 해석(“검정 기모후드티 2만원 이하” → #후드티 #기모 · 블랙 · 20,000원 이하), 동의어 · 띄어쓰기 없는 말 분해, 초성 자동완성(ㅎㄷㅌ), 정렬 · 가격 · 색상 · 사이즈 필터, 연관 태그, 최근 · 인기 검색어(순위 변화) |
| 추천 | 회원의 검색(×3) · 찜(×2.5) · 장바구니(×2) · 구매(×4) · 조회(×1) 기록을 태그별로 합산(10일 반감기) → 추천 태그 · 추천 상품(이유 태그 표시) · “이런 태그는 어때요?”, 마이페이지에서 분석 근거 보기 · 초기화 |
| 주문 | 장바구니(무료배송까지 남은 금액 · 채우기 상품), 바로구매, 주문서(다음 우편번호, 쿠폰 · 적립금), 토스페이먼츠 결제위젯(테스트 키), 데모 결제, 주문 상세(배송 단계 · 송장 조회), 취소(즉시 환불) · 반품 신청 · 구매확정(1% 적립) · 후기(500P) |
| 관리자 `/admin/` | 대시보드(오늘/7일 매출, 14일 그래프, 인기 · 결과 없는 검색어, 회원 관심 태그, 품절 임박), 주문 처리(송장 입력 · 상태 변경 · 취소/반품 환불), 상품 가격 · 태그 · 옵션 재고 · 판매 여부, 회원 목록 |

## 구조

```
public/            화면 (index.html + assets/js/views/*.js, admin/, pay/success · fail)
functions/api/     API (auth, catalog, search, reco, cart, wish, coupons, orders, pay, reviews, me, admin)
lib/               서버 공통 (auth · shop(검색 · 추천 · 금액) · orders(결제 · 재고) · http · admin)
migrations/        D1 스키마 · 샘플 상품(0002, scripts/seed.mjs 로 생성) · 사진(0003)
lib/catalog.js     샘플 상품 56개 정의
```

## 배포 (Cloudflare)

- 계정: 고객 계정 (Dubumaru@naver.com's Account), Pages 프로젝트 `shop-mall`, D1 `shop-mall`
- 시크릿 (Pages › 설정 › 변수와 시크릿):
  - `ADMIN_PASSWORD` — 관리자 화면 비밀번호 (필수)
  - `TOSS_SECRET_KEY` — 토스페이먼츠 시크릿 키 (없으면 토스 문서 공개 테스트 키 → 실제 결제 안 됨)
  - `DEMO_MODE=off` — 실제 운영 시 데모 결제 · 배송 단계 진행 버튼 끄기 (`public/assets/js/config.js` 의 `demo: false` 도 함께)
- 시크릿은 다음 배포부터 적용되므로 넣은 뒤 한 번 더 배포하세요.

```bash
npx wrangler d1 migrations apply shop-mall --remote    # 스키마 · 데이터
npx wrangler pages deploy public --project-name shop-mall --branch main
npx wrangler pages secret put ADMIN_PASSWORD --project-name shop-mall
```

## 실제 쇼핑몰로 바꿀 때

1. `public/assets/js/config.js` — 상호, 고객센터, 사업자 정보, 토스 클라이언트 키(라이브), `demo: false`
2. 토스페이먼츠 계약 후 `TOSS_SECRET_KEY` 시크릿, 토스 개발자센터에 웹훅 `https://도메인/api/pay/webhook` 등록(가상계좌 입금 확인)
3. 상품: 관리자에서 가격 · 재고 · 태그 수정. 상품 사진은 `shop_products.images` (JSON 배열) — 없으면 옷 일러스트(SVG)를 그림
4. `terms.html` · `privacy.html` 을 고객사 정보로

## 로컬 개발

```bash
printf 'ADMIN_PASSWORD=local-test\n' > .dev.vars
npx wrangler d1 migrations apply shop-mall --local
npx wrangler pages dev public
node scripts/seed.mjs     # lib/catalog.js 를 고친 뒤 0002_seed.sql 다시 만들기
```

## 이미지 출처

배너 · 룩북 · 일부 상품 사진은 rawpixel · StockSnap 의 CC0(퍼블릭 도메인) 이미지입니다 — 목록은 `public/assets/img/CREDITS.json`.
나머지 상품 이미지는 `public/assets/js/art.js` 가 그리는 SVG 일러스트입니다.
