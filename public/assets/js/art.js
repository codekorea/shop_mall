/**
 * 상품 그림 — 사진 대신 옷을 SVG 로 그림 (상품마다 art 사양 + 고른 색).
 *   artSVG(product.art, '#222326', { c2: '#fff' })  → '<svg …>' 문자열
 * 실제 쇼핑몰에서는 상품 사진(R2 업로드)으로 바꾸면 됨 — product.image 가 있으면 화면이 그걸 씀.
 *
 * art 사양:
 *   { t:'top', sleeve:'none|short|long', len, fit, neck:'round|v|turtle|collar|hood|polo|henley|halfzip|lapel|zip|deepv',
 *     front:'zip|buttons|lapel', pocket:'kangaroo|chest|flap2|side', rib, quilt, texture:'cable|rib|fuzzy|waffle|cord',
 *     pattern:'stripe|check|dot|flower', txt, sleeveStripe, crop }
 *   { t:'pants', leg:'straight|wide|jogger|boot|shorts', denim, cargo, stripe, crease, band, texture }
 *   { t:'skirt', len:'mini|long', pleats, denim, texture, pattern }
 *   { t:'dress', sleeve, neck, collar, texture, pattern, belt }
 */
let uid = 0;

const hex = (h) => { h = h.replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const toHex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
export const shade = (c, t) => (t > 0 ? mix(c, '#ffffff', t) : mix(c, '#000000', -t));
export const lum = (c) => { const [r, g, b] = hex(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };

const P = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('') + 'Z';
const mx = (pts) => pts.map(([x, y]) => [400 - x, y]);

/* 작은 결정적 난수 — 같은 상품은 늘 같은 그림 */
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function topShapes(a) {
  const W = a.fit ? 1.1 : 1;
  const ny = 58, nx = a.neck === 'turtle' ? 176 : 168;
  const drop = a.fit ? 16 : 0;
  const sx = 200 - 84 * W, sy = 80 + drop;
  const len = a.len || (a.crop ? 300 : 405);
  const hx = 200 - (a.flare ? 92 : 80) * W;
  const ax = 200 - 78 * W, ay = 172 + drop * 0.6;
  const body = [[nx, ny], [sx, sy], [ax, ay], [hx, len]];
  const shapes = [];
  let sleeve = null;
  if (a.sleeve === 'short') sleeve = [[sx, sy], [200 - 136 * W, 150 + drop], [200 - 116 * W, 186 + drop], [ax, ay]];
  else if (a.sleeve === 'long') sleeve = [[sx, sy], [200 - 146 * W, 360], [200 - 116 * W, 374], [ax, ay]];
  if (a.sleeve === 'none') body.splice(1, 2, [sx + 18, sy - 4], [ax + 6, ay - 20], [ax + 2, ay + 4]);
  if (sleeve) { shapes.push({ d: P(sleeve), part: 'sleeve' }, { d: P(mx(sleeve)), part: 'sleeve' }); }
  const depth = { v: 92, deepv: 130, lapel: 150, round: 26, polo: 26, henley: 26, hood: 22, collar: 34, turtle: 8, halfzip: 20, zip: 24 }[a.neck || 'round'] ?? 26;
  const left = body, right = mx(body).reverse();
  const neckCurve = a.neck === 'v' || a.neck === 'deepv' || a.neck === 'lapel'
    ? `L200 ${ny + depth}Z`
    : `Q200 ${ny + depth * 1.9} ${nx} ${ny}Z`;
  const d = P([...left, ...right]).slice(0, -1) + neckCurve;
  shapes.push({ d, part: 'body' });
  return { shapes, W, ny, nx, sx, sy, len, hx, ax, ay, depth, sleeve };
}

function pantsShapes(a) {
  const leg = a.leg || 'straight';
  const hy = leg === 'shorts' ? 238 : 455;
  const o = { straight: 122, wide: 100, jogger: 138, boot: 108, shorts: 112 }[leg];
  const i = { straight: 190, wide: 197, jogger: 184, boot: 192, shorts: 199 }[leg];
  const pts = [[128, 74]];
  if (leg === 'boot') pts.push([124, 300]);
  pts.push([o, hy], [i, hy]);
  if (leg === 'boot') pts.push([188, 300]);
  pts.push([200, leg === 'shorts' ? 178 : 196]);
  const left = pts;
  const d = P([...left, ...mx(left).reverse()]);
  return { shapes: [{ d, part: 'body' }], hy, o, i, leg };
}

function skirtShapes(a) {
  const long = a.len === 'long';
  const hy = long ? 452 : 300, hx = long ? 112 : 104;
  const d = P([[142, 84], [hx, hy], [400 - hx, hy], [258, 84]]);
  return { shapes: [{ d, part: 'body' }], hy, hx };
}

function dressShapes(a) {
  const t = topShapes({ ...a, len: 214 });
  const body = t.shapes.find((s) => s.part === 'body');
  const ny = t.ny, nx = t.nx;
  const sx = t.sx, sy = t.sy;
  const left = a.sleeve === 'none'
    ? [[nx, ny], [sx + 18, sy - 4], [t.ax + 6, t.ay - 20], [t.ax + 2, t.ay + 4], [142, 214], [98, 455]]
    : [[nx, ny], [sx, sy], [t.ax, t.ay], [142, 214], [98, 455]];
  const depth = t.depth;
  const neckCurve = a.neck === 'v' ? `L200 ${ny + depth}Z` : `Q200 ${ny + depth * 1.9} ${nx} ${ny}Z`;
  body.d = P([...left, ...mx(left).reverse()]).slice(0, -1) + neckCurve;
  return { ...t, len: 455 };
}

function patternDefs(id, kind, c2, base, r) {
  if (kind === 'stripe') return `<pattern id="${id}" width="40" height="26" patternUnits="userSpaceOnUse"><rect width="40" height="9" fill="${c2}"/></pattern>`;
  if (kind === 'check') return `<pattern id="${id}" width="52" height="52" patternUnits="userSpaceOnUse"><rect width="52" height="18" fill="${c2}" opacity=".45"/><rect width="18" height="52" fill="${c2}" opacity=".45"/><path d="M0 34h52M34 0v52" stroke="${shade(base, 0.35)}" stroke-width="2" opacity=".6"/></pattern>`;
  if (kind === 'dot') return `<pattern id="${id}" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="3.6" fill="${c2}"/><circle cx="20" cy="20" r="3.6" fill="${c2}"/></pattern>`;
  if (kind === 'flower') {
    const f = (x, y, s) => [0, 72, 144, 216, 288].map((deg) => `<ellipse cx="${x}" cy="${y - 5 * s}" rx="${3 * s}" ry="${5 * s}" fill="${c2}" transform="rotate(${deg} ${x} ${y})"/>`).join('') + `<circle cx="${x}" cy="${y}" r="${2.2 * s}" fill="${shade(c2, 0.6)}"/>`;
    return `<pattern id="${id}" width="64" height="64" patternUnits="userSpaceOnUse">${f(16, 18, 1)}${f(48, 48, 0.8)}<circle cx="44" cy="14" r="2" fill="${c2}" opacity=".6"/><circle cx="12" cy="50" r="2" fill="${c2}" opacity=".6"/></pattern>`;
  }
  return '';
}

function texture(kind, base, r) {
  const dark = shade(base, lum(base) > 0.5 ? -0.22 : 0.18);
  const light = shade(base, lum(base) > 0.5 ? 0.35 : 0.12);
  let s = '';
  if (kind === 'rib') for (let x = 4; x < 400; x += 8) s += `<path d="M${x} 0V480" stroke="${dark}" stroke-width="2" opacity=".35"/>`;
  if (kind === 'cord') for (let x = 3; x < 400; x += 7) s += `<path d="M${x} 0V480" stroke="${dark}" stroke-width="3" opacity=".28"/>`;
  if (kind === 'waffle') for (let v = 0; v < 480; v += 12) s += `<path d="M0 ${v}H400M${v} 0V480" stroke="${dark}" stroke-width="1.4" opacity=".25"/>`;
  if (kind === 'cable') {
    for (const x of [150, 200, 250, 110, 290]) {
      s += `<path d="M${x - 14} 0V480M${x + 14} 0V480" stroke="${dark}" stroke-width="2" opacity=".3"/>`;
      for (let y = 0; y < 480; y += 28) s += `<path d="M${x - 10} ${y}C${x - 10} ${y + 14} ${x + 10} ${y + 10} ${x + 10} ${y + 24}M${x + 10} ${y}C${x + 10} ${y + 10} ${x + 2} ${y + 12} ${x + 1} ${y + 13}" fill="none" stroke="${dark}" stroke-width="3" opacity=".35"/>`;
    }
  }
  if (kind === 'fuzzy') for (let k = 0; k < 520; k++) {
    const x = r() * 400, y = r() * 480, a = r() * 6.28;
    s += `<path d="M${x.toFixed(0)} ${y.toFixed(0)}l${(Math.cos(a) * 5).toFixed(1)} ${(Math.sin(a) * 5).toFixed(1)}" stroke="${k % 2 ? light : dark}" stroke-width="1.6" opacity=".45" stroke-linecap="round"/>`;
  }
  if (kind === 'quilt') for (let y = 120; y < 480; y += 44) s += `<path d="M0 ${y}Q200 ${y + 10} 400 ${y}" stroke="${dark}" stroke-width="2.4" fill="none" opacity=".55"/>`;
  return s;
}

/**
 * @param {object} a art 사양
 * @param {string} color 바탕색 hex
 * @param {{c2?:string, size?:number, title?:string}} o
 */
export function artSVG(a = { t: 'top', sleeve: 'short' }, color = '#888888', o = {}) {
  const id = `g${++uid}`;
  const r = rng((a.seed || 7) + color.length * 31 + parseInt(color.slice(1), 16));
  const c2 = o.c2 || a.c2 || (lum(color) > 0.6 ? '#2a3550' : '#f3f1ea');
  const line = shade(color, lum(color) > 0.75 ? -0.3 : lum(color) > 0.4 ? -0.28 : -0.45);
  const seam = lum(color) > 0.5 ? shade(color, -0.2) : shade(color, 0.16);
  const stitch = a.denim ? '#d99b48' : seam;
  const g = a.t === 'pants' ? pantsShapes(a) : a.t === 'skirt' ? skirtShapes(a) : a.t === 'dress' ? dressShapes(a) : topShapes(a);
  const paths = g.shapes.map((s) => s.d);
  let back = '', front = '', over = '';

  // 후드 (옷 뒤쪽에 깔림)
  if (a.neck === 'hood') {
    back += `<path d="M${g.nx - 22} ${g.ny + 16}C${g.nx - 30} ${g.ny - 56} ${428 - g.nx} ${g.ny - 56} ${422 - g.nx} ${g.ny + 16}Z" fill="${color}" stroke="${line}" stroke-width="2.5"/>`;
  }
  if (a.neck === 'turtle') {
    back += `<path d="M${g.nx - 2} ${g.ny + 8}L${g.nx + 2} ${g.ny - 30}Q200 ${g.ny - 38} ${398 - g.nx} ${g.ny - 30}L${402 - g.nx} ${g.ny + 8}Z" fill="${color}" stroke="${line}" stroke-width="2.5"/>`;
    for (let x = g.nx + 6; x < 400 - g.nx; x += 8) back += `<path d="M${x} ${g.ny - 30}V${g.ny + 6}" stroke="${seam}" stroke-width="1.6" opacity=".7"/>`;
  }

  const pat = a.pattern ? patternDefs(`${id}p`, a.pattern, c2, color, r) : '';
  const tex = a.texture || (a.quilt ? 'quilt' : '');

  // ── 디테일 ──
  if (g.sleeve) {
    // 소매 끝 시보리
    if (a.rib && a.sleeve === 'long') for (const s of [1, -1]) {
      const [x1, y1] = [200 - s * (200 - (200 - 146 * g.W)), 360], [x2, y2] = [200 - s * (200 - (200 - 116 * g.W)), 374];
      const k = 0.86;
      over += `<path d="M${(x1 + (200 - s * 84 * g.W - x1) * (1 - k)).toFixed(1)} ${(y1 - 34).toFixed(1)}L${(x2 + (200 - s * 78 * g.W - x2) * (1 - k)).toFixed(1)} ${(y2 - 30).toFixed(1)}" stroke="${seam}" stroke-width="2.5"/>`;
    }
    if (a.sleeveStripe) for (const s of [1, -1]) {
      const sx = 200 - s * 84 * g.W, ex = 200 - s * 146 * g.W;
      over += `<path d="M${sx + s * 6} ${g.sy + 4}L${ex + s * 12} 360" stroke="${c2}" stroke-width="7" opacity=".95"/>`;
    }
  }
  if (a.t === 'top' || a.t === 'dress') {
    const ny = g.ny, nx = g.nx;
    if (a.rib && a.t === 'top') over += `<path d="M${g.hx} ${g.len - 22}L${400 - g.hx} ${g.len - 22}" stroke="${seam}" stroke-width="2.5"/>`;
    if (['round', 'henley', 'polo', 'hood', 'halfzip', 'zip'].includes(a.neck || 'round') && a.neck !== 'hood') {
      front += `<path d="M${nx + 8} ${ny + 4}Q200 ${ny + g.depth * 1.6} ${392 - nx} ${ny + 4}" fill="none" stroke="${seam}" stroke-width="3"/>`;
    }
    if (a.neck === 'hood') {
      front += `<path d="M${nx} ${ny}Q200 ${ny - 30} ${400 - nx} ${ny}Q200 ${ny + 44} ${nx} ${ny}Z" fill="${shade(color, -0.25)}" stroke="${line}" stroke-width="2"/>`;
      if (!a.front) front += `<path d="M188 ${ny + 26}L185 ${ny + 112}M212 ${ny + 26}L215 ${ny + 112}" stroke="${shade(c2, 0)}" stroke-width="3.5" stroke-linecap="round"/><rect x="181" y="${ny + 110}" width="8" height="12" rx="2" fill="${line}"/><rect x="211" y="${ny + 110}" width="8" height="12" rx="2" fill="${line}"/>`;
    }
    if (a.neck === 'v' || a.neck === 'deepv') front += `<path d="M${nx + 4} ${ny + 2}L200 ${ny + g.depth - 10}L${396 - nx} ${ny + 2}" fill="none" stroke="${seam}" stroke-width="5"/>`;
    if (a.neck === 'collar' || a.collar) {
      const L = [[200, ny + 32], [nx - 6, ny - 8], [nx - 22, ny + 34], [178, ny + 66]];
      front += `<path d="${P(L)}" fill="${shade(color, 0.04)}" stroke="${line}" stroke-width="2.5" stroke-linejoin="round"/><path d="${P(mx(L))}" fill="${shade(color, 0.04)}" stroke="${line}" stroke-width="2.5" stroke-linejoin="round"/>`;
    }
    if (a.neck === 'polo') {
      const L = [[200, ny + 22], [nx - 4, ny - 6], [nx - 16, ny + 26], [182, ny + 48]];
      front += `<path d="${P(L)}" fill="${color}" stroke="${line}" stroke-width="2.5"/><path d="${P(mx(L))}" fill="${color}" stroke="${line}" stroke-width="2.5"/><path d="M200 ${ny + 24}V${ny + 92}" stroke="${seam}" stroke-width="2.5"/>${[ny + 46, ny + 72].map((y) => `<circle cx="200" cy="${y}" r="4" fill="${shade(color, 0.3)}" stroke="${line}"/>`).join('')}`;
    }
    if (a.neck === 'henley') front += `<path d="M193 ${ny + 40}V${ny + 120}H207V${ny + 40}" fill="none" stroke="${seam}" stroke-width="2.5"/>${[ny + 62, ny + 88].map((y) => `<circle cx="200" cy="${y}" r="4" fill="${shade(color, 0.3)}" stroke="${line}"/>`).join('')}`;
    if (a.neck === 'lapel') {
      const L = [[nx - 2, ny - 2], [200 - 2, ny + 150], [158, ny + 112], [nx - 28, ny + 34]];
      front += `<path d="${P(L)}" fill="${shade(color, -0.06)}" stroke="${line}" stroke-width="2.5" stroke-linejoin="round"/><path d="${P(mx(L))}" fill="${shade(color, -0.06)}" stroke="${line}" stroke-width="2.5" stroke-linejoin="round"/>`;
    }
    if (a.neck === 'halfzip') front += `<path d="M200 ${ny + 30}V${ny + 140}" stroke="${shade(color, -0.4)}" stroke-width="5" stroke-dasharray="2 2"/><rect x="195" y="${ny + 30}" width="10" height="18" rx="3" fill="#c9c9c9" stroke="${line}"/>`;
    if (a.front === 'zip') front += `<path d="M200 ${ny + g.depth + 14}V${g.len - 2}" stroke="${shade(color, -0.4)}" stroke-width="5" stroke-dasharray="2 2"/><rect x="194" y="${ny + g.depth + 18}" width="12" height="22" rx="3" fill="#cfcfcf" stroke="${line}"/>`;
    if (a.front === 'buttons') {
      const top = a.neck === 'v' || a.neck === 'deepv' || a.neck === 'lapel' ? ny + g.depth - 6 : ny + 40;
      front += `<path d="M200 ${top}V${g.len - 2}" stroke="${seam}" stroke-width="2.5"/>`;
      for (let y = top + 22; y < g.len - 16; y += a.neck === 'lapel' ? 56 : 46) front += `<circle cx="${a.neck === 'lapel' ? 208 : 207}" cy="${y}" r="${a.neck === 'lapel' ? 6 : 4.5}" fill="${shade(color, lum(color) > 0.5 ? -0.3 : 0.35)}" stroke="${line}" stroke-width="1.2"/>`;
    }
    if (a.pocket === 'kangaroo') front += `<path d="M${200 - 62 * g.W} ${g.len - 34}L${200 - 50 * g.W} ${g.len - 120}H${200 + 50 * g.W}L${200 + 62 * g.W} ${g.len - 34}Z" fill="none" stroke="${seam}" stroke-width="3" stroke-linejoin="round"/>`;
    if (a.pocket === 'chest') front += `<path d="M${232} ${g.ny + 82}h38v44q-19 8-38 0z" fill="none" stroke="${seam}" stroke-width="2.5"/>`;
    if (a.pocket === 'flap2') for (const x of [130, 232]) front += `<rect x="${x}" y="${g.ny + 86}" width="40" height="46" rx="3" fill="none" stroke="${stitch}" stroke-width="2.5" stroke-dasharray="${a.denim ? '5 3' : ''}"/><path d="M${x - 2} ${g.ny + 84}h44v16h-44z" fill="${shade(color, -0.05)}" stroke="${line}" stroke-width="2"/>`;
    if (a.pocket === 'side') for (const s of [1, -1]) front += `<path d="M${200 - s * 52} ${g.len - 110}l${-s * 10} 58" stroke="${seam}" stroke-width="3"/>`;
    if (a.denim && a.t === 'top') front += `<path d="M${g.hx + 6} ${g.len - 40}H${394 - g.hx}" stroke="${stitch}" stroke-width="2.2" stroke-dasharray="5 3"/><path d="M${g.nx - 20} ${g.ny + 140}H${420 - g.nx}" stroke="${stitch}" stroke-width="2.2" stroke-dasharray="5 3"/>`;
    if (a.txt) {
      const big = a.txt.length <= 5;
      front += `<text x="200" y="${g.ny + (a.neck === 'hood' ? 150 : 122)}" text-anchor="middle" font-family="Montserrat,Arial Black,sans-serif" font-weight="900" font-size="${big ? 40 : 28}" letter-spacing="2" fill="${c2}">${a.txt}</text>`;
    }
    if (a.t === 'dress') {
      front += `<path d="M142 214Q200 222 258 214" fill="none" stroke="${seam}" stroke-width="3"/>`;
      if (a.belt) front += `<path d="M140 206Q200 216 260 206L262 222Q200 232 138 222Z" fill="${shade(color, -0.12)}" stroke="${line}" stroke-width="2"/><path d="M200 214l-18-12v24zM200 214l18-12v24z" fill="${shade(color, -0.12)}" stroke="${line}" stroke-width="2"/>`;
    }
  }
  if (a.t === 'pants') {
    back += `<rect x="126" y="46" width="148" height="30" rx="4" fill="${color}" stroke="${line}" stroke-width="2.5"/>`;
    if (a.band) { for (let x = 132; x < 272; x += 7) back += `<path d="M${x} 50v22" stroke="${seam}" stroke-width="1.6"/>`; back += `<path d="M196 76q-6 30-14 44M204 76q6 30 14 44" stroke="${c2}" stroke-width="3" fill="none" stroke-linecap="round"/>`; }
    else back += [146, 200, 254].map((x) => `<rect x="${x - 4}" y="44" width="8" height="34" rx="2" fill="${color}" stroke="${line}" stroke-width="1.6"/>`).join('') + `<circle cx="208" cy="61" r="5" fill="${a.denim ? '#c08a3e' : shade(color, 0.3)}" stroke="${line}"/>`;
    if (!a.band) front += `<path d="M200 76V150Q200 166 220 168" fill="none" stroke="${stitch}" stroke-width="2.4" stroke-dasharray="${a.denim ? '5 3' : ''}"/>`;
    if (a.denim || a.cargo || a.crease || g.leg === 'straight') front += `<path d="M134 80Q158 84 168 112M266 80Q242 84 232 112" fill="none" stroke="${stitch}" stroke-width="2.4"/>`;
    if (a.crease) front += `<path d="M${(g.o + g.i) / 2 + 2} 196L${(g.o + g.i) / 2} ${g.hy - 4}M${400 - (g.o + g.i) / 2 - 2} 196L${400 - (g.o + g.i) / 2} ${g.hy - 4}" stroke="${seam}" stroke-width="2.4"/>`;
    if (a.cargo) for (const s of [1, -1]) front += `<rect x="${s > 0 ? 104 : 254}" y="236" width="42" height="56" rx="4" fill="${shade(color, -0.04)}" stroke="${line}" stroke-width="2.2"/><path d="M${s > 0 ? 102 : 252} 232h46v16h-46z" fill="${shade(color, -0.08)}" stroke="${line}" stroke-width="2"/>`;
    if (a.stripe) for (const s of [1, -1]) front += `<path d="M${200 - s * 70} 80L${200 - s * (200 - g.o - 6)} ${g.hy - 2}" stroke="${c2}" stroke-width="8"/>`;
    if (g.leg === 'jogger') front += `<path d="M${g.o + 2} ${g.hy - 26}H${g.i - 2}M${398 - g.o} ${g.hy - 26}H${402 - g.i}" stroke="${seam}" stroke-width="2.5"/>`;
    if (a.denim) front += `<path d="M${g.o + 4} ${g.hy - 14}H${g.i - 4}M${396 - g.o} ${g.hy - 14}H${404 - g.i}" stroke="${stitch}" stroke-width="2.2" stroke-dasharray="5 3"/>`;
  }
  if (a.t === 'skirt') {
    back += `<rect x="138" y="60" width="124" height="26" rx="4" fill="${color}" stroke="${line}" stroke-width="2.5"/>`;
    if (a.pleats) for (let k = 1; k < 10; k++) { const tx = 142 + (116 / 10) * k, bx = g.hx + ((400 - 2 * g.hx) / 10) * k; front += `<path d="M${tx} 86L${bx} ${g.hy - 2}" stroke="${shade(color, -0.18)}" stroke-width="2.4"/>`; }
    if (a.denim) front += `<path d="M200 86V${g.hy - 2}" stroke="${stitch}" stroke-width="2.4" stroke-dasharray="5 3"/><path d="M146 92Q170 96 176 122M254 92Q230 96 224 122" fill="none" stroke="${stitch}" stroke-width="2.4"/><path d="M${g.hx + 6} ${g.hy - 14}H${394 - g.hx}" stroke="${stitch}" stroke-width="2.2" stroke-dasharray="5 3"/>`;
    if (a.slit) front += `<path d="M232 ${g.hy}V${g.hy - 90}" stroke="${line}" stroke-width="2.5"/>`;
  }

  const clip = `${id}c`, grad = `${id}s`;
  const fills = paths.map((d) => `<path d="${d}" fill="${color}"/>`).join('');
  const strokes = paths.map((d) => `<path d="${d}" fill="none" stroke="${line}" stroke-width="2.6" stroke-linejoin="round"/>`).join('');
  const size = o.size ? ` width="${o.size}" height="${o.size * 1.2}"` : '';
  return `<svg viewBox="0 0 400 480"${size} xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${o.title || ''}">
<defs><clipPath id="${clip}">${paths.map((d) => `<path d="${d}"/>`).join('')}</clipPath>
<linearGradient id="${grad}" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".16"/></linearGradient>
<filter id="${id}f" x="-10%" y="-10%" width="120%" height="125%"><feDropShadow dx="0" dy="10" stdDeviation="9" flood-color="#000" flood-opacity=".16"/></filter>${pat}</defs>
<g filter="url(#${id}f)">${back}${fills}</g>
<g clip-path="url(#${clip})">${pat ? `<rect width="400" height="480" fill="url(#${id}p)"/>` : ''}${texture(tex, color, r)}<rect width="400" height="480" fill="url(#${grad})"/></g>
${strokes}${over}${front}</svg>`;
}
