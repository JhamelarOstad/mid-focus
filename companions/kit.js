/* Shared engine for the focus companions: soft furry shapes, a four-legged body, a bird body, motion and pacing.
   A pack calls Companion(name, info, make). Asleep, only ready-made breathing frames are swapped in one small
   box, 4 times a second. On breaks it draws at the display's own rate, and steps down by itself if that is too much. */
(function () {
  'use strict';
  const TAU = Math.PI * 2, { sin, cos, min, max, abs, hypot, atan2, exp, PI } = Math;
  const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => max(a, min(b, v)), ease = u => u * u * (3 - 2 * u);
  const R = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
  const seeded = n => () => { n = n + 0x6D2B79F5 | 0; let q = Math.imul(n ^ n >>> 15, 1 | n); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; };
  const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };

  /* ---------- soft shapes: a spline with a thickness ---------- */
  function spline(p, n) { /* p: [x, y, radius]..., returns samples [x, y, r, nx, ny] */
    const out = [], m = p.length - 1;
    for (let i = 0; i <= n; i++) {
      const f = i / n * m, k = min(m - 1, f | 0), u = f - k, a = p[max(0, k - 1)], b = p[k], c = p[k + 1], d = p[min(m, k + 2)], u2 = u * u, u3 = u2 * u;
      const h = j => .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u3);
      out.push([h(0), h(1), max(.3, h(2)), 0, 0]);
    }
    for (let i = 0; i <= n; i++) { const a = out[max(0, i - 1)], b = out[min(n, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; out[i][3] = (b[1] - a[1]) / l; out[i][4] = -(b[0] - a[0]) / l; }
    return out;
  }
  function tube(g, s, k = 1, off = 0) {
    const n = s.length - 1, P = (q, sd) => [q[0] + q[3] * q[2] * (off + sd * k), q[1] + q[4] * q[2] * (off + sd * k)];
    g.beginPath(); g.moveTo(...P(s[0], 1)); for (let i = 1; i <= n; i++) g.lineTo(...P(s[i], 1));
    const e = s[n], ea = atan2(e[4], e[3]); g.arc(e[0] + e[3] * e[2] * off, e[1] + e[4] * e[2] * off, e[2] * k, ea, ea + PI);
    for (let i = n; i >= 0; i--) g.lineTo(...P(s[i], -1));
    const b = s[0], ba = atan2(-b[4], -b[3]); g.arc(b[0] + b[3] * b[2] * off, b[1] + b[4] * b[2] * off, b[2] * k, ba, ba + PI); g.closePath();
  }
  const at = (s, u) => { /* past either end it carries straight on, so fur tapers instead of stopping dead */
    if (u > 1 || u < 0) { const e = s[u > 1 ? s.length - 1 : 0], x = (u > 1 ? u - 1 : u) * s.length * 2.4; return [e[0] - e[4] * x, e[1] + e[3] * x, e[2] * max(.15, 1 - abs(x) / 16), e[3], e[4]]; }
    const f = clamp(u, 0, 1) * (s.length - 1), i = min(s.length - 2, f | 0), k = f - i, a = s[i], b = s[i + 1]; return [0, 1, 2, 3, 4].map(j => a[j] + (b[j] - a[j]) * k); };

  const rs = seeded(7);
  const HAIR = Array.from({ length: 330 }, () => ({ u: rs(), v: rs() * 2 - 1, l: .7 + rs() * .6, j: rs() - .5 }));
  function hairs(g, s, n0, n1, len, wid, tone, reach, from = 0) {
    const paths = {};
    for (let i = n0; i < n1; i++) {
      const h = HAIR[i % HAIR.length], hu = h.u * (1 - from) + from, a = at(s, hu), b = at(s, hu + len * h.l), k = h.v * reach[0], e = h.v * reach[1];
      const c = tone(h.v + h.j * .5, hu, i); if (!c) continue;
      const p = paths[c] || (paths[c] = new Path2D()), x0 = a[0] + a[3] * a[2] * k, y0 = a[1] + a[4] * a[2] * k, x1 = b[0] + b[3] * b[2] * e, y1 = b[1] + b[4] * b[2] * e;
      p.moveTo(x0, y0); p.quadraticCurveTo((x0 + x1) / 2 + a[3] * h.j * 2, (y0 + y1) / 2 + a[4] * h.j * 2, x1, y1);
    }
    g.lineWidth = wid; g.lineCap = 'round'; for (const c in paths) { g.strokeStyle = c; g.stroke(paths[c]); }
  }
  function knee(ax, ay, bx, by, l1, l2, side) {
    const dx = bx - ax, dy = by - ay, d = clamp(hypot(dx, dy), 1, l1 + l2 - .1), a = atan2(dy, dx), c = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    return [ax + cos(a + c * side) * l1, ay + sin(a + c * side) * l1];
  }
  const blob = (g, x, y, rx, ry, c, a = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fill(); };
  const line = (g, w, c, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(p[0], p[1]); if (p.length === 6) g.quadraticCurveTo(p[2], p[3], p[4], p[5]); else if (p.length === 8) g.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]); else for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  const shape = (g, d, c) => { g.fillStyle = c; g.fill(d instanceof Path2D ? d : new Path2D(d)); };
  const grad = (g, x0, y0, x1, y1, ...c) => { const q = g.createLinearGradient(x0, y0, x1, y1); c.forEach((v, i) => q.addColorStop(i / (c.length - 1), v)); return q; };
  const glow = (g, x, y, r0, r1, ...c) => { const q = g.createRadialGradient(x, y, r0, x, y, r1); c.forEach((v, i) => q.addColorStop(i / (c.length - 1), v)); return q; };
  /* short fur over a round shape */
  function fuzz(g, x, y, rx, ry, n, light, dark, len = 4, seed = 0, dir = -1) {
    const a = new Path2D(), b = new Path2D(); for (let i = 0; i < n; i++) { const h = HAIR[(i + seed) % 330], q = h.u * TAU, r = Math.sqrt(abs(h.v)) * .9, X = x + cos(q) * rx * r, Y = y + sin(q) * ry * r, p = i % 2 ? a : b; p.moveTo(X, Y); p.quadraticCurveTo(X + dir * len * .45, Y, X + dir * len * h.l, Y + 1.200 + h.j); }
    g.lineCap = 'round'; g.lineWidth = 1; g.strokeStyle = light; g.stroke(a); g.strokeStyle = dark; g.stroke(b);
  }

  /* ---------- four-legged body ---------- */
  const TAIL = 6;
  /* a pose is a flat list: hip, middle, chest, head, feet, tail; so any pose can melt into any other */
  const pose = o => [...o.hip, ...o.mid, ...o.chest, ...o.head, ...o.f1, ...o.f2, ...o.b1, ...o.b2, ...o.tail.flat(), o.eye ?? 1, o.ear ?? 0];
  const I = { hip: 0, mid: 3, chest: 6, head: 9, f1: 12, f2: 14, b1: 16, b2: 18, tail: 20, eye: 20 + TAIL * 2, ear: 21 + TAIL * 2 };
  function leg(g, ax, ay, bx, by, side, r0, r1, foot, fh, col, pawCol, turn = 0) {
    const d = hypot(bx - ax, by - ay), l = max(5, d * (side > 0 ? .525 : .56)), k = knee(ax, ay, bx, by - fh, l, l, side), s = spline([[ax, ay, r0], [k[0], k[1], (r0 + r1) / 2], [bx, by - fh, r1]], 10);
    g.fillStyle = col; tube(g, s); g.fill(); blob(g, bx + foot * .42, by - fh * .85, foot * .62, fh, pawCol || col, turn);
  }
  /* a: the look of one animal. fur = 5 tones from dark to light */
  function quad(g, P, o, a) {
    const f = a.fur, far = a.far || f[0], hx = P[0], hy = P[1], hr = P[2], cx = P[6], cy = P[7], cr = P[8], tail = () => a.tail && a.tail(g, P, o);
    const fr = a.front || [5.4, 2.5, 5.5, 2.3], bk = a.back || [7, 2.7, 12, 2.4], armC = a.arm || f[2], sh = a.shoulder || [2, 3];
    const arm = () => leg(g, cx + sh[0], cy + sh[1], P[12], P[13], 1, fr[0], fr[1], fr[2], fr[3], armC, a.paw, o.pawTurn || 0);
    if (!o.tailFront) tail();
    leg(g, hx + 4, hy + 5, P[18], P[19], -1, bk[0], bk[1], bk[2] * .92, bk[3], far, a.farPaw);
    leg(g, cx + sh[0] + 2, cy + sh[1], P[14], P[15], 1, fr[0], fr[1], fr[2], fr[3], a.farArm || far, a.farPaw);
    const dx = hx - P[3], dy = hy - P[4], dl = hypot(dx, dy) || 1, nr = a.neck || [9.5, 9];
    const B = spline([[hx + dx / dl * hr * .3, hy + dy / dl * hr * .3 + 1, hr * .84], [hx, hy, hr], [P[3], P[4], P[5]], [cx, cy, cr], [lerp(cx, P[9], .55), lerp(cy, P[10], .55), nr[0]], [lerp(cx, P[9], .85), lerp(cy, P[10], .85), nr[1]]], 26);
    g.fillStyle = f[2]; tube(g, B); g.fill(); g.save(); g.clip();
    g.fillStyle = f[1]; tube(g, B, .6, -.5); g.fill(); g.fillStyle = f[3]; tube(g, B, .4, .72); g.fill();
    if (a.belly) { g.fillStyle = a.belly; tube(g, B.slice(9), .42, -.8); g.fill(); }
    a.marks && a.marks(g, B, P);
    hairs(g, B, 0, a.hairs || 300, a.furLen || .085, a.furW || 1.3, a.tone || ((v, u) => v > .62 ? f[4] : v > .25 ? f[3] : v > -.25 ? f[2] : u > .42 && a.belly ? (v < -.5 ? a.belly : v < -.38 ? f[4] : f[1]) : f[1]), [.95, .98], -.16);
    a.over && a.over(g, B, P); g.restore();
    hairs(g, B, 0, 120, (a.furLen || .085) * .8, 1, a.edge || ((v, u) => v > .8 ? f[4] : u < .05 && v > -.6 ? f[2] : null), [.96, 1.06], -.14);
    const by = P[17], bx = P[16], kd = max(5, hypot(bx - hx - 2, by - hy - 6) * .56), kn = knee(hx + 2, hy + 4, bx, by - 2, max(12, kd), max(12, kd), -1), tc = a.thigh || [f[3], f[2], f[2]];
    g.fillStyle = tc[1]; tube(g, spline([[lerp(hx, kn[0], .8), lerp(hy, kn[1], .8), bk[0] * .9], [lerp(kn[0], bx, .6), lerp(kn[1], by, .6), (bk[0] + bk[1]) * .42], [bx, by - bk[3], bk[1] + .2]], 8)); g.fill();
    blob(g, bx + bk[2] * .42, by - bk[3] * .85, bk[2] * .63, bk[3] * 1.05, a.paw || tc[0], o.lift || 0);
    const tr = min(hr, a.haunch || 16), tx = lerp(hx, kn[0], .42), ty = lerp(hy, kn[1], .42) + 1, ta = atan2(kn[1] - hy, kn[0] - hx);
    blob(g, tx, ty, tr * .86, tr * .7, glow(g, tx, ty - tr * .3, 1, tr * 1.05, ...tc), ta); fuzz(g, tx, ty, tr * .7, tr * .6, 64, a.fz ? a.fz[0] : 'rgba(255,215,165,.34)', a.fz ? a.fz[1] : 'rgba(70,28,10,.26)', 4.500, 60);
    g.strokeStyle = a.crease || 'rgba(60,24,8,.36)'; g.lineWidth = 1.300; g.beginPath(); g.ellipse(tx, ty, tr * .86, tr * .7, ta, -.9, 1); g.stroke();
    const w = o.w || {}, over = o.pawTop || o.carry === 'paws';
    if (o.sleepy) { if (a.pawsUnder) arm(); a.head(g, P, o); if (o.tailFront) tail(); if (!a.pawsUnder) arm(); return; }
    if (o.tailFront) tail();
    if (over) { a.head(g, P, o); if (o.carry === 'paws') a.food(g, P, o); arm(); } else { arm(); a.head(g, P, o); }
  }
  /* the tail as a tapering tube: for thin or plumed tails */
  const tailLine = (P, radii, n = 30) => spline(radii.map((r, i) => [P[I.tail + i * 2], P[I.tail + 1 + i * 2], r]), n);
  /* feet and bounce for walking and bounding; w fades it in and out */
  function gait(p, run, walk, wave, c = {}) {
    const A = wave * TAU, C = cos(A), N = sin(A);
    if (run > .01) {
      const r = run, st = c.stride || 18, F = c.fx || [17, 20, -13, -9]; p[0] += 4 * C * r; p[6] -= 4 * C * r; p[9] -= 3 * C * r; p[1] += (3 * N - 3) * r; p[7] -= (3 * N + 3) * r; p[4] -= (3 + 3 * C) * r; p[10] -= (2 * N + 3) * r; p[11] -= .1 * N * r;
      [[12, A + PI], [14, A + PI + .5], [16, A], [18, A + .45]].forEach(([i, a], j) => { p[i] = lerp(p[i], F[j] + cos(a) * st, r); p[i + 1] = lerp(p[i + 1], -max(0, -sin(a)) * (c.lift || 9), r); });
    }
    if (walk > .01) {
      const r = walk, st = c.step || 8, F = c.wx || c.fx || [17, 21, -14, -10];
      [[12, A], [14, A + PI], [16, A + PI * 1.150], [18, A + PI * .15]].forEach(([i, a], j) => { p[i] = lerp(p[i], F[j] + cos(a) * st, r); p[i + 1] = lerp(p[i + 1], -max(0, -sin(a)) * (c.wlift || 4.5), r); });
      p[1] += sin(A * 2) * .9 * r; p[7] -= sin(A * 2) * .9 * r; p[10] += sin(A) * 1.200 * r;
    }
  }

  /* one eye that can close; o: white, iris, slit, r2 lid colour */
  function eye(g, x, y, r, e, o = {}) {
    if (e < .13) { line(g, o.lw || r * .42, o.lash || '#2A1A12', x - r * 1.05, y - r * .1, x, y + r * .75, x + r * 1.05, y - r * .1); return; }
    g.save(); g.beginPath(); g.ellipse(x, y, r * 1.12, r * 1.08, 0, 0, TAU); g.clip(); blob(g, x, y, r * 1.12, r * 1.08, o.white || '#1B0D08');
    if (o.iris) { blob(g, x, y, r * 1.02, r * 1.02, glow(g, x, y + r * .4, 0, r * 1.1, o.iris[0], o.iris[1])); blob(g, x + (o.lx || 0), y, r * (o.slit || .62), r * .8, '#120A08'); }
    blob(g, x + r * .34, y - r * .38, r * .3, r * .3, '#fff'); g.globalAlpha *= .5; blob(g, x - r * .32, y + r * .34, r * .16, r * .16, '#fff'); g.globalAlpha *= 2;
    if (e < .97) { g.fillStyle = o.lid || '#000'; g.fillRect(x - r * 1.3, y - r * 1.3, r * 2.6, r * 2.5 * (1 - e)); line(g, r * .3, o.lash || '#2A1A12', x - r * 1.2, y - r * 1.25 + r * 2.5 * (1 - e), x + r * 1.2, y - r * 1.25 + r * 2.5 * (1 - e)); }
    g.restore();
  }
  /* ---------- bird body, seen from the side ---------- */
  /* pose: body x y half-length half-width tilt, head x y tilt, tail tilt, wing 0..1, feet, eye */
  const birdPose = o => [...o.body, ...o.head, o.tail || 0, o.wing || 0, ...o.f1, ...o.f2, o.eye ?? 1];
  const BI = { body: 0, head: 5, tail: 8, wing: 9, f1: 10, f2: 12, eye: 14 };
  function feather(g, l, w, c, rib) { g.fillStyle = c; g.beginPath(); g.moveTo(0, -w * .35); g.quadraticCurveTo(l * .55, -w * .75, l, 0); g.quadraticCurveTo(l * .55, w * .7, 0, w * .4); g.closePath(); g.fill(); if (rib) line(g, .6, rib, 0, 0, l * .9, 0); }
  /* an open wing: a fan of feathers that closes on the way up. turn is its angle, n how open */
  function openWing(g, x, y, turn, len, n, a) {
    g.save(); g.translate(x, y); g.rotate(turn); const N = 9, b = a.big;
    for (let i = N - 1; i >= 0; i--) { const u = i / (N - 1); g.save(); g.translate(len * .5 * (1 - u) * n, len * .05 * u); g.rotate((.12 + u * 1.75) * n + (1 - n) * 1.9); feather(g, len * lerp(.78, .5, u ** .8), len * .17, b[i % b.length], a.rib); g.restore(); }
    for (let i = 5; i >= 0; i--) { const u = i / 5; g.save(); g.translate(len * .46 * (1 - u) * n, len * .02); g.rotate((.2 + u * 1.5) * n + (1 - n) * 1.9); feather(g, len * lerp(.42, .32, u), len * .15, a.small[i % a.small.length], a.rib); g.restore(); }
    g.fillStyle = a.arm; tube(g, spline([[0, 0, len * .09], [len * .28 * n, -len * .035, len * .075], [len * .56 * n, len * .01, len * .04]], 8)); g.fill(); g.restore();
  }
  function bird(g, P, o, a) {
    const [x, y, rx, ry, A] = P, hx = P[5], hy = P[6], W = P[9], C = cos(A), S = sin(A), at2 = (u, v) => [x + C * u - S * v, y + S * u + C * v], turn = -.35 + sin(o.flap || 0) * 1.05;
    if (W > .3) openWing(g, ...at2(rx * .32, -ry * .5), PI + .3 + turn * .8 + A, a.span * .92 * W, W, { ...a.wing, big: [a.wing.far], small: [a.wing.far], arm: a.wing.far });
    const q = at2(-rx * .8, 0); g.save(); g.translate(...q); g.rotate(A + PI + P[8]); const n = a.tail.n, sp = a.tail.spread * (1 + W * 1.600 + (o.fan || 0)); for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0; g.save(); g.rotate(u * sp); feather(g, a.tail.len * (1 - abs(u) * .14), a.tail.w, a.tail.c[i % a.tail.c.length], a.wing.rib); g.restore(); } g.restore();
    const up = clamp(1 - W * 1.400, 0, 1); for (const [i, c] of [[12, a.leg[1]], [10, a.leg[0]]]) { const h = at2(-rx * .12 + (i === 12 ? 5 : 0), ry * .7); if (up < .4) { line(g, a.leg[2], c, h[0], h[1], h[0] - rx * .5, h[1] + ry * .3); continue; } const fx = P[i], fy = P[i + 1]; line(g, a.leg[2], c, h[0], h[1], fx - 1, fy - 1.500); for (const t of [-4.500, 4, 7]) line(g, a.leg[2] * .85, c, fx - 1, fy - 1.500, fx + t * .6 * a.leg[3], fy - 1.500, fx + t * a.leg[3], fy + .8); blob(g, h[0], h[1] - 1, ry * .34, ry * .5, a.thigh || a.f[1]); }
    const r0 = at2(-rx * .95, ry * .02), r1 = at2(-rx * .35, 0), r2 = at2(rx * .4, 0), nk = a.neck, B = spline([[r0[0], r0[1], ry * .42], [r1[0], r1[1], ry * .93], [r2[0], r2[1], ry * .96], [lerp(r2[0], hx, .55), lerp(r2[1], hy, .55), nk[0]], [hx, hy, nk[1]]], 24), f = a.f;
    g.fillStyle = f[2]; tube(g, B); g.fill(); g.save(); g.clip(); g.fillStyle = f[1]; tube(g, B, .6, .5); g.fill(); g.fillStyle = f[3]; tube(g, B, .55, -.55); g.fill(); a.under && a.under(g, B); hairs(g, B, 0, a.n || 230, .075, a.fw || 1.500, a.tone, [.94, .96], -.1); g.restore(); a.edge && hairs(g, B, 0, 110, .06, 1, a.edge, [.95, 1.060], -.1);
    a.head(g, P, o);
    const s = at2(rx * .5, -ry * .16);
    if (W > .3) openWing(g, s[0], s[1], PI + .3 + turn + A, a.span * W, W, a.wing);
    else { g.save(); g.translate(...s); g.rotate(A + PI + .06 + W * .6); g.scale(1, -1); const L = rx * a.fold; for (let i = 0; i < 6; i++) { g.save(); g.translate(L * .06 * i, ry * (.05 + .06 * i)); g.rotate(.02 + i * .035); feather(g, L * (1 - i * .09), ry * .78, a.wing.big[i % a.wing.big.length], a.wing.rib); g.restore(); }
      shape(g, `M${-rx * .12} ${-ry * .3}C${L * .1} ${-ry * .66} ${L * .5} ${-ry * .42} ${L * .72} ${ry * .05}C${L * .5} ${ry * .62} ${L * .1} ${ry * .72} ${-rx * .12} ${ry * .3}Z`, a.wing.arm); a.wing.over ? a.wing.over(g, L, ry) : [0, 1, 2].forEach(i => { for (let j = 0; j < 4; j++) { g.save(); g.translate(L * (.06 + i * .15), ry * (-.36 + j * .24)); g.rotate(.05); feather(g, L * .27, ry * .32, a.wing.small[(i + j) % a.wing.small.length], a.wing.rib); g.restore(); } }); g.restore(); }
  }

  /* let the picture melt into the black. f: [side, where it is gone, where it is full]... */
  function melt(b, st, ...f) { b.save(); b.globalCompositeOperation = 'destination-in'; for (const [s, u, v] of f) { const q = s === 'x' ? b.createLinearGradient(u, 0, v, 0) : b.createLinearGradient(0, u, 0, v); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(.6, 'rgba(0,0,0,.75)'); q.addColorStop(1, '#000'); b.fillStyle = q; b.fillRect(-st.VW - 30, -st.VH - 30, st.VW + 80, st.VH + 80); } b.restore(); }
  /* wood: a plank with its grain */
  function plank(g, x, y, w, h, c, seed = 1, n = 26) { const r = seeded(seed); g.save(); g.beginPath(); g.rect(x, y, w, h); g.fillStyle = grad(g, 0, y, 0, y + h, ...c); g.fill(); g.clip(); for (let i = 0; i < n; i++) { const Y = y + r() * h, X = x + r() * w, l = w * (.1 + r() * .35); line(g, .5 + r(), r() < .6 ? 'rgba(10,5,3,.4)' : 'rgba(220,170,120,.14)', X, Y, X + l / 2, Y + (r() - .5) * 3, X + l, Y + (r() - .5) * 2); } g.restore(); }

  /* ---------- a companion on the screen ---------- */
  function Companion(id, info, make) {
    const mount = (host, opt = {}) => {
      const back = sheet(1, 1), fore = sheet(1, 1), group = document.createElement('div'); group.style.cssText = 'position:absolute;inset:0;pointer-events:none'; host.append(group); for (const c of [back, fore]) { c.style.cssText = 'position:absolute;right:0;bottom:0;pointer-events:none'; group.append(c); }
      host.setAttribute('aria-hidden', 'true');
      const calm = opt.calm ?? matchMedia('(prefers-reduced-motion:reduce)').matches;
      let g, frames, script = null, timer = 0, raf = 0, last = 0, dead = false, mode = 'sleep', shown = -1, twitch = null, nextTwitch = R(14, 30), blinkAt = 3, bub = [], slow = 0, level = 0, odd = false, stamp, px, py;
      const st = { t: 0, dt: 0, calm, color: opt.color, S: 1, D: 1, VW: 0, VH: 0, O: { w: {} }, crumbs: [], breath: 0, face: 1, dir: 1, free: null, s: 0, speed: 0, wave: 0, flick: 0, k: 6, sq: 0, sqv: 0, drag: [0, 0], dv: [0, 0] };
      const d = make(st), O = st.O, tl = d.tail || [0, 0], fast = d.fast || [];
      Object.assign(st, {
        setPose(p) { st.P = p.slice(); st.V = p.map(() => 0); st.goal = p; },
        w: n => O.w[n] || 0,
        pos: () => st.free || d.where(st.s),
        /* a point on the animal, in the world */
        place(x, y) { const w = st.pos(), z = d.size || 1, f = st.face < 0 ? -1 : 1; x *= f * z; y *= z; return [w.x + x * cos(w.a || 0) - y * sin(w.a || 0), w.y + x * sin(w.a || 0) + y * cos(w.a || 0)]; },
        crumb(c, x, y, o = {}) { const q = o.world ? [x, y] : st.place(x, y); st.crumbs.push({ x: q[0], y: q[1], vx: R(-26, 26), vy: R(-60, -25), g: 260, c, r: R(.7, 1.6), a: 1, fade: 1.3, ...o }); },
        say(c, sec = 1.6, dx = 0) { bub.push({ c, t: 0, sec, dx }); if (bub.length > 4) bub.shift(); },
        *wait(sec) { for (let u = 0; u < sec; u += st.dt) yield; },
        *during(sec, fn) { for (let u = 0; u < sec; u += st.dt) { fn(u, u / sec); yield; } },
        *to(p, sec = .3, k = 9) { st.goal = typeof p === 'string' ? d.poses[p] : p; st.k = k; yield* st.wait(sec); },
        *turn(n) { if (n === st.dir) return; st.dir = n; st.sqv -= 1.1; yield* st.wait(.24); },
        /* go to s. m: {pose, v speed, stride, kind 'run' or 'walk', rest pose} */
        *go(target, m) {
          if (abs(target - st.s) < 1) return; yield* st.turn(target > st.s ? 1 : -1); st.goal = d.poses[m.pose]; st.k = m.k || 11; O[m.kind] = 1;
          while (st.dir * (target - st.s) > .4) { const left = abs(target - st.s); st.speed = lerp(st.speed, min(m.v, left * (m.brake || 7) + 12), 1 - exp(-st.dt * 9)); const q = min(left, st.speed * st.dt); st.s += st.dir * q; st.wave += q / m.stride; yield; }
          st.s = target; O[m.kind] = 0; st.speed = 0; st.goal = d.poses[m.rest]; st.k = 9; yield* st.wait(.16);
        },
        /* fly from a to b on a curve; m is the point it bends towards */
        *fly(a, b, o) {
          if (o.crouch) { st.goal = d.poses[o.crouch]; st.k = 12; O.gather = 1; yield* st.wait(.2); O.gather = 0; st.sqv -= 3; }
          st.goal = d.poses[o.pose]; st.k = 10; const m = o.via; let u = 0;
          for (; u < 1; u = min(1, u + st.dt / o.sec)) { const k = o.ease ? o.ease(u) : ease(u), v = 1 - k; st.free = { x: v * v * a.x + 2 * v * k * m.x + k * k * b.x, y: v * v * a.y + 2 * v * k * m.y + k * k * b.y, a: 0 }; O.flap = (O.flap || 0) + st.dt * o.hz * TAU * (o.beat ? o.beat(u) : 1); if (o.each) o.each(u); if (u > .86 && o.land) { st.goal = d.poses[o.land]; st.k = 9; } yield; }
          st.free = { ...b, a: 0 }; if (o.land) { st.sqv += 3; yield* st.wait(.2); }
        },
        /* little two-footed hops along the perch */
        *hop(target, size = 24, up = 7, sec = .22) {
          while (abs(target - st.s) > 1) { yield* st.turn(target > st.s ? 1 : -1); const x0 = st.s, x1 = x0 + clamp(target - x0, -size, size), a = d.where(x0), b = d.where(x1); O.gather = 1; yield* st.wait(.07); O.gather = 0; st.sqv -= 1.500; for (let u = 0; u < 1; u = min(1, u + st.dt / sec)) { st.free = { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) - 4 * u * (1 - u) * up, a: lerp(a.a || 0, b.a || 0, u) }; yield; } st.free = null; st.s = x1; st.sqv += 1.800; yield* st.wait(.09); }
        },
        /* crouch, spring, land, settle */
        *leap(a, b, o) {
          st.goal = d.poses[o.crouch]; st.k = 13; O.gather = 1; yield* st.wait(o.gather || .2); O.gather = 0; st.sqv -= 3.2;
          st.goal = d.poses[o.pose]; st.k = 13; O.air = 1; if (o.start) o.start();
          for (let u = 0; u < 1; u = min(1, u + st.dt / o.sec)) { st.free = { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) - 4 * u * (1 - u) * o.up, a: lerp(a.a || 0, b.a || 0, ease(u)) + (o.pitch || .16) * (u - .45) * 2 * st.dir * (1 - u) }; if (o.each) o.each(u); yield; }
          st.free = b; O.air = 0; st.sqv += 4.2; st.goal = d.poses[o.land]; st.k = 12; if (o.end) o.end(); yield* st.wait(.1);
        }
      });
      const nap = () => mode === 'sleep' && !script;
      const setT = (c, w = st.CW) => c.setTransform(st.S * st.D, 0, 0, st.S * st.D, (w - 10) * st.S * st.D, (st.VH - 10) * st.S * st.D);
      const dim = now => { const a = mode === 'sleep' ? (d.dim || [.38, .52]) : [.8, 1]; /* faded as one group, so nothing shows through the animal */ if (now) back.style.transition = group.style.transition = 'none'; back.style.opacity = a[0] / a[1]; group.style.opacity = a[1]; void back.offsetWidth; back.style.transition = group.style.transition = 'opacity 2.5s'; };
      /* world units: the corner of the screen is 0,0 and one unit is S pixels */
      function resize() {
        const W = host.clientWidth, H = host.clientHeight; if (!W || !H) return;
        st.S = clamp(min(W / 440, H / 560), .55, 1.5); st.D = min(level ? 1.25 : 2, opt.dpr || window.devicePixelRatio || 1);
        st.VW = min(W / st.S + 12, d.wide || 640); st.VH = min(H / st.S * .86, 400); st.CW = d.flies ? W / st.S + 12 : st.VW; /* flyers need the whole width */
        for (const [c, w] of [[back, st.VW], [fore, st.CW]]) { c.width = Math.round(w * st.S * st.D); c.height = Math.round(st.VH * st.S * st.D); c.style.width = w * st.S + 'px'; c.style.height = st.VH * st.S + 'px'; c.style.right = c.style.bottom = -10 * st.S + 'px'; }
        d.layout && d.layout(); const b = back.getContext('2d'); b.lineCap = 'round'; setT(b, st.VW); d.back(b); g = fore.getContext('2d'); g.lineCap = 'round';
        if (!st.P) { rest(); st.breath = 0; } frames = null; shown = -1; draw();
      }
      function rest() { for (const k in O) if (k !== 'w') delete O[k]; for (const k in O.w) O.w[k] = 0; st.crumbs = []; bub = []; st.face = st.dir = 1; st.speed = st.sq = st.sqv = st.flick = 0; st.drag = [0, 0]; st.dv = [0, 0]; d.rest(); }
      /* a ready bitmap in world units, drawn once and reused */
      st.sprite = (x, y, w, h, fn) => { const c = sheet(w * st.S * st.D, h * st.S * st.D), q = c.getContext('2d'); q.lineCap = 'round'; q.setTransform(st.S * st.D, 0, 0, st.S * st.D, -x * st.S * st.D, -y * st.S * st.D); fn(q); return (t, dx = 0, dy = 0) => t.drawImage(c, x + dx, y + dy, c.width / st.S / st.D, c.height / st.S / st.D); };
      /* soft light and shade while on the move */
      st.body = (c, fn) => { const w = st.pos(), z = d.size || 1, q = st.face * PI / 2, f = sin(q), F = (abs(f) < .16 ? .16 * (f < 0 ? -1 : 1) : f) * z; c.save(); c.translate(w.x, w.y - (1 - abs(f)) * 3); c.rotate(w.a || 0); c.scale(F * (1 + st.sq * .55), z * (1 - st.sq)); fn(c); c.restore(); };
      function live() {
        const p = st.P.slice(), b = d.tail; d.move(p, st.breath);
        if (b && !O.sleepy) for (let i = b[0], n = (b[1] - b[0]) / 2, j = 0; j < n; j++) { const u = j / (n - 1), q = u * u; p[i + j * 2] += st.drag[0] * q; p[i + j * 2 + 1] += st.drag[1] * q + abs(st.drag[0]) * q * .12; }
        if (blinkAt < 0 && d.eye && !O.sleepy) p[d.eye] *= .05; return p;
      }
      st.live = live;
      function step(e) {
        st.dt = e; st.t += e; if (script && script.next().done) script = null;
        st.breath = .5 - .5 * cos(st.t / (nap() || O.sleepy ? 4.8 : 2.2) * TAU);
        const n = Math.ceil(e / .009), h = e / n;
        for (let j = 0; j < n; j++) {
          for (let i = 0; i < st.P.length; i++) { const t = i >= tl[0] && i < tl[1], u = t ? ((i - tl[0]) >> 1) / ((tl[1] - tl[0]) / 2 - 1) : 0, q = fast.includes(i) ? 24 : st.k * 1.55 * (t ? 1 - u * .5 : 1), z = t ? .62 : .86; st.V[i] += ((st.goal[i] - st.P[i]) * q * q - 2 * z * q * st.V[i]) * h; st.P[i] += st.V[i] * h; }
          st.sqv += (-(st.sq - (O.gather ? .13 : 0)) * 260 - st.sqv * 19) * h; st.sq += st.sqv * h;
        }
        const w = st.pos(); if (px !== undefined) { const vx = (w.x - px) / e, vy = (w.y - py) / e, f = st.face < 0 ? -1 : 1, a = w.a || 0, l = [(vx * cos(a) + vy * sin(a)) * f, -vx * sin(a) + vy * cos(a)]; for (const i of [0, 1]) { const q = clamp(-l[i] * .085, -20, 20); for (let j = 0; j < n; j++) { st.dv[i] += ((q - st.drag[i]) * 110 - st.dv[i] * 11) * h; st.drag[i] += st.dv[i] * h; } } } px = w.x; py = w.y;
        st.face += clamp(st.dir - st.face, -e * 8.5, e * 8.5); st.flick = max(0, st.flick - e * 1.400);
        for (const k of d.fades.concat('run', 'walk', 'air')) O.w[k] = lerp(O.w[k] || 0, O[k] ? 1 : 0, 1 - exp(-e * 11));
        for (const b of bub) b.t += e; bub = bub.filter(b => b.t < b.sec);
        for (const c of st.crumbs) { c.vy += c.g * e; c.x += c.vx * e; c.y += c.vy * e; c.a -= e * c.fade; if (c.spin) c.rot = (c.rot || 0) + c.spin * e; } st.crumbs = st.crumbs.filter(c => c.a > 0);
        if ((blinkAt -= e) < -.13) blinkAt = R(1.800, 5); d.tick && d.tick(e);
      }
      function scene(c) {
        d.scene(c);
        for (const q of st.crumbs) { c.globalAlpha = clamp(q.a, 0, 1) * (q.max || 1); if (q.draw) { c.save(); c.translate(q.x, q.y); c.rotate(q.rot || 0); q.draw(c, q); c.restore(); } else blob(c, q.x, q.y, q.r, q.r, q.c); } c.globalAlpha = 1;
        for (const b of bub) { const h = d.above(st.P), q = st.place(h[0], h[1]), u = b.t / b.sec, z = u < .12 ? 1.250 * u / .12 : u < .2 ? lerp(1.250, 1, (u - .12) / .08) : 1; c.save(); c.translate(q[0] + b.dx * (st.face < 0 ? -1 : 1), q[1] - u * 7); c.scale(z, z); c.globalAlpha = u > .75 ? (1 - u) / .25 : 1; c.font = '800 21px Nunito,system-ui,sans-serif'; c.textAlign = 'center'; c.fillStyle = b.c === '!' ? '#FFC870' : b.c === '♥' ? '#F48FA5' : '#DCE6F5'; c.fillText(b.c, 0, 6); c.restore(); }
      }
      const box = () => { const z = st.S * st.D, x = (st.CW - 10 + d.box[0]) * z | 0, y = (st.VH - 10 + d.box[1]) * z | 0; return [x, y, Math.ceil(d.box[2] * z), Math.ceil(d.box[3] * z)]; };
      function boxed(c, ox, oy) { c.save(); c.setTransform(st.S * st.D, 0, 0, st.S * st.D, (st.CW - 10) * st.S * st.D - ox, (st.VH - 10) * st.S * st.D - oy); scene(c); c.restore(); }
      function draw() {
        if (!g) return;
        if (nap()) {
          const b = box(), m = d.stamp && d.stamp(); if (m !== stamp) { stamp = m; frames = null; } if (!frames) { O.twitch = 0; frames = []; for (let i = 0; i < 9; i++) { const c = sheet(b[2], b[3]), q = c.getContext('2d'); q.lineCap = 'round'; st.breath = i / 8; boxed(q, b[0], b[1]); frames.push(c); } shown = -1; }
          if (shown < 0) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, fore.width, fore.height); setT(g); st.breath = 0; scene(g); }
          const i = Math.round((.5 - .5 * cos(st.t / 4.800 * TAU)) * 8); if (i === shown && !twitch) return; shown = i; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(...b);
          if (twitch) { O.twitch = twitch.v; st.breath = i / 8; g.save(); g.beginPath(); g.rect(...b); g.clip(); boxed(g, 0, 0); g.restore(); O.twitch = 0; } else g.drawImage(frames[i], b[0], b[1]);
          return;
        }
        shown = -1; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, fore.width, fore.height); setT(g); scene(g);
      }
      function tick(e) {
        if (!nap()) { step(e); draw(); return; }
        if (calm) { st.t = 0; draw(); return; }
        st.t += e; if (twitch) { twitch.u += e; twitch.v = twitch.u < .7 ? sin(twitch.u / .35 * PI) : 0; if (twitch.u > .7) { twitch = null; shown = 99; nextTwitch = R(18, 45); } } else if ((nextTwitch -= e) < 0) twitch = { u: 0, v: 0 };
        draw();
      }
      function schedule() {
        clearTimeout(timer); cancelAnimationFrame(raf); if (dead || opt.manual || document.hidden || (calm && !script)) return;
        const sleepy = nap();
        const go = () => {
          const n = performance.now(), real = (n - last) / 1000;
          if (!sleepy && level > 1 && (odd = !odd)) { raf = requestAnimationFrame(go); return; }
          last = n; tick(sleepy ? min(1, real) : min(.05, real));
          /* too slow for this phone: first fewer pixels, then every second frame */
          if (!sleepy && level < 2) { slow = clamp(slow + (real > .026 ? 1 : -.5), 0, 99); if (slow > 45) { slow = 0; if (++level === 1 && st.D > 1.25) resize(); } }
          schedule();
        };
        if (sleepy) timer = setTimeout(go, twitch ? 80 : 250); else raf = requestAnimationFrame(go);
      }
      const vis = () => { last = performance.now(); schedule(); }; document.addEventListener('visibilitychange', vis);
      function set(m) {
        if (m === mode) return; mode = m; twitch = null; O.twitch = 0; dim(); last = performance.now(); px = undefined;
        if (calm) { if (m === 'sleep') rest(); else { O.sleepy = false; d.still(); st.P = st.goal.slice(); } frames = null; shown = -1; draw(); if (m !== 'sleep') return; }
        else script = m === 'sleep' ? (function* () { for (const k of d.fades.concat('run', 'walk', 'air', 'gather')) O[k] = 0; yield* d.bed(); frames = null; })() : d.play();
        schedule();
      }
      resize(); dim(true); last = performance.now(); schedule();
      return { set, resize, tick, color(c) { st.color = c; frames = null; shown = -1; draw(); }, stop() { dead = true; clearTimeout(timer); cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); group.remove(); }, get resting() { return nap(); }, get level() { return level; }, _st: st, _d: d, _run(fn) { script = fn(); } };
    };
    (window.Companions = window.Companions || {})[id] = { ...info, mount };
  }
  Companion.kit = { TAU, sin, cos, min, max, abs, hypot, atan2, exp, PI, lerp, clamp, ease, R, pick, seeded, sheet, spline, tube, at, HAIR, hairs, knee, blob, line, shape, grad, glow, fuzz, TAIL, pose, I, leg, quad, tailLine, gait, eye, melt, plank, birdPose, BI, feather, openWing, bird };
  window.Companion = Companion;
})();
