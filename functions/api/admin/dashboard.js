import { handle, json } from '../../../lib/http.js';
import { STATUS } from '../../../lib/shop.js';

// 대시보드 — 오늘/7일 매출, 상태별 주문 수, 최근 14일 매출 그래프, 품절 임박, 인기 · 결과 없는 검색어, 회원들의 관심 태그
export const onRequestGet = handle(async ({ env }) => {
  const paid = "status NOT IN ('pending','canceled','returned','waiting')";
  const kst = "date(created_at, '+9 hours')";
  const [today, week, byStatus, daily, low, kw, zero, tags, members] = await env.DB.batch([
    env.DB.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(total),0) AS s FROM shop_orders WHERE ${paid} AND ${kst} = date('now','+9 hours')`),
    env.DB.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(total),0) AS s FROM shop_orders WHERE ${paid} AND created_at > datetime('now','-7 days')`),
    env.DB.prepare("SELECT status, COUNT(*) AS n FROM shop_orders WHERE status != 'pending' GROUP BY status"),
    env.DB.prepare(`SELECT ${kst} AS d, COUNT(*) AS n, SUM(total) AS s FROM shop_orders WHERE ${paid} AND created_at > datetime('now','-14 days') GROUP BY d ORDER BY d`),
    env.DB.prepare('SELECT s.product_id, p.name, s.color, s.size, s.qty FROM shop_stock s JOIN shop_products p ON p.id = s.product_id WHERE s.qty <= 3 AND p.active = 1 ORDER BY s.qty, p.sold DESC LIMIT 15'),
    env.DB.prepare("SELECT lower(trim(query)) AS q, COUNT(*) AS n, COUNT(DISTINCT user_id) AS users FROM shop_events WHERE kind = 'search' AND created_at > datetime('now','-30 days') GROUP BY q ORDER BY n DESC LIMIT 15"),
    env.DB.prepare("SELECT lower(trim(query)) AS q, COUNT(*) AS n FROM shop_events WHERE kind = 'search' AND results = 0 AND created_at > datetime('now','-30 days') GROUP BY q ORDER BY n DESC LIMIT 10"),
    env.DB.prepare("SELECT tags FROM shop_events WHERE kind = 'search' AND user_id IS NOT NULL AND tags != '' AND created_at > datetime('now','-30 days') LIMIT 2000"),
    env.DB.prepare("SELECT COUNT(*) AS n, SUM(created_at > datetime('now','-7 days')) AS w FROM shop_users WHERE is_demo = 0"),
  ]);
  const tagCount = {};
  for (const r of tags.results) for (const t of r.tags.split(',')) tagCount[t] = (tagCount[t] || 0) + 1;
  return json({
    ok: true, statuses: STATUS, today: today.results[0], week: week.results[0],
    byStatus: Object.fromEntries(byStatus.results.map((x) => [x.status, x.n])), daily: daily.results, low: low.results,
    keywords: kw.results, zero: zero.results, tags: Object.entries(tagCount).sort((a, b) => b[1] - a[1]).slice(0, 15), members: members.results[0],
  });
});
