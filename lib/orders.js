/**
 * 주문 · 결제 처리 — 재고 차감/복구, 결제 완료 처리, 토스페이먼츠 승인/취소
 *
 * 토스페이먼츠: 시크릿 키는 Pages 시크릿 TOSS_SECRET_KEY. 없으면 토스 문서에 공개된 테스트 키로 동작(실제 돈이 나가지 않음).
 * 실제 고객사에서는 고객 명의로 PG 계약 후 라이브 키를 넣으면 됨.
 */
import { HttpError } from './http.js';
import { dropCatalogCache, logEvent } from './shop.js';

const TOSS_TEST_SECRET = 'test_gsk_docs_OaPz8L5KdmQXkzRz3y47BMw6';
const secret = (env) => env.TOSS_SECRET_KEY || TOSS_TEST_SECRET;

async function toss(env, path, body) {
  const r = await fetch(`https://api.tosspayments.com/v1/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Basic ' + btoa(secret(env) + ':'), 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new HttpError('pay_failed', 402, { message: data.message || '결제 승인에 실패했습니다.', code: data.code });
  return data;
}

export const tossConfirm = (env, paymentKey, orderId, amount) => toss(env, 'payments/confirm', { paymentKey, orderId, amount });
export const tossGet = (env, paymentKey) => toss(env, `payments/${encodeURIComponent(paymentKey)}`);
export const tossCancel = (env, paymentKey, cancelReason) => toss(env, `payments/${encodeURIComponent(paymentKey)}/cancel`, { cancelReason });

export async function orderWithItems(env, where, ...binds) {
  const o = await env.DB.prepare(`SELECT * FROM shop_orders WHERE ${where}`).bind(...binds).first();
  if (!o) return null;
  const { results } = await env.DB.prepare('SELECT product_id, name, color, size, price, qty, reviewed FROM shop_order_items WHERE order_id = ?').bind(o.id).all();
  return { ...o, items: results };
}

/** 재고 차감 — 하나라도 모자라면 이미 뺀 것을 되돌리고 out_of_stock */
export async function reserveStock(env, items) {
  const res = await env.DB.batch(items.map((i) => env.DB.prepare('UPDATE shop_stock SET qty = qty - ? WHERE product_id = ? AND color = ? AND size = ? AND qty >= ?').bind(i.qty, i.product_id, i.color, i.size, i.qty)));
  const failed = items.filter((_, k) => !res[k].meta.changes);
  if (failed.length) {
    const done = items.filter((_, k) => res[k].meta.changes);
    if (done.length) await releaseStock(env, done);
    throw new HttpError('out_of_stock', 409, { name: failed[0].name, color: failed[0].color, size: failed[0].size });
  }
  dropCatalogCache();
}

export async function releaseStock(env, items) {
  await env.DB.batch(items.map((i) => env.DB.prepare('UPDATE shop_stock SET qty = qty + ? WHERE product_id = ? AND color = ? AND size = ?').bind(i.qty, i.product_id, i.color, i.size)));
  dropCatalogCache();
}

/** 결제 완료 처리 (재고는 미리 차감된 상태) — 쿠폰 사용, 적립금 차감, 장바구니 비우기, 판매량 */
export async function markPaid(env, o, { method, key = '', status = 'paid' }) {
  const stmts = [
    env.DB.prepare(`UPDATE shop_orders SET status = ?, pay_method = ?, pay_key = ?, paid_at = ${status === 'paid' ? "datetime('now')" : 'NULL'} WHERE id = ? AND status = 'pending'`).bind(status, method, key, o.id),
  ];
  if (o.coupon_id) stmts.push(env.DB.prepare('UPDATE shop_coupons SET used_order = ? WHERE id = ? AND user_id = ?').bind(o.code, o.coupon_id, o.user_id));
  if (o.points_used) stmts.push(env.DB.prepare('UPDATE shop_users SET points = MAX(0, points - ?) WHERE id = ?').bind(o.points_used, o.user_id));
  for (const i of o.items) {
    stmts.push(env.DB.prepare('UPDATE shop_products SET sold = sold + ? WHERE id = ?').bind(i.qty, i.product_id));
    if (o.from_cart) stmts.push(env.DB.prepare('DELETE FROM shop_cart WHERE user_id = ? AND product_id = ? AND color = ? AND size = ?').bind(o.user_id, i.product_id, i.color, i.size));
  }
  await env.DB.batch(stmts);
  for (const pid of new Set(o.items.map((i) => i.product_id))) await logEvent(env, { user_id: o.user_id, kind: 'buy', product_id: pid });
  dropCatalogCache();
}

/** 취소 · 반품 완료 — 결제 취소(실결제면 토스), 재고 · 쿠폰 · 적립금 되돌림 */
export async function refundOrder(env, o, status, reason) {
  if (o.pay_key && !o.pay_key.startsWith('demo_') && o.status !== 'waiting') await tossCancel(env, o.pay_key, reason || '고객 요청');
  await releaseStock(env, o.items);
  const stmts = [
    env.DB.prepare("UPDATE shop_orders SET status = ?, cancel_reason = ?, canceled_at = datetime('now') WHERE id = ?").bind(status, reason || '', o.id),
    env.DB.prepare('UPDATE shop_coupons SET used_order = NULL WHERE used_order = ?').bind(o.code),
  ];
  if (o.points_used) stmts.push(env.DB.prepare('UPDATE shop_users SET points = points + ? WHERE id = ?').bind(o.points_used, o.user_id));
  for (const i of o.items) stmts.push(env.DB.prepare('UPDATE shop_products SET sold = MAX(0, sold - ?) WHERE id = ?').bind(i.qty, i.product_id));
  await env.DB.batch(stmts);
}

export const orderCode = () => {
  const d = new Date(Date.now() + 9 * 3600e3).toISOString();
  const rand = [...crypto.getRandomValues(new Uint8Array(6))].map((b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
  return `SH${d.slice(2, 4)}${d.slice(5, 7)}${d.slice(8, 10)}${rand}`;
};
