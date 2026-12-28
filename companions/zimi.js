/* Focus companion: Zimi, in her retro room. Works alone, without kit.js.

   Character design, name, personality set by:
   Zannatun Nayeem Zeem
   Zimi is an original character. She can't be used without Zannatun Nayeem Zeem's permission.
   Her look and her room are approved as they are; ask Zeem before changing either. */
(function () {
  'use strict';
  let ZimiRoom, Zimi;
  /* rounded corners for older TV and phone browsers */
  if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r = 0) { const m = Math.min(w, h) / 2, [a, b, c, d] = (Array.isArray(r) ? r : [r, r, r, r]).map(v => Math.min(v, m)); this.moveTo(x + a, y); this.arcTo(x + w, y, x + w, y + h, b); this.arcTo(x + w, y + h, x, y + h, c); this.arcTo(x, y + h, x, y, d); this.arcTo(x, y, x + w, y, a); this.closePath(); };
/* ---------- her retro room, drawn once. Units: 1000 wide, 900 tall. */
(function () {
  'use strict';
  const TAU = Math.PI * 2, { sin, cos, PI } = Math;
  const seeded = n => () => { n = n + 0x6D2B79F5 | 0; let q = Math.imul(n ^ n >>> 15, 1 | n); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; };
  const FLOOR = 772;
  /* the big window: nine panes the outside shows through */
  const PANES = []; for (const [y, h] of [[92, 92], [192, 176], [376, 190]]) for (const x of [138, 306, 474]) PANES.push([x, y, 160, h]);
  function room(g) {
    const r = seeded(4), box = (x, y, w, h, c, rad = 0) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, rad); g.fill(); };
    const dot = (x, y, a, c, b = a) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fill(); };
    const ln = (d, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(d)); };
    const shape = (d, c) => { g.fillStyle = c; g.fill(new Path2D(d)); };
    const lg = (x0, y0, x1, y1, ...s) => { const q = g.createLinearGradient(x0, y0, x1, y1); s.forEach(([o, c]) => q.addColorStop(o, c)); return q; };
    const rg = (x, y, a, b, ...s) => { const q = g.createRadialGradient(x, y, a, x, y, b); s.forEach(([o, c]) => q.addColorStop(o, c)); return q; };
    /* wall */
    box(0, 0, 1000, FLOOR, lg(0, 0, 0, FLOOR, [0, '#1F3335'], [1, '#35504F']));
    g.globalAlpha = .1; for (let x = 12; x < 1000; x += 25) box(x, 0, 1.5, FLOOR, '#9CC0B4'); g.globalAlpha = 1;
    /* seventies stripes run under the window, then climb */
    ['#8E3F2B', '#C4632F', '#D9983F', '#E3CDA0'].forEach((c, i) => { const o = i * 17; g.globalAlpha = .7; g.strokeStyle = c; g.lineWidth = 17.5; g.lineCap = 'butt'; g.stroke(new Path2D(`M-20 ${614 + o}L${690 - o * .3} ${614 + o}C${760 - o * .3} ${614 + o} ${720 + o * .7} ${400 + o} ${800 + o * .2} ${400 + o}L1020 ${400 + o}`)); }); g.globalAlpha = 1;
    /* wainscot, floor */
    box(0, 690, 1000, 82, lg(0, 690, 0, 772, [0, '#50382A'], [1, '#38261C'])); box(0, 686, 1000, 7, '#7A573E'); for (let x = 30; x < 1000; x += 62) box(x, 700, 44, 60, 'rgba(20,11,7,.28)', 3); box(0, 762, 1000, 10, '#5E4331');
    box(0, FLOOR, 1000, 128, lg(0, FLOOR, 0, 900, [0, '#5A3D2A'], [1, '#2C1C12']));
    for (let i = 0; i < 6; i++) { const y = FLOOR + 4 + i * i * 3.6 + i * 4; ln(`M0 ${y}L1000 ${y}`, 'rgba(20,11,6,.45)', 1.6); for (let k = 0; k < 7; k++) { const x = (k * 160 + i * 73 + r() * 30) % 1000; ln(`M${x} ${y}L${x + (x - 500) * .02} ${y + 7 + i * 7}`, 'rgba(20,11,6,.45)', 1.6); } }
    /* rug: checks and rings */
    g.save(); g.translate(392, 848); g.scale(1, .13); for (const [a, c] of [[330, '#6E2F26'], [306, '#D2A052'], [288, '#7F3A2C'], [215, '#C4632F'], [198, '#2F4C4C'], [96, '#D9B878'], [80, '#7F3A2C']]) { g.fillStyle = c; g.beginPath(); g.arc(0, 0, a, 0, TAU); g.fill(); } g.fillStyle = '#E3CDA0'; for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; if (i % 2) continue; g.beginPath(); g.arc(0, 0, 282, a, a + TAU / 40); g.arc(0, 0, 222, a + TAU / 40, a, true); g.fill(); } g.restore();
    /* window frame */
    box(120, 74, 532, 510, '#5E4130', 6); box(128, 82, 516, 494, '#7A573E', 4); for (const [x, y, w, h] of PANES) { box(x - 2, y - 2, w + 4, h + 4, '#4A3223', 2); box(x, y, w, h, '#141C38'); }
    box(100, 576, 572, 14, '#8F6749', 3); box(106, 590, 560, 5, 'rgba(10,8,8,.45)');
    /* the wall the desk stands against, seen at an angle */
    shape('M0 0L64 0L64 772L0 850Z', lg(0, 0, 64, 0, [0, '#1B2C2E'], [1, '#2B4242'])); ['#8E3F2B', '#C4632F', '#D9983F', '#E3CDA0'].forEach((c, i) => { g.globalAlpha = .55; shape(`M64 ${605 + i * 17}L64 ${622.5 + i * 17}L0 ${650.5 + i * 19}L0 ${631 + i * 19}Z`, c); }); g.globalAlpha = 1;
    shape('M64 690L64 772L0 850L0 748Z', '#3E2A1E'); shape('M64 686L64 694L0 754L0 744Z', '#7A573E'); ln('M64 0L64 772', 'rgba(8,8,8,.5)', 2);
    shape('M12 292L52 300L52 418L12 432Z', '#E5D3AE'); shape('M16 298L48 304L48 388L16 398Z', '#6E3458'); shape('M22 352C22 322 42 322 42 350Z', '#F0A04C'); shape('M16 356L48 354L48 388L16 398Z', '#241A3C'); ln('M18 410L46 402', '#C4632F', 4);
    /* crate of records, a skateboard and a guitar along the back */
    for (let i = 0; i < 9; i++) { const c = ['#C4632F', '#E3CDA0', '#7FA08F', '#8E3F2B', '#D9983F', '#55708A', '#C9756A', '#DDD0B4', '#46616A'][i]; g.save(); g.translate(496 + i * 5.2, 762); g.rotate(-.05 + i * .012); box(0, -46 - (i * 7 % 9), 4, 60, c); g.restore(); } box(490, 748, 58, 50, '#8A6040', 3); ln('M490 765L548 765M490 781L548 781', '#573A25', 3); box(510, 754, 18, 6, '#3E2919', 3);
    g.save(); g.translate(596, 786); g.rotate(.1); box(-5, -196, 10, 110, '#3A2517', 2); box(-8, -214, 16, 22, '#C4632F', 3); for (const y of [-210, -203, -196]) { dot(-10, y, 2.4, '#D8D4C8'); dot(10, y, 2.4, '#D8D4C8'); } shape('M0 -100C20 -104 30 -88 22 -70C18 -58 40 -52 36 -24C32 6 -32 6 -36 -24C-40 -52 -18 -58 -22 -70C-30 -88 -20 -104 0 -100Z', '#B4582F'); shape('M4 -60C20 -56 30 -44 26 -24C20 -10 6 -14 4 -30Z', '#EADFC9'); box(-9, -72, 18, 6, '#26282C', 1); box(-9, -46, 18, 6, '#26282C', 1); box(-10, -24, 20, 6, '#8B8C8E', 1); ln('M-2.500 -194L-2.500 -22M0 -194L0 -22M2.500 -194L2.500 -22', 'rgba(230,226,214,.55)', .7); g.restore();
    /* sideboard on the right */
    g.fillStyle = 'rgba(10,6,5,.4)'; g.beginPath(); g.ellipse(850, 836, 160, 11, 0, 0, TAU); g.fill(); ln('M724 800L716 836M972 800L980 836', '#3A2517', 9);
    box(704, 652, 288, 152, lg(704, 0, 992, 0, [0, '#8F6240'], [1, '#5B3B26']), 6); box(698, 646, 300, 11, '#A97650', 4); box(714, 666, 128, 126, '#3B2618', 4); box(852, 666, 130, 126, '#6F4A31', 4); for (let i = 0; i < 9; i++) box(858 + i * 13.6, 672, 7, 114, 'rgba(35,20,12,.4)', 3); dot(860, 729, 5, '#D9983F');
    for (let i = 0; i < 19; i++) { const h = 88 + (i * 13 % 11); box(720 + i * 6.2, 788 - h, 5, h, ['#C4632F', '#46616A', '#E3CDA0', '#8E3F2B', '#D9983F', '#7FA08F', '#55405E'][i * 5 % 7]); }
    /* record player */
    box(712, 612, 112, 32, '#B4582F', 5); box(712, 612, 112, 7, '#D98350', 4); box(716, 604, 104, 9, '#2B2224', 3); dot(806, 632, 4, '#E3CDA0'); dot(792, 632, 4, '#E3CDA0'); for (let i = 0; i < 5; i++) box(720 + i * 7, 624, 3, 14, '#6E2F1C', 1); shape('M714 604L700 536L806 536L820 604Z', 'rgba(190,220,214,.13)'); ln('M714 604L700 536L806 536', 'rgba(210,232,226,.4)', 2);
    /* television */
    ln('M900 548L872 500M906 548L936 496', '#B9B2A4', 2.4); dot(872, 500, 3, '#B9B2A4'); dot(936, 496, 3, '#B9B2A4'); box(842, 546, 146, 98, lg(842, 0, 988, 0, [0, '#A9714A'], [1, '#6A432B']), 9); box(850, 554, 104, 82, '#1B1516', 13); box(857, 560, 90, 70, '#16282B', 15); dot(970, 570, 7, '#E3CDA0'); dot(970, 590, 7, '#E3CDA0'); box(963, 604, 15, 2.5, '#2E1C12'); box(963, 610, 15, 2.5, '#2E1C12'); box(963, 616, 15, 2.5, '#2E1C12'); box(963, 622, 15, 2.5, '#2E1C12');
    /* console, pad and tapes on the floor */
    box(812, 846, 74, 16, '#CFC4AE', 3); box(812, 846, 74, 5, '#E6DCC6', 3); box(822, 854, 26, 4, '#3A3436'); dot(872, 856, 3, '#C94F3C'); ln('M812 856C780 870 780 846 752 862', '#1D1618', 2.4); box(724, 856, 34, 14, '#BDB2A0', 6); dot(733, 863, 3, '#2B2629'); dot(748, 863, 2.4, '#C94F3C'); g.save(); g.translate(934, 858); g.rotate(-.12); box(-14, -5, 28, 13, '#2B2629', 2); box(-9, -3, 18, 5, '#D9983F'); g.restore();
    /* wall shelves */
    for (const [y, x, w] of [[492, 706, 284], [352 - 72, 706, 284]]) { box(x, y, w, 10, '#8F6240', 2); box(x, y + 10, w, 4, 'rgba(10,8,8,.45)'); ln(`M${x + 24} ${y + 10}L${x + 24} ${y + 26}M${x + w - 24} ${y + 10}L${x + w - 24} ${y + 26}`, '#3A2517', 5); }
    /* boombox */
    ln('M738 432L738 416L862 416L862 432', '#8B8C8E', 5); box(724, 430, 152, 62, lg(0, 430, 0, 492, [0, '#A7A9AA'], [1, '#6B6D71']), 5); for (const x of [754, 846]) { dot(x, 463, 24, '#33353A'); dot(x, 463, 19, '#55585E'); dot(x, 463, 8, '#26282C'); } box(780, 446, 40, 9, '#E8D9B0', 1); ln('M804 447L804 454', '#C94F3C', 1.6); box(782, 462, 36, 22, '#26282C', 2); dot(792, 473, 4, '#C9C2B2'); dot(808, 473, 4, '#C9C2B2'); for (let i = 0; i < 5; i++) box(781 + i * 8, 434, 6, 5, i ? '#D8D4C8' : '#C94F3C', 1);
    /* stack of tapes */
    for (let i = 0; i < 6; i++) { box(892 + (i * 5 % 4), 480 - i * 12, 48, 11, ['#C4632F', '#E3CDA0', '#46616A', '#D9983F', '#8E3F2B', '#7FA08F'][i], 1.5); box(900 + (i * 5 % 4), 483 - i * 12, 26, 4, 'rgba(30,18,14,.4)'); }
    /* camera, radio, globe on the top shelf */
    box(722, 244, 60, 36, '#2B2629', 4); box(722, 252, 60, 14, '#6B4A35'); box(736, 236, 24, 10, '#B9B2A4', 2); dot(752, 262, 14, '#B9B2A4'); dot(752, 262, 10.500, '#17181C'); dot(749, 259, 3, '#7FA0B0');
    box(804, 226, 92, 54, '#C9756A', 11); box(811, 233, 48, 40, '#E6D5B4', 6); for (let i = 0; i < 6; i++) box(815, 238 + i * 5.4, 40, 2, '#8E5A48'); dot(878, 246, 11, '#E6D5B4'); ln('M878 246L883 239', '#8E3F2B', 2); dot(872, 268, 3.4, '#E6D5B4'); dot(885, 268, 3.4, '#E6D5B4'); ln('M890 226L914 188', '#B9B2A4', 2);
    ln('M946 218C920 226 922 266 950 268', '#A97650', 3.6); dot(948, 243, 21, '#5E8E93'); shape('M936 232C944 224 954 230 950 238C944 246 934 242 936 232ZM950 250C958 244 966 246 964 252C958 262 950 260 950 250Z', '#C9B26A'); box(942, 266, 14, 5, '#A97650'); box(932, 272, 34, 8, '#6B4A35', 3);
    /* skateboard */ g.save(); g.translate(678, 782); g.rotate(.09); box(-9, -118, 18, 118, '#C4632F', 9); box(-9, -80, 18, 8, '#D9983F'); box(-9, -67, 18, 8, '#E3CDA0'); dot(-8, -98, 5, '#E6DCC6'); dot(-8, -20, 5, '#E6DCC6'); g.restore();
  }
  /* things in front of the glass: curtains, sill, ceiling lamp */
  function front(g) {
    const box = (x, y, w, h, c, rad = 0) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, rad); g.fill(); }, dot = (x, y, a, c, b = a) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fill(); }, ln = (d, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(d)); };
    for (const m of [0, 1]) { g.save(); if (m) { g.translate(772, 0); g.scale(-1, 1); } const p = new Path2D('M88 66L172 66C176 200 168 330 146 420C140 470 146 540 154 604L92 604C96 420 90 240 88 66Z'); g.fillStyle = '#B4582F'; g.fill(p); g.save(); g.clip(p); for (let y = 0; y < 10; y++) for (let x = 0; x < 3; x++) { const X = 100 + x * 32 + (y % 2) * 16, Y = 92 + y * 56; dot(X, Y, 14, '#D9983F', 20); dot(X, Y, 9, '#8E3F2B', 14); dot(X, Y, 4, '#E3CDA0', 7); } for (const x of [100, 118, 136, 154]) { g.fillStyle = 'rgba(40,16,10,.3)'; g.fillRect(x, 60, 7, 560); } g.restore(); ln('M98 424C116 436 134 434 148 424', '#E3CDA0', 6); g.restore(); }
    ln('M76 62L696 62', '#8F6749', 7); dot(74, 62, 7, '#D9983F'); dot(698, 62, 7, '#D9983F');
    /* sill: cactus, robot, camera, tapes, lava lamp stand */
    box(372, 556, 22, 20, '#B4582F', 2); g.fillStyle = '#5D7F55'; g.fill(new Path2D('M376 557C374 530 392 530 390 557Z')); ln('M391 546C399 546 399 537 398 534', '#5D7F55', 5);
    box(430, 546, 26, 24, '#7FA08F', 3); box(434, 526, 18, 18, '#A7B8A6', 3); dot(439, 534, 2.6, '#F2B02C'); dot(447, 534, 2.6, '#F2B02C'); ln('M443 526L443 518', '#A7B8A6', 2); dot(443, 517, 2.4, '#D94F3C'); box(432, 570, 8, 6, '#46616A'); box(446, 570, 8, 6, '#46616A'); ln('M428 550L423 562M458 550L463 562', '#A7B8A6', 4); box(436, 552, 14, 8, '#2B2629', 1);
    for (let i = 0; i < 4; i++) box(496 + (i * 5 % 4), 566 - i * 10, 42, 9, ['#D9983F', '#46616A', '#C9756A', '#E3CDA0'][i], 1.500);
    /* ceiling lamp */
    ln('M262 0L262 268', '#1D1512', 4); box(253, 262, 18, 14, '#8F6749', 3);
  }
  ZimiRoom = { room, front, FLOOR, PANES };
})();
(function () {
  'use strict';
  const TAU = Math.PI * 2, { sin, cos, min, max, abs, hypot, atan2, PI, floor } = Math;
  const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => max(a, min(b, v)), ease = u => u * u * (3 - 2 * u);
  const V = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
  /* keyframes: [time, value], eased between */
  const kf = (t, k) => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t < k[i][0]) { const u = ease((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0])), a = k[i - 1][1], b = k[i][1]; return Array.isArray(a) ? V(a, b, u) : lerp(a, b, u); } return k[k.length - 1][1]; };
  /* keys may be functions, so a hand can follow something that moves */
  const K = (t, k) => { const v = q => typeof q === 'function' ? q() : q; if (t <= k[0][0]) return v(k[0][1]); for (let i = 1; i < k.length; i++) if (t < k[i][0]) { const u = ease((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0])), a = v(k[i - 1][1]), b = v(k[i][1]); return Array.isArray(a) ? V(a, b, u) : lerp(a, b, u); } return v(k[k.length - 1][1]); };
  const P = s => new Path2D(s), fill = (g, p, c) => { g.fillStyle = c; g.fill(p); }, line = (g, p, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(typeof p === 'string' ? P(p) : p); };
  const poly = (g, p, c) => { g.fillStyle = c; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); g.fill(); };
  function limb(p, n = 14, cap = .5) { /* a soft tube through [x, y, radius] points */
    const m = p.length - 1, s = []; for (let i = 0; i <= n; i++) { const f = i / n * m, k = min(m - 1, f | 0), u = f - k, a = p[max(0, k - 1)], b = p[k], c = p[k + 1], d = p[min(m, k + 2)]; s.push([0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u))); }
    const L = [], R = []; s.forEach((q, i) => { const a = s[max(0, i - 1)], b = s[min(n, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (b[1] - a[1]) / l * q[2], y = -(b[0] - a[0]) / l * q[2]; L.push([q[0] + x, q[1] + y]); R.push([q[0] - x, q[1] - y]); });
    const end = (q, z) => { const nx = (L[z][0] - q[0]) , ny = (L[z][1] - q[1]), d = z ? 1 : -1, tx = -ny * cap * d, ty = nx * cap * d, out = []; for (let i = 1; i < 8; i++) { const a = i / 8 * PI, c = cos(a) * d, e = sin(a); out.push([q[0] + nx * c * (z ? 1 : 1) + tx * e, q[1] + ny * c + ty * e]); } return out; };
    const E1 = end(s[n], n), E0 = end(s[0], 0), o = new Path2D(); [...L, ...E1, ...R.reverse(), ...E0].forEach((q, i) => i ? o.lineTo(...q) : o.moveTo(...q)); o.closePath(); return o;
  }
  const joint = (a, b, l1, l2, side) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = clamp(hypot(dx, dy), 1, l1 + l2 - .2), t = atan2(dy, dx), c = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)); return [a[0] + cos(t + c * side) * l1, a[1] + sin(t + c * side) * l1]; };

  /* ---------- the desk, in a slightly tilted view: x forward, y down, z toward us ---------- */
  const DY = 686, O = (x, y, z) => [x + .35 * z, y + .42 * z], FL = 838;
  const NB = { x0: 402, x1: 446, w: 30 }, BK = { x: 450, dx: 25, h: 54, w: 34 };
  const bkP = (h, w, a = 0) => O(BK.x + BK.dx * h - .9 * w * sin(a), DY - 3 - BK.h * h - .42 * w * sin(a), w * cos(a) - 8);
  const HOLD = O(490, DY, 27), PENREST = O(414, DY - 4, -6);
  function pen(g, x, y, a, c, len = 23) { g.save(); g.translate(x, y); g.rotate(a); line(g, `M3 0L${len} 0`, c, 3.4); line(g, 'M0 0L3 0', '#E9C79B', 2); line(g, `M${len - 2} 0L${len} 0`, 'rgba(255,255,255,.7)', 3.4); g.restore(); }
  function sheetFlip(g, pts, near, back) { /* pts(u, side): u 0 at the spine to 1 at the edge */
    const A = [], B = []; for (let i = 0; i <= 6; i++) { A.push(pts(i / 6, 0)); B.push(pts(i / 6, 1)); } poly(g, [...A, ...B.reverse()], near); line(g, 'M' + [...A].map(q => q.map(v => v.toFixed(1)).join(' ')).join('L'), back, 1);
  }
  function deskBack(g) {
    const z = 48, a = O(392, DY, -z), b = O(672, DY, -z), c = O(672, DY, z), d = O(392, DY, z);
    for (const [x, zz] of [[402, -42], [660, -42]]) { const p = O(x, DY, zz); poly(g, [[p[0], p[1]], [p[0] + 9, p[1]], [p[0] + 8, FL - 18], [p[0] + 2, FL - 18]], '#3A2517'); }
    poly(g, [a, b, c, d], '#A87047'); g.save(); g.beginPath(); [a, b, c, d].forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.clip(); for (let i = 0; i < 14; i++) { const zz = -46 + i * 7, x = 392 + (i * 97 % 170); line(g, P(`M${O(x, DY, zz)}L${O(x + 70 + i * 31 % 60, DY, zz)}`), 'rgba(70,40,22,.35)', 1.4); } g.restore();
    /* mushroom lamp, phone, flip clock */
    let [x, y] = O(640, DY, -20); g.fillStyle = 'rgba(40,20,10,.4)'; g.beginPath(); g.ellipse(x, y, 27, 9, 0, 0, TAU); g.fill(); fill(g, P(`M${x - 17} ${y + 2}C${x - 8} ${y - 10} ${x - 7} ${y - 30} ${x - 7} ${y - 44}L${x + 7} ${y - 44}C${x + 7} ${y - 30} ${x + 8} ${y - 10} ${x + 17} ${y + 2}Z`), '#D9772F'); const s = P(`M${x - 40} ${y - 42}C${x - 38} ${y - 86} ${x + 38} ${y - 86} ${x + 40} ${y - 42}C${x + 20} ${y - 34} ${x - 20} ${y - 34} ${x - 40} ${y - 42}Z`), q = g.createLinearGradient(0, y - 78, 0, y - 36); q.addColorStop(0, '#E5792F'); q.addColorStop(1, '#FFD28A'); fill(g, s, q); g.fillStyle = '#FFF0C4'; g.beginPath(); g.ellipse(x, y - 41, 38, 5, 0, 0, TAU); g.fill();
  }
  function deskFront(g, s) {
    /* front edge and legs */
    const c = O(672, DY, 48), d = O(392, DY, 48); g.fillStyle = '#744A2D'; g.fillRect(d[0], d[1], c[0] - d[0], 8); g.fillStyle = 'rgba(255,206,140,.5)'; g.fillRect(d[0], d[1], c[0] - d[0], 1.4); for (const x of [d[0] + 8, c[0] - 18]) poly(g, [[x, d[1] + 8], [x + 11, d[1] + 8], [x + 9, FL + 6], [x + 3, FL + 6]], '#6A4329');
  }
  function holder(g, pencilThere) {
    const [x, y] = HOLD; for (const [d, h, c] of [[-5, 30, '#C9756A'], [5, 26, '#7FA08F']]) pen(g, x + d * 1.5, y - h - 6, PI / 2 + d * .03, c, 26); if (pencilThere) pen(g, x - 1, y - 42, PI / 2, '#EBB23E', 30);
    fill(g, P(`M${x - 11} ${y - 22}L${x + 11} ${y - 22}L${x + 10} ${y + 2}L${x - 10} ${y + 2}Z`), '#46616A'); g.fillStyle = '#E3CDA0'; g.fillRect(x - 11, y - 15, 22, 4); g.fillStyle = '#C4632F'; g.fillRect(x - 11, y - 10, 22, 3);
  }
  const quad = (f, ...a) => a.map(q => f(...q));
  function notebook(g, s) {
    const n = (x, z, y = 0) => O(x, DY - 2 - y, z), { x0, x1, w } = NB; poly(g, quad(n, [x0 - 2, -w - 2, -1], [x1 + 2, -w - 2, -1], [x1 + 2, w + 2, -1], [x0 - 2, w + 2, -1]), '#8E3F2B'); poly(g, quad(n, [x0, -w], [x1, -w], [x1, w], [x0, w]), '#F4E9D2'); poly(g, quad(n, [x0, -w], [x1, -w], [x1, 0], [x0, 0]), '#E4D6BA');
    const rows = (z0, k, c, m) => { for (let i = 0; i < 7; i++) { const f = clamp(k - i, 0, 1), x = x1 - 5 - i * 5.4; if (f > 0) line(g, P(`M${n(x, z0)}L${n(x, z0 + 22 * f * m)}`), c, 1.3); } };
    rows(4, 7, 'rgba(70,58,80,.55)', 1); rows(-4, s.ink, 'rgba(48,40,72,.85)', -1); line(g, P(`M${n(x0, 0)}L${n(x1, 0)}`), 'rgba(80,50,40,.6)', 1.2);
    if (s.nf > 0 && s.nf < 1) sheetFlip(g, (u, k) => { const a = (1 - s.nf) * PI, b = clamp(a + sin(a) * .7 * (1 - u), 0, PI); return O(k ? x1 : x0, DY - 2 - w * u * sin(b), w * u * cos(b)); }, s.nf < .5 ? '#FFF6E2' : '#D9CBAF', '#8F7F68');
  }
  function book(g, s) {
    const b = (h, w, a) => bkP(h, w, a), W = BK.w; /* stand */
    line(g, P(`M${O(BK.x + 20, DY - 36, -8)}L${O(BK.x + 50, DY, -8)}`), '#5E3E28', 4); poly(g, quad(b, [-.04, -W - 2], [-.04, W + 2], [.05, W + 2], [.05, -W - 2]), '#5E3E28');
    const page = (sd, a = 0) => { poly(g, quad(b, [0, 0, a], [1, 0, a], [1, W * sd, a], [0, W * sd, a]), sd < 0 ? '#EADCC0' : '#F7ECD6'); for (let i = 0; i < 7; i++) line(g, P(`M${b(.86 - i * .11, 5 * sd, a)}L${b(.86 - i * .11, (i === 3 ? 18 : 29) * sd, a)}`), 'rgba(90,70,60,.5)', 1.1); };
    poly(g, quad(b, [-.03, -W - 2], [1.03, -W - 2], [1.03, 2], [-.03, 2]), '#2F5A60'); page(-1); if (s.close < .02) poly(g, quad(b, [-.03, 0], [1.03, 0], [1.03, W + 2], [-.03, W + 2]), '#2F5A60');
    if (s.pencil === 'book') { const p = b(1.14, -2 - 8 * s.close), q = b(.3, -2 - 8 * s.close); pen(g, q[0], q[1], atan2(p[1] - q[1], p[0] - q[0]), '#EBB23E', hypot(p[0] - q[0], p[1] - q[1])); }
    if (s.close < .5) page(1, s.close * PI); else { const a = s.close * PI * .98; poly(g, quad(b, [-.03, 0, a], [1.03, 0, a], [1.03, W + 2, a], [-.03, W + 2, a]), '#3C7077'); poly(g, quad(b, [.62, 9, a], [.8, 9, a], [.8, 26, a], [.62, 26, a]), '#E3CDA0'); poly(g, quad(b, [.2, 9, a], [.25, 9, a], [.25, 26, a], [.2, 26, a]), '#D9983F'); }
    if (s.bf > 0 && s.bf < 1) sheetFlip(g, (u, k) => { const a = (1 - s.bf) * PI, c = clamp(a + sin(a) * .6 * (1 - u), 0, PI); return b(k ? 1 : 0, W * u, c); }, s.bf < .5 ? '#FFF6E2' : '#DCCDB0', '#8F7F68');
  }

  /* ---------- Zimi ---------- */
  const H = {
    back: 'M262 60C205 44 140 58 102 100C88 110 72 111 56 104C57 128 70 143 85 149C66 176 44 189 20 188C28 213 50 224 68 221C54 249 36 262 11 265C25 291 52 298 73 290C63 316 46 330 21 337C42 358 72 356 93 342C89 368 77 386 58 398C85 404 111 392 125 372C127 398 121 418 108 434C141 424 167 398 177 366L262 344L330 150C337 108 310 68 262 60Z',
    face: 'M250 180L338 190C346 214 346 234 345 248C349 257 357 266 357 273C356 279 348 280 346 284C348 290 347 295 342 299C343 312 334 325 316 331C290 340 262 342 244 335Z',
    bangs: 'M236 60C306 62 350 104 356 158C360 190 356 216 344 240C340 218 332 204 322 192C320 214 310 230 296 242C298 222 294 206 286 194C288 240 280 270 262 292C280 300 288 312 292 326C272 330 262 326 256 320C258 340 252 356 242 368C214 352 190 320 182 280C172 200 180 90 236 60Z',
    lines: 'M250 74C210 110 196 170 200 232M262 86C246 130 262 160 288 190M276 80C312 110 324 150 322 188M230 100C160 110 120 160 124 220M180 130C130 180 116 250 146 300M206 240C196 290 214 330 238 360M120 96C96 110 84 130 72 146M112 200C90 210 74 214 56 214M130 260C110 280 90 288 66 288M150 310C130 330 110 344 90 350M170 330C160 360 146 374 130 382M336 120C346 140 352 170 346 206'
  };
  const RAW = { ...H }; for (const k in H) if (k !== 'lines') H[k] = P(H[k]);
  function phones(g, k, hx) { /* k 0: on the ears, 1: round the neck */
    const x = lerp(214, 262, k), y = lerp(236, 384, k), a = lerp(0, .5, k), q = sin(k * PI);
    /* band */ const bx = lerp(210, 140, k), by = lerp(56, 352, k) - q * 50; g.strokeStyle = '#1F2024'; g.lineCap = 'round'; for (const [w, c] of [[24, '#1F2024'], [13, '#7B7E84']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(x, y - lerp(30, 0, k)); g.quadraticCurveTo(lerp(196, 180, k), lerp(120, 410, k) - q * 60, bx, by); g.stroke(); }
    g.save(); g.translate(x, y); g.rotate(a); g.scale(1 + q * .05, 1); g.fillStyle = '#26272C'; g.beginPath(); g.ellipse(-6, 4, 50, 58, 0, 0, TAU); g.fill(); const r = g.createLinearGradient(-40, -50, 40, 50); r.addColorStop(0, '#6B6E74'); r.addColorStop(1, '#A9ACB1'); g.fillStyle = r; g.beginPath(); g.ellipse(0, 0, 45, 53, 0, 0, TAU); g.fill(); g.fillStyle = '#3B3D43'; g.beginPath(); g.ellipse(3, 0, 29, 36, 0, 0, TAU); g.fill(); line(g, 'M-14 18L16 -22M-4 26L24 -10M-18 2L4 -26', 'rgba(170,173,180,.6)', 5); g.restore();
  }
  function head(g, s) {
    const hair = g.createLinearGradient(380, 40, 0, 380); hair.addColorStop(0, '#8A6248'); hair.addColorStop(.45, '#5F4635'); hair.addColorStop(1, '#3F2C21');
    ahoge(g, 1, hair); for (const k of ['back']) { fill(g, H[k], hair); line(g, H[k], 'rgba(28,17,11,.75)', 7); }
    fill(g, H.back, hair); g.save(); g.clip(H.back); const d = g.createRadialGradient(230, 370, 20, 230, 370, 170); d.addColorStop(0, 'rgba(16,9,6,.8)'); d.addColorStop(1, 'rgba(16,9,6,0)'); g.fillStyle = d; g.fillRect(0, 150, 420, 340); g.restore();
    const f = g.createLinearGradient(350, 200, 240, 330); f.addColorStop(0, '#F6D2AF'); f.addColorStop(1, '#C99576'); fill(g, H.face, f); line(g, 'M345 246C349 257 357 266 357 273C356 279 348 280 346 284C348 290 347 295 342 299C343 312 334 325 316 331', 'rgba(96,54,38,.8)', 5);
    g.fillStyle = 'rgba(214,96,72,.22)'; g.beginPath(); g.ellipse(306, 294, 18, 11, 0, 0, TAU); g.fill();
    /* the eye: heavy lid, always a little sleepy */
    const o = s.eye, ty = 262 - 20 * o, ir = s.iris || 1; if (s.mouth > .03) { const m = s.mouth; g.save(); g.clip(H.face); g.fillStyle = '#5A1F22'; g.beginPath(); g.ellipse(340, 303, 13 * min(1, m * 1.300), 15 * m, -.1, 0, TAU); g.fill(); g.fillStyle = '#D9736E'; g.beginPath(); g.ellipse(341, 311 + 3 * m, 9 * m, 5 * m, 0, 0, TAU); g.fill(); g.restore(); line(g, 'M346 284C348 290 347 295 342 299', 'rgba(96,54,38,.8)', 4); } if (o > .15) { const e = P(`M292 ${ty + 8}C304 ${ty - 4} 324 ${ty - 5} 336 ${ty + 1}C336 ${lerp(ty, 280, .5)} 332 282 326 283C312 285 298 276 294 ${ty + 5}Z`); fill(g, e, '#F4EBE0'); g.save(); g.clip(e); g.fillStyle = '#2A1D1C'; g.beginPath(); g.ellipse(322 + s.look[0], 264 + s.look[1], 12 * ir, 20 * ir, 0, 0, TAU); g.fill(); g.fillStyle = '#FFF3DC'; g.beginPath(); g.arc(326 + s.look[0], 258 + s.look[1], 3.6, 0, TAU); g.fill(); g.restore(); }
    line(g, o > .15 ? `M284 ${ty + 13}C298 ${ty - 3} 322 ${ty - 6} 339 ${ty}` : 'M288 268C302 280 324 280 336 270', '#1A0F0C', 9); line(g, `M292 ${ty - 6}C304 ${ty - 16} 320 ${ty - 18} 332 ${ty - 14}`, 'rgba(110,62,44,.6)', 4);
    fill(g, H.bangs, hair); line(g, 'M356 158C360 190 356 216 344 240C340 218 332 204 322 192C320 214 310 230 296 242C298 222 294 206 286 194C288 240 280 270 262 292C280 300 288 312 292 326C272 330 262 326 256 320C258 340 252 356 242 368', 'rgba(28,17,11,.75)', 6); for (const k of ['back', 'bangs']) { g.save(); g.clip(H[k]); line(g, H.lines, 'rgba(28,17,11,.6)', 6); g.restore(); }
    line(g, 'M296 72C330 84 350 116 355 150M358 166C361 190 357 212 348 230', 'rgba(255,196,120,.75)', 6);
    if (s.ph < 1) phones(g, s.ph);
  }
  const HIP = [334, 740 - 10], HS = .3;
  const turnOf = s => s.d === undefined ? 1 : abs(s.d);
  function skeleton(s) { const H = s.hip || HIP, u = clamp((s.st || 0) * 1.2, 0, 1), k = turnOf(s), c = cos(s.lean), n = sin(s.lean), at = (x, y) => [H[0] + s.slide + (x * c - y * n) * k, H[1] + s.bob * .4 + x * n + y * c]; return { sh: at(lerp(6, -2, u), -70 - s.bob), neck: at(lerp(10, 0, u), -81 - s.bob), mid: at(lerp(-6, -2, u), -36), hip: at(0, -4), at }; }
  const headM = (g, s, k) => { g.translate(k.neck[0], k.neck[1]); g.rotate(s.tilt); g.scale(HS, HS); g.translate(-222, -352); };
  const headAt = (s, k, x, y) => { const X = (x - 222) * HS, Y = (y - 352) * HS, c = cos(s.tilt), n = sin(s.tilt); return [k.neck[0] + X * c - Y * n, k.neck[1] + X * n + Y * c]; };
  const INK = 'rgba(20,13,11,.8)';
  function arm(g, a, hand, far, fore, out = 0) {
    const l = hypot(hand[0] - a[0], hand[1] - a[1]), z = max(1, l / 92), e = out ? V(joint(a, hand, 46 * z, 48 * z, 1), joint(a, hand, 46 * z, 48 * z, -1), out) : joint(a, hand, 46 * z, 48 * z, 1), m = V(a, e, .82);
    const w = limb([fore ? [...V(e, hand, 0), 9] : [...m, 8.5], [...V(e, hand, .12), 9.5], [...V(e, hand, .6), 8.5], [...V(e, hand, 1.02), 8.8]]); fill(g, w, far ? '#A89D90' : '#EDE3D5'); line(g, w, INK, 1.8); const t = V(e, hand, .45), u = V(e, hand, .8), nx = -(hand[1] - e[1]) / l * 5, ny = (hand[0] - e[0]) / l * 5; if (!far) line(g, `M${t[0] - nx} ${t[1] - ny}L${t[0] + nx * .6} ${t[1] + ny * .6 + 2}M${u[0] - nx} ${u[1] - ny}L${u[0] + nx * .5} ${u[1] + ny * .5 + 2}`, 'rgba(92,78,68,.6)', 1.5);
    if (fore) return; const d = limb([[a[0] - 1, a[1] - 1, 11.5], [...V(a, e, .5), 13.5], [...V(a, e, .97), 16]]); fill(g, d, far ? '#1D1C22' : '#403F47'); line(g, d, INK, 1.8); if (!far) line(g, P(`M${V(a, e, .3)}L${V(a, e, .85)}`), 'rgba(15,14,18,.5)', 1.6);
  }
  const FOOT = [HIP[0] + 47, HIP[1] + 62], FOOT2 = [HIP[0] + 62, HIP[1] + 60]; /* her feet hang above the floor when she sits */
  function leg(g, far, s) {
    const H = s.hip || HIP, st = s.st || 0, F = (far ? s.f2 : s.f1) || (far ? FOOT2 : FOOT), h = [H[0] + s.slide, H[1] - 4], q = joint(h, F, lerp(54, 52, st), lerp(57, 54.5, st), -1), k = V([h[0] + (far ? 60 : 51), h[1] + 4], q, clamp(st * 4, 0, 1)), x = F[0] + s.slide * (1 - st), y = F[1]; if (far) g.translate(4 * (1 - st), -5 * (1 - st * .5));
    /* chunky shoe, toe dropping a little while it dangles */
    g.save(); g.translate(x, y); g.translate(30, 10); g.rotate(.2 * (s.toe || 0)); g.translate(-30, -10); g.rotate(.2 * (1 - st)); fill(g, P('M-17 -8C-20 4 -19 9 -17 10L39 10C43 -1 34 -9 19 -15Z'), far ? '#8D857D' : '#DDD5CB'); line(g, 'M-17 10L39 10', '#37322F', 6); line(g, 'M18 -9L25 -2M25 -8L32 -1', '#3B3431', 1.8); g.restore();
    /* baggy trousers: wide all the way, pushed out by the cargo pocket, bunched over the shoe */
    const c = far ? '#75614D' : '#AC9073', A = st > .7, w = A ? limb([[h[0] - 2, h[1] - 2, 21], [lerp(h[0], k[0], .5), lerp(h[1], k[1], .5), 23], [k[0], k[1], 24], [lerp(k[0], x, .6) - 1, lerp(k[1], y, .5), 28.5], [x + 1, y - 13, 22.5]], 24, .34) : limb([[h[0] - 6, h[1], 22], [lerp(h[0], k[0], .5), h[1] - 1, 22.5], [k[0] - 4, k[1] + 1, 21], [k[0] + 9, k[1] + 10, 13]]);
    if (!A) { const n = limb([[k[0] - 5, k[1] + 4, 20], [lerp(k[0] - 3, x, .6), lerp(k[1], y, .52), 26.5], [x + 1, y - 13, 22.5]], 14, .34); fill(g, n, c); line(g, n, INK, 1.8); }
    fill(g, w, c); line(g, w, INK, 1.8);
    line(g, `M${x - 23} ${y - 21}C${x - 10} ${y - 10} ${x + 4} ${y - 10} ${x + 12} ${y - 15}M${x + 25} ${y - 22}C${x + 18} ${y - 14} ${x + 10} ${y - 12} ${x + 2} ${y - 13}M${x - 24} ${y - 38}C${x - 14} ${y - 29} ${x - 4} ${y - 28} ${x + 4} ${y - 31}M${x + 25} ${y - 42}C${x + 20} ${y - 36} ${x + 14} ${y - 33} ${x + 8} ${y - 33}`, 'rgba(50,32,20,.55)', 1.6);
    if (!far) { g.save(); g.translate(h[0], h[1]); g.rotate(atan2(k[1] - h[1], k[0] - h[0]) + .04 * (1 - st)); const p = P('M16 -13L47 -14L48 15L15 14Z'); fill(g, p, '#7E6549'); line(g, p, INK, 1.8); line(g, 'M16 -5L47 -6M20 11L30 0M29 12L40 0M38 13L46 4', 'rgba(40,27,18,.75)', 1.5); g.restore(); }
    if (far) g.translate(-4 * (1 - st), 5 * (1 - st * .5));
  }
  function chair(g, dx = 0) { const x = HIP[0] + dx, y = HIP[1] + 19; line(g, `M${x - 26} ${y + 4}L${x - 38} ${FL + 2}M${x + 34} ${y + 4}L${x + 44} ${FL + 2}M${x - 18} ${y + 4}L${x - 22} ${FL - 12}M${x + 26} ${y + 4}L${x + 30} ${FL - 12}`, '#4A2E1D', 6); line(g, `M${x - 30} ${y}C${x - 40} ${y - 30} ${x - 46} ${y - 50} ${x - 48} ${y - 76}`, '#6A4329', 6); g.fillStyle = '#C4632F'; g.beginPath(); g.roundRect(x - 36, y - 5, 82, 12, 6); g.fill(); line(g, `M${x - 47} ${y - 78}L${x - 43} ${y - 48}`, '#C4632F', 13); line(g, `M${x - 44} ${y - 78}L${x - 40} ${y - 50}`, 'rgba(255,196,130,.35)', 3); }
  function handheld(g, p, a, T) { g.save(); g.translate(...p); g.rotate(a); g.fillStyle = '#C9BFAC'; g.beginPath(); g.roundRect(-10, -15, 20, 30, 3); g.fill(); g.fillStyle = '#A9D08A'; g.fillRect(-7, -12, 14, 12); g.fillStyle = '#4C6B45'; g.fillRect(-5 + (T * 3 | 0) % 4 * 2.500, -6, 3, 3); g.fillStyle = '#3B3436'; g.fillRect(-7, 5, 5, 2); g.fillStyle = '#B23F33'; g.beginPath(); g.arc(5, 6, 2, 0, TAU); g.fill(); g.restore(); }

  /* ---------- what she does: time in, everything's position out ---------- */
  const discs = ['#C4632F', '#5FA9A0'];
  const PAGE = 9.6, BOOKT = [5.1, 13.4]; /* the notebook and the book turn at different intervals */
  const HANDBACK = [-9, -5]; /* the hand sits behind the pen's tip */
  const bookAt = t => { const k = BOOKT.filter(q => q <= t).pop(); return k === undefined || t - k > 1.8 ? 0 : 4.9 + t - k; };
  function study(t, pt = t % PAGE, bt = bookAt(t)) { /* pt: seconds into this notebook page; bt: 4.9 to 6.7 while a book page turns */
    const wr = min(pt, 8.2) / 8.2 * 7, row = min(6, floor(wr)), f = pt < 8.2 ? wr - row : 1, back = f > .86 ? ease((f - .86) / .14) : 0, z = -4 - 22 * (min(f, .86) / .86) * (1 - back), jig = pt < 8.2 && !back ? sin(t * 19) * 1.3 : 0;
    const nf = pt > 8.4 ? clamp((pt - 8.5) / .9, 0, 1) : 0, bf = clamp((bt - 5.6) / .9, 0, 1), lift = kf(pt, [[8.1, 0], [8.4, 1], [9.3, 1], [9.6, 0]]);
    const go = kf(pt, [[8.35, 0], [9.45, 1]]), tip = pt < 8.2 ? O(NB.x1 - 5 - (row + back) * 5.4, DY - 3 + jig * .5 - back * 3 * (1 - back), z + jig) : O(lerp(NB.x1 - 5 - 7 * 5.4, NB.x1 - 5, go), DY - 3 - lift * 14, -4);
    const rest = O(NB.x0 - 2, DY - 3, 40); let near = rest;
    if (bt > 4.9) { const c = bkP(.55, BK.w * .95, (1 - ease(bf)) * PI), c0 = bkP(.55, BK.w * .95, PI); near = bt < 5.6 ? kf(bt, [[4.9, rest], [5.5, c0]]) : bt < 6.45 ? c : kf(bt, [[6.45, c], [6.7, rest]]); }
    if (pt > 8.1 && bt < 4.9) { const a = (1 - ease(nf)) * PI, c = O((NB.x0 + NB.x1) / 2, DY - 4 - NB.w * sin(a), NB.w * cos(a)); near = pt < 8.5 ? V(rest, c, ease(clamp((pt - 8.1) / .4, 0, 1))) : pt < 9.4 ? c : V(c, rest, ease((pt - 9.4) / .2)); }
    const glance = ease(clamp(sin(t * .9) * 5 - 3.6, 0, 1)), bl = (t + .7) % 4.3; 
    return { lean: .16 + sin(t * .5) * .008, slide: 0, bob: sin(t * 1.5) * .6, tilt: .1 + glance * .12 + bf * (1 - bf) * .15, eye: bl < .14 ? .1 : .7 - glance * .15, look: [glance * -1, glance * 5], ph: 0, near, far: [tip[0] + HANDBACK[0], tip[1] + HANDBACK[1]], pen: 'hand', pencil: 'holder', close: 0, ink: nf > 0 || pt > 9.4 ? 0 : wr, nf: ease(nf), bf: ease(bf), game: 0 };
  }
  const LAP = [HIP[0] + 43, HIP[1] - 46], REST = () => O(NB.x0 - 2, DY - 3, 40), RF = () => O(NB.x0 + 14, DY - 5, -20), NOTE = () => O(428, DY - 6, 20);
  const PULL = [442, 610]; /* the end of the lamp's string */
  const PEN0 = [PENREST[0], PENREST[1], -.02], POCKET = [HIP[0] + 32, HIP[1] - 8];
  const S0 = 4, NOD = 6, ALARM = 16.4; /* demo times: study, start to nod off, the timer ends */
  const handAt = (s, p) => { const k = skeleton(s); return [k.sh[0] + p[0], k.sh[1] + p[1]]; };
  const cupAt = s => headAt(s, skeleton(s), lerp(214, 262, s.ph), lerp(250, 390, s.ph));
  let BT = S0 + NOD, BP = BT % PAGE; const setBase = (t, p) => { if (t === null) return; BT = t; if (p !== null) BP = p; }, basePt = () => BP; /* where in the page she stopped */
  const base = () => { const s = study(BT, BP, 0); return { ...s, nf: 0, bf: 0 }; };
  const breath = u => .5 - .5 * cos(u / 3.4 * TAU);
  /* ---------- nodding off ---------- */
  function doze(u) {
    const s = base(), n = s.far, m = s.near, a = clamp((u - 3.4) / 1, 0, 1), br = breath(u - 3.6);
    s.lean = K(u, [[0, s.lean], [.9, .24], [1.3, .15], [2, .34], [2.35, .2], [3.5, .62]]) - br * .022 * a; s.tilt = K(u, [[0, s.tilt], [.9, .5], [1.3, .08], [2, .62], [2.35, .25], [3.5, .33]]) + br * .02 * a; s.bob = br * 2.2 * a;
    s.slide = K(u, [[2.4, 0], [3.5, -13]]); s.eye = K(u, [[0, s.eye], [.7, .1], [1, .1], [1.35, .75], [1.9, 0], [2.1, 0], [2.4, .4], [3, 0]]); s.look = [0, 4];
    s.ink = K(u, [[0, s.ink], [2.2, s.ink + .5]]); s.far = K(u, [[0, n], [1, [n[0] - 3, n[1] + 1]], [1.4, n], [2.4, [n[0] - 5, n[1] + 2]], [3.5, O(436, DY - 7, -14)]]); s.near = K(u, [[0, m], [2.4, m], [3.5, NOTE()]]);
    const p = [s.far[0] + 9, s.far[1] + 5], q = ease(clamp((u - 2.5) / .7, 0, 1)); s.pen = u < 2.5 ? 'hand' : [lerp(p[0], PEN0[0], q), lerp(p[1], PEN0[1], q), lerp(-2.2, 0, q)]; s.snore = a ? { u: u - 3.6, a } : null; return s;
  }
  /* ---------- the break, second by second ---------- */
  const T1 = { wake: 0, string: 2.5, yawn: 4.3, phones: 7, book: 9, stand: 13.1, walk: 14.4, player: 20.6, back: 26.2, sit: 31, game: 32.6, end: 40 };
  const BKO = 6.15; /* old bookmark timing sits this much later */
  const STANDX = 344, STANDY = 721, WINX = 176, PLX = 24;
  function brk(b) {
    const s = { ...doze(ALARM - NOD), snore: null, st: 0, d: 1, ch: 0 }, z = s.near, zf = s.far, i = b - BKO;
    s.shock = b < 2.4 ? clamp(b / .12, 0, 1) * (1 - clamp((b - 1.7) / .6, 0, 1)) : 0; const tr = sin(b * 47) * s.shock;
    s.lean = K(b, [[0, s.lean], [.05, s.lean], [.28, -.24], [.5, -.12], [1.7, -.1], [2.4, .08], [2.9, .3], [3.9, .3], [4.5, 0], [5.4, -.2], [6.4, -.18], [7, .04], [9, .08], [9.9, .58], [12.4, .58], [13, .2], [13.4, .3], [14, -.03]]) + tr * .012;
    s.tilt = K(b, [[0, s.tilt], [.05, s.tilt], [.26, -.16], [.6, .02], [1.7, .04], [2.4, .14], [3, -.12], [3.9, -.1], [4.6, -.05], [5.4, -.34], [6.3, -.3], [6.9, .04], [8.2, -.08], [9.9, .02], [12, .04], [13.2, .1], [14, -.03]]) + tr * .015;
    s.bob = b < .3 ? 0 : sin(b * 1.5) * .6; const hop = b > .1 && b < .55 ? sin((b - .1) / .45 * PI) * 17 : 0; s.ch = b > .1 && b < .8 ? sin((b - .1) / .7 * PI) * -5 : 0;
    s.eye = K(b, [[0, 0], [.08, 0], [.2, 1.45], [1.8, 1.4], [2.4, .8], [4.4, .6], [5, .05], [6.4, .05], [6.9, .6], [7.6, .4], [8.4, .8]]); if (b > 9 && (b + .6) % 3.9 < .14) s.eye = .1; s.iris = K(b, [[0, 1], [.2, .5], [1.7, .55], [2.4, 1]]); s.look = K(b, [[0, [0, 0]], [.4, [2, 0]], [2.4, [2, 3]], [3, [2, -7]], [3.9, [2, -5]], [5, [0, 0]], [9.9, [1, 3]], [13, [0, 0]]]);
    s.mouth = K(b, [[0, 0], [.15, .0], [.25, .5], [1.5, .4], [2.2, 0], [4.5, 0], [5.2, 1], [6.2, .95], [6.8, 0]]); s.ph = K(b, [[7.75, 0], [8.55, 1]]);
    s.hip = [HIP[0], HIP[1] - hop]; s.f1 = [FOOT[0], FOOT[1] - hop * 1.2]; s.f2 = [FOOT2[0], FOOT2[1] - hop * 1.4];
    s.slide = K(b, [[0, -13], [.3, 0], [9, 0], [9.9, 14], [12.4, 14], [13.1, 0]]);
    /* on her feet: x is where she is, w is how far she has walked */
    const rise = K(b, [[13.2, 0], [14, 1], [31, 1], [31.9, 0]]); let x = 0, gait = 0, w = 0;
    if (b > 13) {
      s.st = rise; s.ch = K(b, [[13.1, 0], [13.9, -48], [30.9, -48], [31.8, 0]]);
      const pos = K(b, [[14.75, STANDX], [16.9, WINX], [18.9, WINX], [20.6, PLX], [26.8, PLX], [30.7, STANDX]]), v = (K(b + .05, [[14.75, STANDX], [16.9, WINX], [18.9, WINX], [20.6, PLX], [26.8, PLX], [30.7, STANDX]]) - pos) / .05; gait = clamp(abs(v) / 60, 0, 1);
      const yaw = b < 20 ? clamp((b - 13.95) / .95, 0, 1) : 1 - clamp((b - 26) / .95, 0, 1); s.d = cos(ease(yaw) * PI); s.spin = sin(yaw * PI) * (yaw > 0 && yaw < 1 ? 1 : 0); s.yaw = yaw; const D = s.d < 0 ? -1 : 1, ph = pos / 19; /* short legs, quick steps */
      const tip = kf(b, [[20.6, 0], [21, 1], [22, 1], [22.5, 0], [23.6, 0], [24.2, 1], [25.6, 1], [26.1, 0]]); /* on tiptoe for the player */ s.toe = tip;
      const px = b < 14.75 || b > 30.7 ? lerp(HIP[0], STANDX, rise) : pos; s.hip = [px, lerp(HIP[1], STANDY, rise) + abs(cos(ph)) * -3.5 * gait + 2 * gait - sin(rise * PI) * 9 - tip * 9];
      const step = q => { const c = sin(ph * D + q), l = max(0, cos(ph * D + q)); return [px - 4 + c * 17 * gait, FL - 10 - l * 9 * gait]; }, m = ease(clamp(rise * 1.200, 0, 1)); const A = step(0), Bf = step(PI); Bf[0] += 15 * (1 - gait);
      s.f1 = V(FOOT, A, m); s.f2 = V(FOOT2, Bf, m); if (m > 0 && m < 1) { s.f1[1] -= sin(m * PI) * 7; s.f2[1] -= sin(m * PI) * 3; }
      if (s.spin) { s.f1[1] -= max(0, sin(s.yaw * TAU)) * 6; s.f2[1] -= max(0, -sin(s.yaw * TAU)) * 6; }
      s.loose = b > 13.95 && b < 31.05; const sw = sin(ph * D) * 22 * gait; x = px;
      /* the disc swap, about five seconds */
      const y = b - 20.7;
      s.lean = b < 14 ? s.lean : K(b, [[14, -.01], [17, -.01], [18.9, -.02], [20.6, 0], [21, .16], [22.1, .14], [22.7, .24], [23.6, .24], [24.4, .14], [25.6, .16], [26.2, -.01], [30.7, -.01], [31.4, .2], [31.9, .05], [32.6, -.08]]) + gait * .01;
      s.tilt = b < 14 ? s.tilt : K(b, [[14, -.03], [16.8, -.03], [17.4, -.24], [18.5, -.22], [19, -.03], [20.6, -.03], [21, .14], [22.7, .1], [24.4, .16], [25.8, .12], [26.4, -.03], [30.7, -.03], [31.9, .05], [33.6, .2]]) + sin(ph * 2) * .02 * gait;
      s.look = K(b, [[14, [0, 0]], [17.3, [1, -5]], [18.6, [1, -4]], [19.2, [0, 0]], [20.9, [0, 5]], [26, [0, 5]], [26.5, [0, 0]], [32.6, [0, 0]], [33.6, [-1, 5]]]); s.eye = (b + .6) % 3.9 < .14 ? .1 : K(b, [[14, .8], [17.2, 1], [18.6, 1], [19.2, .75]]);
      const k = skeleton(s), hang = q => [k.sh[0] + (5 + q) * abs(s.d), k.sh[1] + 89 - abs(q) * .16], L = p => [px + (p[0] - px) * -1, p[1]]; /* L: a place in the room, seen from the way she faces */
      const PLAT = L([720 - 772, 598]), ARM = L([720 - 792, 592]), SHELF = L([720 - 762, 716]), UP = L([720 - 776, 582]);
      s.near = K(b, [[13.1, REST], [13.9, hang(4)], [14.4, hang(-sw)], [16.8, hang(-sw)], [18.9, hang(-sw)], [20.5, hang(-sw)], [21, ARM], [21.4, PLAT], [21.6, PLAT], [22, UP], [22.7, SHELF], [23.1, SHELF], [23.500, SHELF], [24.2, UP], [24.7, PLAT], [24.9, PLAT], [25.3, ARM], [25.6, ARM], [26.2, hang(-sw)], [30.8, hang(-sw)], [31.9, POCKET], [32.7, POCKET], [33.5, LAP]]); if (b > 13.9 && b < 20.500 || b > 26.2 && b < 30.8) s.near = hang(-sw);
      s.far = K(b, [[13.1, RF], [13.9, hang(6)], [14.4, hang(sw + 4)], [20.500, hang(sw + 4)], [21.4, [PLAT[0] - 14, PLAT[1] + 6]], [22, hang(8)], [26.2, hang(sw + 4)], [30.8, hang(sw + 4)], [31.9, [HIP[0] + 48, HIP[1] - 22]], [33.5, [LAP[0] + 3, LAP[1] + 12]]]); if (b > 14.4 && b < 20.500 || b > 26.2 && b < 30.8) s.far = hang(sw + 4);
      s.disc = b > 21.600 && b < 23 ? { c: discs[0], q: clamp((b - 22.300) / .5, 0, 1), cut: b > 22.7 ? clamp((b - 22.7) / .3, 0, 1) : 0 } : b > 23.2 && b < 24.700 ? { c: discs[1], q: 1 - clamp((b - 23.900) / .5, 0, 1), cut: 1 - clamp((b - 23.2) / .3, 0, 1) } : null;
      if (b > 33.500) { s.near = [LAP[0], LAP[1] + sin(b * 7) * .5]; s.far = [LAP[0] + 3, LAP[1] + 12 + sin(b * 5.3) * .5]; } s.game = b > 32.5 ? 1 : 0; s.pencil = 'book'; s.close = 1; s.pen = PEN0;
      s.pull = 0; s.on = 1; s.swing = 0; return s;
    }
    /* in the chair: fright, string, yawn, headphones, bookmark */
    const spine = bkP(.98, 0), edge = bkP(.6, BK.w), c = K(b, [[5.5 + BKO, 0], [6.4 + BKO, 1]]), hold = () => [PULL[0] - 2, PULL[1] - 4 + s.pull * 20];
    s.pull = K(b, [[3.35, 0], [3.65, 1], [3.8, 1], [4, 0]]); s.on = ease(clamp((b - 3.62) / .22, 0, 1)); s.swing = b > 3.95 ? sin((b - 3.95) * 5) * exp3(b - 3.95) : 0;
    const scare = () => { const q = handAt(s, [40, 6]); return [q[0] + sin(b * 41) * 1.6 * s.shock, q[1] + cos(b * 37) * 1.6 * s.shock]; }, mouthH = () => headAt(s, skeleton(s), 396, 346);
    s.near = K(b, [[0, z], [.06, z], [.3, scare], [1.700, scare], [2.500, NOTE], [3.2, hold], [3.95, hold], [4.7, mouthH], [6.4, mouthH], [7, () => handAt(s, [40, 60])], [7.65, () => cupAt(s)], [8.6, () => cupAt(s)], [3.75 + BKO, [HOLD[0] - 2, HOLD[1] - 40]], [3.9 + BKO, [HOLD[0] - 2, HOLD[1] - 40]], [4.3 + BKO, [HOLD[0] - 12, HOLD[1] - 66]], [4.8 + BKO, [spine[0], spine[1] - 14]], [5.05 + BKO, [spine[0] - 1, spine[1] - 4]], [5.45 + BKO, edge], [6.45 + BKO, bkP(.6, BK.w, PI)], [13.1, REST]]);
    if (i > 5.45 && i < 6.45) s.near = bkP(.6, BK.w, c * PI);
    s.far = K(b, [[0, zf], [.06, zf], [.3, () => handAt(s, [46, -8])], [1.7, () => handAt(s, [46, -8])], [2.5, RF], [4.5, RF], [5.4, () => handAt(s, [22, -82])], [6.2, () => handAt(s, [14, -86])], [7, RF]]);
    s.close = c; s.pencil = i < 3.85 ? 'holder' : i < 5.05 ? 'hand' : 'book'; s.game = 0; s.pen = PEN0; if (b > .08 && b < .8) { const u = (b - .08) / .72; s.pen = [PEN0[0], PEN0[1] - sin(u * PI) * 26, u * TAU]; } return s;
  }
  const exp3 = u => Math.exp(-u * 1.3);
  /* ---------- back to work: game away, book open, headphones on, light off ---------- */
  function resume(r) {
    const s0 = base(), g0 = brk(T1.end), s = { ...s0, d: 1, st: 0, ch: 0, snore: null }, o = 6.45 - clamp((r - 1.2) / 3.1, 0, 1) * 3.75; /* the bookmark steps, backwards */
    s.lean = K(r, [[0, g0.lean], [1.2, .2], [1.8, .58], [4.2, .58], [5.2, .1], [6.6, .3], [7.6, .3], [9.2, s0.lean]]); s.slide = K(r, [[1.2, 0], [1.8, 14], [4.2, 14], [5, 0]]); s.tilt = K(r, [[0, g0.tilt], [1.2, .05], [4.4, .02], [6, -.06], [7.2, -.12], [8, -.06], [9.2, s0.tilt]]);
    s.eye = (r + .5) % 3.6 < .14 ? .1 : .8; s.look = K(r, [[0, [-1, 5]], [1, [0, 0]], [6.2, [0, 0]], [7, [2, -7]], [7.7, [2, -4]], [8.4, [0, 4]], [9.2, s0.look]]); s.ph = K(r, [[5.1, 1], [5.9, 0]]);
    s.close = kf(o, [[5.5, 0], [6.4, 1]]); s.pencil = o < 3.85 ? 'holder' : o < 5.05 ? 'hand' : 'book'; s.game = r < .75 ? 1 : 0; s.pull = K(r, [[7.05, 0], [7.35, 1], [7.5, 1], [7.7, 0]]); s.on = 1 - ease(clamp((r - 7.32) / .22, 0, 1)); s.swing = r > 7.65 ? sin((r - 7.65) * 5) * exp3(r - 7.65) : 0;
    const spine = bkP(.98, 0), HP = [HOLD[0] - 2, HOLD[1] - 40], hold = () => [PULL[0] - 2, PULL[1] - 4 + s.pull * 20], p = [PEN0[0] - 9, PEN0[1] - 5];
    s.near = K(r, [[0, g0.near], [.7, POCKET], [.8, POCKET], [1.2, bkP(.6, BK.w, PI)]]); if (r > 1.2) s.near = o > 5.45 ? bkP(.6, BK.w, s.close * PI) : kf(o, [[2.7, HP], [3.9, HP], [4.3, [HOLD[0] - 12, HOLD[1] - 66]], [4.8, [spine[0], spine[1] - 14]], [5.05, [spine[0] - 1, spine[1] - 4]], [5.45, bkP(.6, BK.w)]]);
    if (r > 4.1) s.near = K(r, [[4.1, HP], [5, () => cupAt(s)], [5.95, () => cupAt(s)], [6.95, hold], [7.65, hold], [8.6, s0.near]]); s.far = K(r, [[0, g0.far], [1.2, RF], [7.9, RF], [8.5, p], [8.7, p], [9.4, s0.far]]); s.pen = r > 8.6 ? 'hand' : PEN0; return s;
  }
  const RES = 9.4;
  function disc(g, p, d) { const o = d.cut >= 1 ? 0 : 1; if (!o) return; g.save(); if (d.cut > 0) { g.beginPath(); g.rect(p[0] - 60, p[1] - 80, 120, 80 + 34 * (1 - d.cut)); g.clip(); } g.translate(p[0] + 10, p[1] + 2); const rx = lerp(40, 8, d.q), ry = lerp(9, 38, d.q); g.fillStyle = '#17151A'; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.fill(); line(g, `M${-rx * .75} 0A${rx * .75} ${ry * .75} 0 0 1 ${rx * .75} 0`, 'rgba(255,240,210,.35)', 1.4); g.fillStyle = d.c; g.beginPath(); g.ellipse(0, 0, rx * .34, ry * .34, 0, 0, TAU); g.fill(); g.restore(); }

  /* ---------- turning round: every point has a forward and a sideways place, and the turn mixes them ---------- */
  const CX = 222;
  function ahoge(g, c, hair) { const p = limb([[CX + 26 * c, 74, 17], [CX + 5 * c, 26, 16], [CX + 20 * c, -14, 10.5], [CX + 66 * c, lerp(-46, -36, c), 1.6]], 16, .4); fill(g, p, hair); line(g, p, 'rgba(28,17,11,.75)', 7); }
  const mapPath = (d, f) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => f(+x, +y).map(v => v.toFixed(1)).join(' '));
  const morph = (a, b, k) => { const n = b.match(/-?[\d.]+/g); let i = 0; return a.replace(/-?[\d.]+/g, v => lerp(+n[i++], +v, k).toFixed(1)); };
  const round = (c, q, m) => (x, y) => { const f = x - CX, r = y < 190 ? 138 * Math.sqrt(max(0, 1 - ((y - 190) / 134) ** 2)) : 138, s = .8 * Math.sqrt(max(0, r * r - f * f)); const d = f * q + s * c * m; return [d < 0 && r > 0 ? CX - m * r * Math.sqrt(c * c + .64 * q * q) : CX + f * c - s * q * m, y]; };
  const FACE1 = 'M250 180L338 190C346 214 346 234 345 248C349 257 357 266 357 273C356 279 348 280 346 284C348 290 347 295 342 299C343 312 334 325 316 331C290 340 262 342 244 335C242 318 241 300 242 280C243 245 246 210 250 180Z', FACE0 = 'M136 180L308 180C313 200 314 216 313 232C312 246 311 256 308 266C305 276 301 283 296 289C291 296 285 302 278 307C268 315 256 323 243 328C229 333 215 333 201 328C188 323 176 315 166 307C120 270 128 215 136 180Z';
  const FACE34 = 'M182 180L334 186C338 206 336 226 329 244C327 252 332 262 332 271C332 281 328 289 322 296C315 304 307 311 297 318C285 327 270 332 255 331C238 331 224 327 212 318C205 313 199 307 194 299C180 270 178 220 182 180Z';
  /* front, three-quarter and side face are three drawings; a is 0 at the front and 1 at the side */
  const faceAt = a => a < .5 ? morph(FACE34, FACE0, a * 2) : morph(FACE1, FACE34, Math.pow(a * 2 - 1, 1.25));
  function eye3(g, x, y, k, m, p, s) { /* k: how much of its width shows; m: side of the inner corner; p: 0 front shape, 1 side shape */
    const o = clamp(s.eye, 0, 1), ty = y - 20 * o, X = v => x + v * k * m, W = (...n) => { let r = ''; for (let i = 0; i < n.length; i += 4) r += `${X(lerp(n[i], n[i + 2], p)).toFixed(1)} ${lerp(n[i + 1], n[i + 3], p).toFixed(1)} `; return r; };
    if (o > .15) { const e = P(`M${W(-24, ty + 6, -20, ty + 8)}C${W(-12, ty - 5, -8, ty - 4, 12, ty - 5, 12, ty - 5, 22, ty + 3, 24, ty + 1)}C${W(20, y + 8, 24, lerp(ty, y + 18, .5), 12, y + 19, 20, y + 20, 0, y + 20, 14, y + 21)}C${W(-12, y + 19, 0, y + 23, -22, y + 8, -14, y + 14, -24, ty + 6, -20, ty + 8)}Z`);
      fill(g, e, '#F4EBE0'); g.save(); g.clip(e); const ix = X(lerp(1, 10, p)) + s.look[0] * p; g.fillStyle = '#2A1D1C'; g.beginPath(); g.ellipse(ix, y + 2 + s.look[1] * p, lerp(13, 12, p) * lerp(k, 1, .25), 20, 0, 0, TAU); g.fill(); g.fillStyle = '#FFF3DC'; g.beginPath(); g.arc(ix + lerp(2, 4, p) * min(1, k * 1.2), y - 4, 3.6 * lerp(k, 1, .5), 0, TAU); g.fill(); g.restore(); }
    line(g, o > .15 ? `M${W(-29, ty + 9, -28, ty + 13)}C${W(-14, ty - 7, -14, ty - 3, 12, ty - 7, 10, ty - 6, 24, ty + 3, 27, ty)}` : `M${W(-24, y + 4, -24, y + 6)}C${W(-12, y + 15, -10, y + 18, 10, y + 15, 12, y + 18, 22, y + 4, 24, y + 8)}`, '#1A0F0C', 9); line(g, `M${W(-20, ty - 7, -20, ty - 6)}C${W(-10, ty - 16, -8, ty - 16, 6, ty - 17, 8, ty - 18, 16, ty - 11, 20, ty - 14)}`, 'rgba(110,62,44,.6)', 4);
  }
  function head3(g, s, c, q, part) {
    const hair = g.createLinearGradient(lerp(CX, 380, c), 40, lerp(CX, 0, c), 380); hair.addColorStop(0, '#8A6248'); hair.addColorStop(.45, '#5F4635'); hair.addColorStop(1, '#3F2C21'); const ink = 'rgba(28,17,11,.75)';
    if (part === 'back') { /* the back of the hair opens out to both sides */
      ahoge(g, c, hair); const L = P(mapPath(RAW.back, (x, y) => [CX + (x - CX) * lerp(.86, 1, c), y])), R = P(mapPath(RAW.back, (x, y) => [CX - (x - CX) * .86 * q, y]));
      for (const p of [R, L]) line(g, p, ink, 7); for (const p of [R, L]) { fill(g, p, hair); g.save(); g.clip(p); const d = g.createRadialGradient(CX + 8 * c, 370, 20, CX + 8 * c, 370, 170); d.addColorStop(0, 'rgba(16,9,6,.8)'); d.addColorStop(1, 'rgba(16,9,6,0)'); g.fillStyle = d; g.fillRect(-60, 150, 560, 340); g.restore(); }
      for (const [p, f] of [[R, x => CX - (x - CX) * .86 * q], [L, x => CX + (x - CX) * lerp(.86, 1, c)]]) { g.save(); g.clip(p); line(g, mapPath(RAW.lines, (x, y) => [f(x), y]), 'rgba(28,17,11,.42)', 6); g.restore(); } return;
    }
    const a = 1 - Math.acos(clamp(c, 0, 1)) / (PI / 2), F = P(faceAt(a)), f = g.createLinearGradient(lerp(CX, 350, c), 200, lerp(CX, 240, c), 330); f.addColorStop(0, '#F6D2AF'); f.addColorStop(1, '#C99576'); fill(g, F, f); line(g, F, 'rgba(96,54,38,.75)', 5);
    /* the middle of the face slides round the head; the far eye narrows and goes behind the nose bridge */
    const mid = CX + 90 * c - 20 * c * q, gap = 42 * q + 20 * c * q, nx = mid - gap, fx = mid + gap - 5 * c * q, vis = clamp((q * .916 - c * .46) / .916, 0, 1), far = Math.pow(vis, .55);
    g.save(); g.clip(F); g.fillStyle = `rgba(120,62,40,${.2 * (1 - a * a)})`; g.fillRect(60, 170, 320, 62);
    for (const [x, w, k] of [[mid - 58 * q - 6 * c, 18, 1], [mid + 56 * q, 18 * far, far]]) { g.fillStyle = `rgba(214,96,72,${.22 * k})`; g.beginPath(); g.ellipse(x, 294, max(w, .1), 11, 0, 0, TAU); g.fill(); }
    if (vis > .04) eye3(g, fx, 262, far, -1, 0, s); eye3(g, nx, 262, 1, 1, clamp(a * 2 - 1, 0, 1), s);
    const nose = clamp((.86 - c) / .2, 0, 1); if (nose) { g.fillStyle = `rgba(150,84,60,${.45 * nose})`; g.beginPath(); g.ellipse(mid + 14 * c, 284, 5, 2.6, 0, 0, TAU); g.fill(); } g.restore();
    /* the lock on the far side of her face, so the forehead is never bare */
    const lk = clamp(min(c / .35, q / .35), 0, 1), ex = a < .5 ? lerp(312, 333, a * 2) : lerp(333, 340, a * 2 - 1), ly = lerp(300, 244, clamp(a * 2 - 1, 0, 1)), ht = ly - 170;
    if (lk > .02) { const p = P(`M${ex - 60} 120C${ex - 10} 124 ${ex + 14 * lk} 168 ${ex + 12 * lk} ${170 + ht * .45}C${ex + 11 * lk} ${170 + ht * .75} ${ex + 4 * lk} ${ly - 8} ${ex - 8 * lk} ${ly}C${ex - 2 * lk} ${170 + ht * .8} ${ex - 8 * lk} ${170 + ht * .6} ${ex - 10 * lk} ${170 + ht * .42}C${ex - 16 * lk} ${170 + ht * .5} ${ex - 24 * lk} 226 ${ex - 34 * lk} 232C${ex - 26 * lk} 210 ${ex - 40} 176 ${ex - 60} 120Z`); line(g, p, ink, 5); fill(g, p, hair); }
    /* fringe and side locks, wrapped round the head: the far half first */
    const B = [P(mapPath(RAW.bangs, round(c, q, -1))), P(mapPath(RAW.bangs, round(c, q, 1)))]; if (q > .12) { g.save(); g.beginPath(); g.rect(-100, -100, 700, lerp(480, 392, clamp(c / .2, 0, 1)) - 110 * clamp((c - .6) / .25, 0, 1)); g.clip(); fill(g, B[0], hair); g.clip(B[0]); line(g, B[0], ink, 9); g.restore(); } fill(g, B[1], hair); line(g, B[1], `rgba(28,17,11,${(.75 * clamp((1 - c) * 7, 0, 1)).toFixed(3)})`, 5); fill(g, B[1], hair); if (q > .12) { g.save(); g.clip(B[0]); line(g, mapPath(RAW.lines, round(c, q, -1)), 'rgba(28,17,11,.5)', 6); g.restore(); } g.save(); g.clip(B[1]); line(g, mapPath(RAW.lines, round(c, q, 1)), 'rgba(28,17,11,.55)', 6); g.restore(); if (c > .8) line(g, mapPath('M296 72C330 84 350 116 355 150M358 166C361 190 357 212 348 230', round(c, q, 1)), `rgba(255,196,120,${(.75 * (c - .8) / .2).toFixed(3)})`, 6);
    /* headphones resting on the collar */
    const cup = (x, y, k, a) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#26272C'; g.beginPath(); g.ellipse(-6 * c, 4, 50 * k, 58, 0, 0, TAU); g.fill(); const r = g.createLinearGradient(-40, -50, 40, 50); r.addColorStop(0, '#6B6E74'); r.addColorStop(1, '#A9ACB1'); g.fillStyle = r; g.beginPath(); g.ellipse(0, 0, 45 * k, 53, 0, 0, TAU); g.fill(); g.fillStyle = '#3B3D43'; g.beginPath(); g.ellipse(3 * c, 0, 29 * k, 36, 0, 0, TAU); g.fill(); g.save(); g.scale(k, 1); line(g, 'M-14 18L16 -22M-4 26L24 -10M-18 2L4 -26', 'rgba(170,173,180,.6)', 5); g.restore(); g.restore(); };
    if (c > .25) for (const [w, col] of [[24, '#1F2024'], [13, '#7B7E84']]) { g.lineWidth = w; g.strokeStyle = col; g.lineCap = 'round'; g.beginPath(); g.moveTo(CX + 40 * c - 52 * q, 384); g.quadraticCurveTo(CX - 42 * c - 60 * q, 410, CX - 82 * c - 40 * q, 352); g.stroke(); }
    if (q > .15) cup(CX + 40 * c + 54 * q, 384, lerp(.5, .92, q), -.35 * q + .3 * c); cup(CX + 40 * c - 54 * q, 384, lerp(.92, 1, c), lerp(.35, .5, c));
  }
  const mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), k)).toString(16).padStart(2, '0')).join('');
  function leg3(g, far, s, c, q) {
    const m = far ? 1 : -1, H = s.hip, F = far ? s.f2 : s.f1, tr = 0, ty = far ? -2.5 * c : 0, h = [H[0] + m * 11 * q + tr, H[1] - 4 + ty], x = H[0] + (F[0] - H[0]) * c + m * 19 * q + tr, y = F[1] + ty, k = [lerp(h[0], x, .5) + 3 * c, (h[1] + y) / 2];
    g.save(); g.translate(x, y); const sh = P(morph('M-17 -8C-20 4 -19 9 -17 10L39 10C43 -1 34 -9 19 -15Z', 'M-18 -10C-23 2 -22 9 -18 10L18 10C22 9 23 2 18 -10Z', c)); fill(g, sh, mix('#DDD5CB', '#8D857D', far ? c : 0)); line(g, `M${lerp(-18, -17, c)} 10L${lerp(18, 39, c)} 10`, '#37322F', 6); if (q > .5) line(g, 'M-8 -3L8 -3M-9 2L9 2', '#3B3431', 1.8); else line(g, `M${18 * c} -9L${25 * c} -2M${25 * c} -8L${32 * c} -1`, '#3B3431', 1.8); g.restore();
    const col = mix('#AC9073', '#75614D', far ? c : 0), w = limb([[h[0] - 2 * c, h[1] - 2, lerp(17, 21, c)], [lerp(h[0], k[0], .5) + m * 1.5 * q, lerp(h[1], k[1], .5), lerp(19, 23, c)], [k[0] + m * 2 * q, k[1], lerp(21, 24, c)], [lerp(k[0], x, .6) - c + m * 2 * q, lerp(k[1], y, .5), lerp(25, 28.5, c)], [x + c, y - 13, lerp(21, 22.5, c)]], 24, .34); fill(g, w, col); line(g, w, INK, 1.8);
    line(g, `M${x - 21} ${y - 21}C${x - 10} ${y - 10} ${x + 4} ${y - 10} ${x + 12} ${y - 15}M${x + 22} ${y - 22}C${x + 16} ${y - 14} ${x + 9} ${y - 12} ${x + 2} ${y - 13}M${x - 21} ${y - 38}C${x - 14} ${y - 29} ${x - 4} ${y - 28} ${x + 4} ${y - 31}`, 'rgba(50,32,20,.55)', 1.6);
    const pk = far ? .55 * q : lerp(.55, 1, c); if (pk > .1) { g.save(); g.translate(h[0] + m * 15 * q, h[1] + 31); g.rotate(atan2(-(k[0] - h[0]), k[1] - h[1]) * c); g.scale(pk * (far ? 1 : -1), 1); const p = P('M-14 -15L14 -16L15 16L-13 16Z'); fill(g, p, '#7E6549'); line(g, p, INK, 1.8); line(g, 'M-14 -8L14 -8M-10 12L2 -3M0 13L12 0', 'rgba(40,27,18,.75)', 1.5); g.restore(); }
  }
  function turned(g, s, T) {
    const c = abs(s.d), q = Math.sqrt(1 - c * c), k = skeleton(s), X = s.hip[0], A = (hand, m) => [[k.sh[0] + m * 19 * q + (m > 0 ? 7 * c : 0), k.sh[1] + (m > 0 ? c : 0) + 2 * q], [k.sh[0] + (hand[0] - k.sh[0]) + m * 31 * q, hand[1] - 2 * q]], fa = A(s.far, 1), na = A(s.near, -1), front = q > .75;
    leg3(g, true, s, c, q); if (!front) arm(g, ...fa, c > .5, false, q * q); g.save(); headM(g, s, k); head3(g, s, c, q, 'back'); g.restore(); leg3(g, false, s, c, q);
    const t = limb([[k.hip[0] - 2 * c, k.hip[1] - 2, lerp(27, 21.5, c)], [k.mid[0], k.mid[1], lerp(24, 18, c)], [k.sh[0] - 2 * c, k.sh[1] + 6, lerp(22, 15, c)], [k.neck[0] - c, k.neck[1] + 5, lerp(10, 8, c)]], 18), w = g.createLinearGradient(k.mid[0] + 22, 0, k.mid[0] - 24, 0); w.addColorStop(0, mix('#3A3940', '#56545E', c)); w.addColorStop(.5, mix('#403F47', '#34333A', c)); w.addColorStop(1, mix('#3A3940', '#1D1C22', c)); fill(g, t, w); line(g, t, INK, 1.8);
    if (front) arm(g, ...fa, false, false, q * q); if (c < .75) arm(g, ...na, false);
    const n = V(k.sh, k.neck, .3), nx = n[0] + 15 * c, ny = n[1] + 25; if (front || c < .75) line(g, `M${n[0] - 11 * q + 8 * c} ${n[1] + 2}L${nx} ${ny - 5}L${n[0] + 11 * q + 8 * c} ${n[1] + 2}`, '#A9A7A6', 1.5);
    g.save(); headM(g, s, k); head3(g, s, c, q, 'front'); g.restore(); line(g, `M${nx} ${ny + 1}l0 7l-3 5M${nx} ${ny + 8}l3 5M${nx - 4} ${ny + 4}l8 0`, '#F2B02C', 2.6); g.fillStyle = '#F2B02C'; g.beginPath(); g.arc(nx, ny - 2, 4.6, 0, TAU); g.fill();
    if (c >= .75) arm(g, ...na, false);
  }
  function zimi(g, s, T) {
    if (s.d !== undefined && s.d !== 1) { const X = s.hip[0]; g.translate(X, 0); g.scale(s.d < 0 ? -1 : 1, 1); g.translate(-X, 0); if (abs(s.d) < .9995) { turned(g, s, T); return () => {}; } }
    const k = skeleton(s), near = s.near, lay = s.far[1] > k.sh[1] + 4 && !s.loose; { const w = sin(T * 2.1) * 3.2 * (1 - (s.st || 0)) * (s.snore ? 1 - .85 * s.snore.a : 1) * (1 - (s.shock || 0)), a = s.f1 || FOOT, b = s.f2 || FOOT2; s.f1 = [a[0] + w, a[1] - abs(w) * .2]; s.f2 = [b[0] - w, b[1] - abs(w) * .2]; }
    if (!s.loose) chair(g, s.ch); leg(g, true, s); g.save(); arm(g, [k.sh[0] + 7, k.sh[1] + 1], s.far, true); g.restore(); 
    g.save(); headM(g, s, k); g.restore();
    /* slim body under a loose tee */
    leg(g, false, s); const t = limb([[k.hip[0] - 2, k.hip[1] - 2, 21.5], [k.mid[0], k.mid[1], 18], [k.sh[0] - 2, k.sh[1] + 6, 15], [k.neck[0] - 1, k.neck[1] + 5, 8]], 18), q = g.createLinearGradient(k.mid[0] + 20, 0, k.mid[0] - 22, 0); q.addColorStop(0, '#56545E'); q.addColorStop(.5, '#34333A'); q.addColorStop(1, '#1D1C22'); fill(g, t, q); line(g, t, INK, 1.8); line(g, P(`M${k.at(6, -8)}Q${k.at(-4, -17)} ${k.at(-13, -15)}M${k.at(4, -25)}Q${k.at(-6, -33)} ${k.at(-14, -29)}`), 'rgba(12,11,14,.6)', 1.6);
    g.save(); headM(g, s, k); head(g, s); if (s.ph >= 1) phones(g, 1); g.restore();
    /* the little yellow figure */
    const n = V(k.sh, k.neck, .3), sw = sin(T * 1.500) * .4 + (.1 - s.lean) * 4, nx = n[0] + 15, ny = n[1] + 21; line(g, `M${n[0] + 8} ${n[1] - 6}L${nx + sw} ${ny - 5}`, '#A9A7A6', 1.5); line(g, `M${nx + sw} ${ny + 1}l0 7l-3 5M${nx + sw} ${ny + 8}l3 5M${nx + sw - 4} ${ny + 4}l8 0`, '#F2B02C', 2.6); g.fillStyle = '#F2B02C'; g.beginPath(); g.arc(nx + sw, ny - 2, 4.6, 0, TAU); g.fill();
    return () => { if (s.game) handheld(g, [near[0] + 7, near[1] - 10], .35, T); if (s.pen === 'hand') pen(g, s.far[0] - HANDBACK[0], s.far[1] - HANDBACK[1], -2.25, '#3E7C86', 25); if (lay) arm(g, [k.sh[0] + 7, k.sh[1] + 1], s.far, true, true); if (s.pencil === 'hand') pen(g, near[0] + 1, near[1] + 14, -PI / 2 - .1, '#EBB23E', 30); if (s.disc) disc(g, near, s.disc); arm(g, k.sh, near, false); };
  }
  const MX = 720, scr = (s, p) => { const X = s.hip ? s.hip[0] : HIP[0], d = s.d === undefined ? 1 : s.d; return [MX - (X + (p[0] - X) * d), p[1]]; };
  function live(g, s, T, on, b) {
    /* record player: the disc goes and comes back with a new label */
    const gone = b > 21.6 && b < 24.7, c = b >= 24.7 || b === -2 ? discs[1] : discs[0], [x, y] = [764, 603], still = b > 20.9 && b < 25.3; g.fillStyle = '#3A3235'; g.beginPath(); g.ellipse(x, y + 1, 40, 5.500, 0, 0, TAU); g.fill();
    if (!gone) { g.fillStyle = '#17151A'; g.beginPath(); g.ellipse(x, y, 42, 6, 0, 0, TAU); g.fill(); g.fillStyle = c; g.beginPath(); g.ellipse(x, y, 13, 2.4, 0, 0, TAU); g.fill(); const a = still ? 1 : T * 3.4; line(g, `M${x + cos(a) * 18} ${y + sin(a) * 2.8}L${x + cos(a) * 36} ${y + sin(a) * 5.2}`, 'rgba(255,240,210,.4)', 1.6); }
    line(g, still ? 'M814 596L812 588L790 584' : 'M814 596L802 592L784 602', '#C9C2B8', 2.6);
    /* television */ g.save(); g.beginPath(); g.roundRect(857, 560, 90, 70, 15); g.clip(); if (on > .02) { g.globalAlpha = on; ['#D9D3C2', '#D9B44A', '#5FA9A0', '#6E9B57', '#A65F86', '#B5483C', '#3F5688'].forEach((c, i) => { g.fillStyle = c; g.fillRect(857 + i * 13, 560, 13, 70); }); g.fillStyle = 'rgba(10,10,14,.35)'; for (let i = 0; i < 18; i++) g.fillRect(857, 560 + i * 4, 90, 1.5); g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(857, 560 + (T * 26) % 90 - 10, 90, 8); } g.globalAlpha = 1; line(g, 'M868 574C874 568 884 566 896 566', 'rgba(255,255,255,.3)', 3); g.restore();
  }
  const glow = (g, x, y, r, c, a) => { const q = g.createRadialGradient(x, y, 4, x, y, r); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(.45, `rgba(${c},${a * .32})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
  /* night outside; the app's effect falls between this and the room */
  function outside(g) {
    let r = 9; const R = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 20; i++) R();
    const q = g.createLinearGradient(0, 80, 0, 580); q.addColorStop(0, '#0B1026'); q.addColorStop(.55, '#1D2850'); q.addColorStop(.85, '#4A4573'); q.addColorStop(1, '#8A5D78'); g.fillStyle = q; g.fillRect(130, 86, 512, 486);
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(236,232,210,${.3 + R() * .6})`; g.beginPath(); g.arc(134 + R() * 504, 90 + R() * 300, .6 + R() * 1.1, 0, TAU); g.fill(); }
    glow(g, 540, 176, 120, '240,227,190', .3); g.fillStyle = '#F0E3BE'; g.beginPath(); g.arc(540, 176, 32, 0, TAU); g.fill(); g.fillStyle = 'rgba(190,170,130,.4)'; for (const [x, y, a] of [[530, 166, 7], [550, 186, 5], [546, 162, 3.500]]) { g.beginPath(); g.arc(x, y, a, 0, TAU); g.fill(); }
    for (const [c, lo, hi, w, l] of [['#2A2C52', 350, 440, 34, .25], ['#12162F', 430, 505, 46, .8]]) { let x = 126; while (x < 645) { const W = w * (.7 + R() * .7), y = lo + R() * (hi - lo); g.fillStyle = c; g.fillRect(x, y, W + 1, 580 - y); if (R() < .4) g.fillRect(x + W * .45, y - 18, 3, 18); for (let a = x + 6; a < x + W - 6; a += 9) for (let b = y + 8; b < 566; b += 13) if (R() < .3) { g.fillStyle = `rgba(255,${190 + R() * 40 | 0},120,${l * (.4 + R() * .6)})`; g.fillRect(a, b, 4, 5.500); } x += W; } }
  }
  function nixie(g, x, y, text, T, ring) { /* four glowing tubes on a wooden base; ring 0..1 while the alarm goes off */
    const sh = ring ? sin(T * 60) * 2.2 * ring : 0; x += sh; g.save(); g.fillStyle = '#4A2E1D'; g.beginPath(); g.roundRect(x - 44, y - 12, 88, 14, 3); g.fill(); g.fillStyle = '#C99A55'; g.fillRect(x - 44, y - 12, 88, 2.500);
    const on = ring ? (floor(T * 9) % 2 ? 1 : .35) : .85, D = ring ? '00:00' : text; [0, 1, 3, 4].forEach((n, i) => { const X = x - 31 + i * 19 + (i > 1 ? 5 : 0); g.fillStyle = `rgba(255,${ring ? 90 : 120},40,${.12 + .25 * ring * on})`; g.beginPath(); g.roundRect(X - 8.500, y - 45, 17, 34, [8.500, 8.500, 2, 2]); g.fill(); g.strokeStyle = 'rgba(220,232,236,.55)'; g.lineWidth = 1.1; g.stroke(); g.fillStyle = '#A8814B'; g.fillRect(X - 8, y - 15, 16, 4); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(X - 6, y - 38, 1.500, 16);
      g.font = '400 24px Inter,system-ui,sans-serif'; g.textAlign = 'center'; g.shadowColor = '#FF6A1E'; g.shadowBlur = (ring ? 26 : 12) * g.getTransform().a; g.globalAlpha = on; g.fillStyle = ring ? '#FFD2A0' : '#FFA452'; g.fillText(D[n], X, y - 19); g.fillText(D[n], X, y - 19); g.globalAlpha = 1; g.shadowBlur = 0; });
    g.fillStyle = `rgba(255,150,70,${on})`; for (const d of [-32, -23]) { g.beginPath(); g.arc(x, y + d, 1.6, 0, TAU); g.fill(); }
    if (ring) for (const m of [-1, 1]) for (const a of [0, 1, 2]) { const q = 54 + a * 9 + (T * 30) % 9; g.globalAlpha = ring * (1 - a * .28); line(g, `M${x + m * q} ${y - 44}Q${x + m * (q + 9)} ${y - 26} ${x + m * q} ${y - 8}`, '#FF9A4A', 2.600); } g.restore();
  }
  function lampAndString(g, on, pull, sw) {
    fill(g, P('M262 268C222 272 190 306 184 346L340 346C334 306 302 272 262 268Z'), (() => { const q = g.createLinearGradient(0, 268, 0, 346); q.addColorStop(0, on > .5 ? '#F08A3C' : '#8E4A28'); q.addColorStop(1, on > .5 ? '#FFD68E' : '#A8602F'); return q; })()); line(g, 'M190 334C230 342 294 342 334 334', on > .5 ? '#FFF0C4' : '#C98A4C', 4); g.fillStyle = on > .5 ? '#FFF6D8' : '#4A2E22'; g.beginPath(); g.ellipse(262, 346, 77, 8, 0, 0, TAU); g.fill();
    const x = MX - PULL[0] + sw * 10, y = PULL[1] + pull * 20; line(g, `M268 348Q${268 + sw * 4} ${(348 + y) / 2} ${x} ${y}`, '#D8C8A4', 1.800); g.fillStyle = '#E8B45A'; g.beginPath(); g.ellipse(x, y + 5, 4.500, 6.500, 0, 0, TAU); g.fill();
  }
  function snooze(g, s, T) { /* bubble and z's, drawn the right way round */
    const k = skeleton(s), n = scr(s, headAt(s, k, 356, 272)), { u, a } = s.snore, br = breath(u), r = (4 + 13 * br) * a; g.save(); g.translate(n[0] - r * .9 - 1, n[1] + r * .25); const q = g.createRadialGradient(-r * .3, -r * .4, 1, 0, 0, r); q.addColorStop(0, 'rgba(240,250,255,.75)'); q.addColorStop(.5, 'rgba(170,215,240,.35)'); q.addColorStop(1, 'rgba(150,205,240,.6)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.strokeStyle = 'rgba(225,244,255,.9)'; g.lineWidth = 1.300; g.stroke(); g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(-r * .38, -r * .42, r * .2, r * .13, -.6, 0, TAU); g.fill(); g.restore();
    const h = scr(s, headAt(s, k, 300, 20)); g.save(); g.textAlign = 'center'; for (let i = 0; i < 4; i++) { const v = ((u - .3) / 3.4 + i / 4); if (v < 0 || u < 3.4 * i / 4 * 0) continue; const w = v % 1, z = 15 + w * 25; if (floor(v) === 0 && u < 3.4 * (1 - i / 4) - .2 && false) continue; g.globalAlpha = a * sin(min(1, w * 1.05) * PI) ** .7; g.font = `800 ${z}px Inter,system-ui,sans-serif`; g.translate(0, 0); g.save(); g.translate(h[0] - 6 - w * 52 + sin(w * 7) * 7, h[1] + 14 - w * 104); g.rotate(sin(w * 6) * .16); g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = 'rgba(12,14,30,.75)'; g.strokeText('z', 0, 0); g.fillStyle = '#E6EEFF'; g.fillText('z', 0, 0); g.restore(); } g.restore();
  }
  function fright(g, s, b) {
    const k = skeleton(s), h = scr(s, headAt(s, k, 230, -80)), a = s.shock, z = b < .3 ? min(1.3, b * 6) : 1; g.save(); g.globalAlpha = a; g.translate(h[0], h[1] - 6); g.scale(z, z); for (const [x, y, q] of [[-34, 8, -.7], [-13, -4, -.25], [13, -4, .25], [34, 8, .7]]) { g.save(); g.translate(x, y); g.rotate(q); line(g, 'M0 0L0 -17', '#FFE2A0', 4.500); g.restore(); } g.restore();
    const f = scr(s, headAt(s, k, 372, 150)); g.save(); g.globalAlpha = a; for (const [x, y] of [[-6, 0], [-14, 20]]) fill(g, P(`M${f[0] + x} ${f[1] + y - 8}C${f[0] + x + 6} ${f[1] + y} ${f[0] + x + 4} ${f[1] + y + 6} ${f[0] + x} ${f[1] + y + 6}C${f[0] + x - 4} ${f[1] + y + 6} ${f[0] + x - 6} ${f[1] + y} ${f[0] + x} ${f[1] + y - 8}Z`), '#A9DCF2'); g.restore();
    if (b < .45) { const n = scr(s, headAt(s, k, 372, 280)); g.save(); g.globalAlpha = 1 - b / .45; for (let i = 0; i < 7; i++) { const t = i / 7 * TAU; line(g, `M${n[0] - 14 + cos(t) * (10 + b * 40)} ${n[1] + sin(t) * (10 + b * 40)}l${cos(t) * 6} ${sin(t) * 6}`, '#D5EEFA', 2); } g.restore(); }
  }
  /* lay: { room, front, sky } are canvases drawn once; effect(g) paints the app's effect over the whole layer */
  const REST0 = { hip: HIP, f1: FOOT, f2: FOOT2, st: 0, ch: 0, iris: 1, mouth: 0, shock: 0, toe: 0, swing: 0, on: 0, pull: 0 };
  /* one pose melting into another */
  function meld(a, b, k) {
    const s = { ...b }; k = ease(clamp(k, 0, 1)); for (const n of ['lean', 'tilt', 'slide', 'bob', 'eye', 'look', 'ph', 'near', 'far', 'ink', 'close', ...Object.keys(REST0)]) { const x = a[n] ?? REST0[n], y = b[n] ?? REST0[n]; s[n] = Array.isArray(x) ? V(x, y, k) : lerp(x, y, k); }
    if (Array.isArray(a.pen) && Array.isArray(b.pen)) s.pen = V(a.pen, b.pen, k); if (a.snore && !b.snore && k < 1) s.snore = { u: a.snore.u, a: a.snore.a * (1 - k) }; return s;
  }
  function frame(g, T, lay, clock) { const { s, b } = demo(T); paint(g, s, b, T, lay, clock); }
  function paint(g, s, b, T, lay, clock) {
    const on = s.on || 0, ring = b >= 0 && b < 2.3 ? 1 - ease(clamp((b - 1.9) / .4, 0, 1)) : 0; g.drawImage(lay.room, 0, 0, 1000, 900); live(g, s, T, on, b);
    g.save(); g.globalCompositeOperation = 'multiply'; const m = g.createRadialGradient(230, 620, 60, 260, 600, 760), c = v => `rgb(${v * 255 | 0},${v * 250 | 0},${min(255, v * 266) | 0})`; m.addColorStop(0, c(lerp(.62, 1, on))); m.addColorStop(.35, c(lerp(.36, .95, on))); m.addColorStop(1, c(lerp(.17, .7, on))); g.fillStyle = m; g.fillRect(0, 0, 1000, 900);
    /* the glass: open to whatever is outside */
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; for (const p of ZimiRoom.PANES) g.fillRect(...p); g.restore();
    g.save(); g.fillStyle = `rgba(200,220,255,${.05 + on * .03})`; for (const [x, y, w, h] of ZimiRoom.PANES) { g.beginPath(); g.moveTo(x + w * .55, y); g.lineTo(x + w * .8, y); g.lineTo(x + w * .8 - h * .5, y + h); g.lineTo(x + w * .55 - h * .5, y + h); g.save(); g.clip(new Path2D(`M${x} ${y}h${w}v${h}h${-w}Z`)); g.fill(); g.restore(); } g.restore();
    g.drawImage(lay.dark, 0, 0, 1000, 900); if (on > 0) { g.globalAlpha = on; g.drawImage(lay.lit, 0, 0, 1000, 900); g.globalAlpha = 1; }
    g.fillStyle = 'rgba(8,4,3,.45)'; g.beginPath(); g.ellipse(MX - 334 - (s.ch || 0), FL + 6, 60, 7, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(190, FL + 6, 165, 7, 0, 0, TAU); g.fill(); if (s.st) { g.beginPath(); g.ellipse(MX - s.hip[0], FL + 4, 42, 6, 0, 0, TAU); g.fill(); }
    const flip = f => { g.save(); g.translate(MX, 0); g.scale(-1, 1); f(); g.restore(); };
    let top = () => {}; flip(() => { deskBack(g); if (s.loose) chair(g, s.ch); else top = zimi(g, s, T); });
    const nx = O(566, DY, -6); nixie(g, MX - nx[0], nx[1], clock || '25:00', T, ring);
    flip(() => { book(g, s); notebook(g, s); if (s.pen !== 'hand') pen(g, ...s.pen, '#3E7C86', 25); holder(g, s.pencil === 'holder'); });
    lampAndString(g, on, s.pull || 0, s.swing || 0); flip(() => { top(); deskFront(g, s); }); if (s.loose) flip(() => zimi(g, s, T)());
    g.save(); g.globalCompositeOperation = 'screen'; glow(g, 78, 640, 330, '255,170,86', lerp(.5, .25, on)); if (on > .02) { glow(g, 262, 400, 520, '255,190,110', .27 * on); glow(g, 902, 596, 170, '150,190,200', .3 * on); } if (ring) glow(g, MX - nx[0], nx[1] - 24, 260, '255,96,30', .75 * ring * (floor(T * 9) % 2 ? 1 : .4)); else glow(g, MX - nx[0], nx[1] - 24, 90, '255,110,40', .3); g.restore();
    if (s.snore) snooze(g, s, T); if (s.shock > .02) fright(g, s, b);
    if (b > 25.3 && b < 32) { g.save(); g.textAlign = 'center'; for (let i = 0; i < 4; i++) { const u = (b - 25.3 - i * 1.300) / 2.4; if (u < 0 || u > 1) continue; g.globalAlpha = sin(u * PI); g.font = '700 26px "DejaVu Sans",system-ui'; g.fillStyle = ['#E8B45A', '#8FC6B0', '#E8715A', '#E3CDA0'][i]; g.fillText(i % 2 ? '♫' : '♪', 770 + sin(u * 5 + i) * 14 - 6, 580 - u * 70); } g.restore(); }
    /* melt into the black at the edges */
    g.save(); g.globalCompositeOperation = 'destination-in'; let q = g.createLinearGradient(0, 0, 0, 900); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(.07, 'rgba(0,0,0,.92)'); q.addColorStop(.1, '#000'); q.addColorStop(.95, '#000'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 1000, 900); q = g.createLinearGradient(0, 0, 1000, 0); q.addColorStop(0, 'rgba(0,0,0,.25)'); q.addColorStop(.03, '#000'); q.addColorStop(.94, '#000'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 1000, 900); g.restore();
  }
  const D = { nod: NOD, alarm: ALARM, brk: T1.end, res: RES, end: ALARM + T1.end + RES + 3.2 };
  function demo(T) {
    if (T < NOD) return { s: study(S0 + T), b: -1 }; if (T < ALARM) return { s: doze(T - NOD), b: -1 }; const b = T - ALARM;
    if (b < T1.end) return { s: brk(b), b }; const r = b - T1.end; if (r < RES) return { s: resume(r), b: -2 }; return { s: study(S0 + NOD + r - RES), b: -2 };
  }
  Zimi = { frame, paint, outside, demo, D, study, doze, brk, resume, mix: meld, setBase, basePt, discs };
})();
  /* ---------- the companion: follows the app's timer ---------- */
  const { study, doze, brk, resume, paint, mix, setBase, discs } = Zimi, PANES = ZimiRoom.PANES;
  const R = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const CREDIT = ['Character design, name, personality set by:', 'Zannatun Nayeem Zeem'], NOTICE = "Zimi is an original character by Zannatun Nayeem Zeem. She can't be used without her permission.";
  /* where she goes: under the clock on tall screens, beside it on wide ones. free is what is left for the clock */
  function place(W, H) {
    const side = W > H * 1.15, w = Math.floor(side ? Math.min(W * .54, H * .98 / .9) : Math.min(W, H * .5 / .9)), h = Math.round(w * .9), x = Math.round(side ? W - w : (W - w) / 2), y = Math.round(H - h - (side ? 0 : H * .02));
    return { x, y, w, h, side, free: side ? { x: 0, y: 0, w: Math.round(x + w * .02), h: H } : { x: 0, y: 0, w: W, h: Math.round(y + h * .06) } };
  }
  function mount(host, opt = {}) {
    const calm = opt.calm ?? matchMedia('(prefers-reduced-motion:reduce)').matches, room = canvas(1, 1), sky = canvas(1, 1), g = room.getContext('2d');
    for (const c of [sky, room]) c.style.cssText = 'position:absolute;pointer-events:none'; if (opt.under) opt.under.append(sky); else host.append(sky); host.append(room); host.setAttribute('aria-hidden', 'true');
    let P = null, S = 1, lay = null, mode = 'sleep', dead = false, timer = 0, raf = 0, last = 0, slow = 0, level = 0, odd = false, all = true, was = null;
    let T = 0, clip = 'study', t = 4, pt = 4, bt = 0, rate = .45, nextBook = R(12, 30), idle = -1, blend = null, back = false, speed = 1, games = 0, wander = R(45, 90), text = null, left = null, shownText = '', since = 0, nap = R(900, 1300);
    /* ---- the story: which moment she is in ---- */
    const now = () => { let s, b = idle; if (clip === 'study') s = study(t, pt, bt); else if (clip === 'doze') s = doze(t); else if (clip === 'brk') { s = brk(t); b = t; } else { s = resume(t); b = -2; } if (blend) s = mix(blend.s, s, blend.u / blend.sec); return { s, b }; };
    const go = (c, at, sec) => { const s = now().s; blend = sec ? { s, u: 0, sec } : null; clip = c; t = at; };
    const swap = () => discs.reverse();
    /* she nods off for the last stretch of a focus, so the alarm finds her asleep */
    const tired = () => left === null ? since > nap : left < 150 && left > 5;
    function wake() { setBase(t, clip === 'study' ? Math.min(pt, 8.1) : null); if (idle === -2) { swap(); idle = -1; } go('brk', 0, clip === 'doze' ? .12 : .22); idle = -2; back = false; speed = 1; wander = R(45, 90); games = 0; }
    function step(e) {
      T += e; since += e; if (blend && (blend.u += e) >= blend.sec) blend = null;
      if (clip === 'study') {
        t += e; pt += e * (pt < 8.15 ? rate : 1); if (pt >= 9.6) { pt -= 9.6; rate = R(.3, .55); }
        if (bt) { bt += e; if (bt > 6.7) { bt = 0; nextBook = R(16, 45); } } else if ((nextBook -= e) < 0 && pt < 8 - 2.2 * rate) bt = 4.9;
        if (mode === 'awake') wake(); else if (tired() && pt < 7.9 && !bt && !blend) { setBase(t, pt); go('doze', 0, .3); }
      } else if (clip === 'doze') {
        t += e; if (mode === 'awake') wake(); else if (left !== null && left > 200) { go('study', 10, .9); setBase(null); since = 0; }
      } else if (clip === 'brk') {
        if (mode === 'sleep') { /* back to work: she hurries to her chair first */
          speed = Math.min(2.2, speed + e * 2.5); if (t > 13.1 && t < 13.95) back = true; else if (t >= 13.95 && t < 31.9) back = false;
          t += e * speed * (back ? -1 : 1); if (t >= 33.5) { go('resume', 0, .3); speed = 1; back = false; } else if (t >= 12.9 && t <= 13.1) { go('resume', 1.2, .4); speed = 1; back = false; }
        } else {
          speed = Math.max(1, speed - e * 2.5); if (t < 31.9 && back && t > 13.95) back = false;
          if (t > 34) { games += e; if (!back && games > wander && (left === null || left > 40)) back = true, t = 34; }
          t += e * speed * (back ? -1 : 1);
          if (back && t > 20 && t <= 31.95) { back = false; swap(); go('brk', 13.1, .45); games = 0; wander = R(60, 120); } else if (back && t < 13.1) back = false;
        }
      } else { t += e * (mode === 'awake' ? 2 : 1); if (t >= 9.4) { clip = 'study'; t = 10; pt = Zimi.basePt(); bt = 0; since = 0; nap = R(900, 1300); setBase(null); } }
    }
    function jump() { /* no story: straight to what she would be doing by now */
      blend = null; back = false; speed = 1; if (mode === 'awake') { clip = 'brk'; t = 36; idle = -2; games = 0; } else { clip = 'study'; t = 4; pt = 4; bt = 0; since = 0; }
    }
    /* ---- drawing: only the parts that moved, unless the light is changing ---- */
    function boxes(s, b) {
      const o = [[205, 330, 335, 560], [712, 568, 118, 50]]; /* chair and desk; record player */
      if (s.on > .02) o.push([855, 558, 94, 74]); if (s.st) o.push([720 - s.hip[0] - 135, 500, 270, 390]);
      if (b > 25 && b < 32.5) o.push([725, 480, 110, 150]); return o;
    }
    function draw() {
      if (!lay) return; const { s, b } = now(), d = new Date(), tx = text || String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
      const ring = b >= 0 && b < 2.4, moving = ring || s.pull > 0 || Math.abs(s.swing || 0) > .004 || s.on > 0 && s.on < 1, box = boxes(s, b);
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
      if (all || moving || (was && was.moving)) { g.clearRect(0, 0, room.width, room.height); g.setTransform(S, 0, 0, S, 0, 0); paint(g, s, b, T, lay, tx); }
      else {
        g.save(); g.beginPath(); const L = [...box, ...was.box]; if (tx !== shownText) L.push([80, 560, 175, 160]);
        for (const [x, y, w, h] of L) { const X = Math.floor(x * S), Y = Math.floor(y * S); g.rect(X, Y, Math.ceil((x + w) * S) - X, Math.ceil((y + h) * S) - Y); }
        g.clip('nonzero'); g.clearRect(0, 0, room.width, room.height); g.setTransform(S, 0, 0, S, 0, 0); paint(g, s, b, T, lay, tx); g.restore();
      }
      shownText = tx; was = { moving, box }; all = false;
    }
    function resize() {
      const W = host.clientWidth, H = host.clientHeight; if (!W || !H) return; P = place(W, H); const D = Math.min(level ? 1.25 : 2, opt.dpr || window.devicePixelRatio || 1, 1300 / P.w); S = P.w * D / 1000;
      const w = Math.round(1000 * S), h = Math.round(900 * S), make = f => { const c = canvas(w, h), q = c.getContext('2d'); q.scale(S, S); f(q); return c; };
      for (const c of [room, sky]) { c.width = w; c.height = h; Object.assign(c.style, { left: P.x + 'px', top: P.y + 'px', width: P.w + 'px', height: P.h + 'px' }); }
      const q = sky.getContext('2d'); q.setTransform(S, 0, 0, S, 0, 0); q.beginPath(); for (const p of PANES) q.rect(...p); q.clip(); Zimi.outside(q);
      const lit = make(ZimiRoom.front); lay = { room: make(ZimiRoom.room), lit, dark: make(c => { c.drawImage(lit, 0, 0, 1000, 900); c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(0, 0, 1000, 900); }) };
      all = true; draw(); if (opt.onplace) opt.onplace(P);
    }
    /* ---- pace: about 10 pictures a second while she studies or sleeps, smooth when she moves ---- */
    const pace = () => clip === 'study' && !blend ? (bt || pt > 8 ? 24 : 10) : clip === 'doze' && t > 3.6 ? 10 : 0;
    function tick(e) { if (!calm) step(e); draw(); }
    function schedule() {
      clearTimeout(timer); cancelAnimationFrame(raf); if (dead || calm || opt.manual || document.hidden) return; const f = pace();
      const run = () => {
        const n = performance.now(), real = (n - last) / 1000; if (!f && level > 1 && (odd = !odd)) { raf = requestAnimationFrame(run); return; }
        last = n; tick(Math.min(f ? .3 : .05, real));
        if (!f && level < 2) { slow = clamp(slow + (real > .026 ? 1 : -.5), 0, 99); if (slow > 45) { slow = 0; if (++level === 1) resize(); } }
        schedule();
      };
      if (f) timer = setTimeout(run, 1000 / f); else raf = requestAnimationFrame(run);
    }
    const vis = () => { last = performance.now(); schedule(); }; document.addEventListener('visibilitychange', vis);
    /* set('sleep') while focusing, set('awake') on breaks. at once: skip the story, for when the app opens in the middle of something */
    function set(m, atOnce) { if (m === mode) return; mode = m; if (calm || atOnce || document.hidden) { jump(); all = true; draw(); } last = performance.now(); slow = 0; schedule(); }
    if (opt.mode === 'awake') { mode = 'awake'; jump(); } resize(); last = performance.now(); schedule();
    return {
      set, resize, tick, color() {}, get place() { return P; }, get resting() { return mode === 'sleep' && (clip === 'study' || clip === 'doze'); }, get level() { return level; },
      /* the timer, for the clock on her desk: time('24:59', 1499) */
      time(str, seconds) { text = str; left = seconds ?? null; if (calm) draw(); },
      stop() { dead = true; clearTimeout(timer); cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); room.remove(); sky.remove(); },
      _at: () => ({ clip, t, pt, bt, mode, ...now() }), _go(c, x) { clip = c; t = x; blend = null; all = true; }, _all() { all = true; }, _room: room
    };
  }
  (window.Companions = window.Companions || {}).zimi = { name: 'Zimi', credit: CREDIT, notice: NOTICE, place, mount };
})();
