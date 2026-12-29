-- 쇼핑몰 샘플 (shop.herks.co.kr) — rest 샘플 DB 를 같이 쓰므로 모든 테이블은 shop_ 로 시작

CREATE TABLE IF NOT EXISTS shop_users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  pw_hash TEXT NOT NULL,
  pw_salt TEXT NOT NULL,
  points INTEGER NOT NULL DEFAULT 0,
  zip TEXT NOT NULL DEFAULT '', addr1 TEXT NOT NULL DEFAULT '', addr2 TEXT NOT NULL DEFAULT '',
  marketing INTEGER NOT NULL DEFAULT 0,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 로그인 세션: 쿠키에는 무작위 토큰, DB 에는 그 SHA-256 만 저장
CREATE TABLE IF NOT EXISTS shop_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS shop_sessions_user ON shop_sessions(user_id);

CREATE TABLE IF NOT EXISTS shop_products (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  cat TEXT NOT NULL,
  price INTEGER NOT NULL,          -- 정가
  sale INTEGER NOT NULL,           -- 판매가
  colors TEXT NOT NULL,            -- JSON [{"n":"블랙","h":"#232427"}]
  sizes TEXT NOT NULL,             -- JSON ["S","M","L"]
  tags TEXT NOT NULL,              -- 쉼표로 구분 — 검색 · 추천에 씀
  art TEXT NOT NULL DEFAULT '{}',  -- 사진이 없을 때 그리는 SVG 사양
  images TEXT NOT NULL DEFAULT '[]',
  material TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  sold INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS shop_stock (
  product_id INTEGER NOT NULL,
  color TEXT NOT NULL,
  size TEXT NOT NULL,
  qty INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (product_id, color, size)
);

CREATE TABLE IF NOT EXISTS shop_cart (
  user_id INTEGER NOT NULL,
  product_id INTEGER NOT NULL,
  color TEXT NOT NULL,
  size TEXT NOT NULL,
  qty INTEGER NOT NULL,
  added_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, product_id, color, size)
);

CREATE TABLE IF NOT EXISTS shop_wish (
  user_id INTEGER NOT NULL,
  product_id INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, product_id)
);

-- 행동 기록 — 추천 태그 · 추천 상품 계산에 씀 (search · view · cart · wish · buy)
CREATE TABLE IF NOT EXISTS shop_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  kind TEXT NOT NULL,
  product_id INTEGER,
  query TEXT,
  tags TEXT NOT NULL DEFAULT '',   -- 이 행동에서 뽑은 관심 태그 (쉼표)
  results INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS shop_events_user ON shop_events(user_id, created_at);
CREATE INDEX IF NOT EXISTS shop_events_kind ON shop_events(kind, created_at);

CREATE TABLE IF NOT EXISTS shop_coupons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,              -- amount | percent
  value INTEGER NOT NULL,
  min_total INTEGER NOT NULL DEFAULT 0,
  max_discount INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL,
  used_order TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, code)
);

CREATE TABLE IF NOT EXISTS shop_orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,       -- 주문번호 (결제사 orderId)
  user_id INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  order_name TEXT NOT NULL,
  subtotal INTEGER NOT NULL,
  discount INTEGER NOT NULL DEFAULT 0,
  coupon_id INTEGER,
  points_used INTEGER NOT NULL DEFAULT 0,
  shipping_fee INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL,
  points_earned INTEGER NOT NULL DEFAULT 0,
  name TEXT NOT NULL, phone TEXT NOT NULL,
  zip TEXT NOT NULL, addr1 TEXT NOT NULL, addr2 TEXT NOT NULL DEFAULT '',
  memo TEXT NOT NULL DEFAULT '',
  pay_method TEXT NOT NULL DEFAULT '',
  pay_key TEXT NOT NULL DEFAULT '',
  courier TEXT NOT NULL DEFAULT '',
  invoice TEXT NOT NULL DEFAULT '',
  cancel_reason TEXT NOT NULL DEFAULT '',
  from_cart INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  paid_at TEXT, shipped_at TEXT, delivered_at TEXT, confirmed_at TEXT, canceled_at TEXT
);
CREATE INDEX IF NOT EXISTS shop_orders_user ON shop_orders(user_id, created_at);
CREATE INDEX IF NOT EXISTS shop_orders_status ON shop_orders(status, created_at);

CREATE TABLE IF NOT EXISTS shop_order_items (
  order_id INTEGER NOT NULL,
  product_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  color TEXT NOT NULL,
  size TEXT NOT NULL,
  price INTEGER NOT NULL,
  qty INTEGER NOT NULL,
  reviewed INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS shop_order_items_order ON shop_order_items(order_id);

CREATE TABLE IF NOT EXISTS shop_reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL,
  user_id INTEGER,
  author TEXT NOT NULL,
  rating INTEGER NOT NULL,
  fit TEXT NOT NULL DEFAULT '',    -- 작아요 | 정사이즈 | 커요
  option_text TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS shop_reviews_product ON shop_reviews(product_id, created_at);

-- 로그인 · 가입 시도 제한
CREATE TABLE IF NOT EXISTS shop_rate (
  key TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS shop_rate_key ON shop_rate(key, at);
