/* Focus companion: Panda, in a bamboo grove. Needs kit.js. */
(function () {
  'use strict';
  const { TAU, sin, cos, min, max, abs, PI, lerp, clamp, ease, R, pick, seeded, HAIR, spline, tube, hairs, blob, line, shape, grad, glow, fuzz, eye, melt } = Companion.kit;
  const BLACK = '#262A33', SHEEN = '#4A515F', LIT = '#3A404C';
  /* seen from the front. body: centre height, half width, half height, lean; head: x y tilt; hands; feet; eye; ear */
  const pose = o => [...o.body, ...o.head, ...o.l, ...o.r, ...(o.fl || [-24, -10]), ...(o.fr || [24, -10]), o.eye ?? 1, o.ear || 0], EYE = 15, EAR = 16;
  const POSES = {
    sleep: pose({ body: [-30, 32, 30.500, 0], head: [4, -57, .2], l: [-11, -24], r: [12, -23], fl: [-26, -10], fr: [26, -10], eye: 0, ear: .1 }),
    sit: pose({ body: [-31.500, 30, 32, 0], head: [0, -69, 0], l: [-16, -23], r: [16, -23] }),
    eat: pose({ body: [-31, 30.500, 31.500, 0], head: [-1, -67, .05], l: [-9, -37], r: [17, -46] }),
    reach: pose({ body: [-32, 29.500, 32.500, .1], head: [6, -71, .12], l: [-13, -26], r: [45, -84], fl: [-23, -10], fr: [25, -10] }),
    ball: pose({ body: [-30, 30, 30, 0], head: [0, -42, 0], l: [-15, -21], r: [15, -21], fl: [-14, -10], fr: [14, -10], eye: 0, ear: -.35 }),
    side: pose({ body: [-30, 30, 30.500, 0], head: [0, -62, .1], l: [-23, -50], r: [24, -46], fl: [-21, -4], fr: [21, -4] })
  };
  /* a stalk whose bitten end is at 0,0 */
  function bamboo(g, n) { const l = 50 * n; if (l < 3) return; if (n > .12) for (const a of [-.55, -.1, .4]) { g.save(); g.translate(l - 1, 0); g.rotate(a); shape(g, 'M0 0Q9-4.500 20 0Q9 3.500 0 0Z', a ? '#7FAE50' : '#9CC76A'); line(g, .5, 'rgba(230,245,200,.4)', 2, 0, 17, 0); g.restore(); } g.fillStyle = grad(g, 0, -2.700, 0, 2.700, '#C0D982', '#86A84E', '#567831'); g.fillRect(0, -2.600, l, 5.200); for (let x = l - 9; x > 2; x -= 15) line(g, 1.100, '#4B6A2A', x, -2.600, x, 2.600); blob(g, 0, 0, 1.300, 2.600, '#EDF3CC'); }
  function head(g, P, o) {
    const e = P[EYE], L = o.look || 0; g.save(); g.translate(P[4], P[5]); g.rotate(P[6]);
    for (const s of [1, -1]) { g.save(); g.translate(s * 13.500 + L * .2, -13); g.rotate(P[EAR] * s + (s < 0 ? (o.twitch || 0) * .3 : 0)); blob(g, 0, 0, 7.300, 7, BLACK); blob(g, .3, 1, 4, 4, SHEEN); g.restore(); }
    const f = new Path2D('M-20 2C-20-9-12-17 0-17C12-17 20-9 20 2C20 11 13 16.500 0 16.500C-13 16.500-20 11-20 2Z'); shape(g, f, grad(g, 0, -17, 0, 17, '#FFFFFF', '#F1F0EE', '#CDCED4')); g.save(); g.clip(f); fuzz(g, 0, 0, 20, 17, 110, 'rgba(255,255,255,.7)', 'rgba(140,146,160,.28)', 4, 80); blob(g, L - 12.500, 7.500, 4, 2.600, 'rgba(244,160,160,.3)'); blob(g, L + 12.500, 7.500, 3.600, 2.600, 'rgba(244,160,160,.3)'); g.restore();
    for (const s of [-1, 1]) { blob(g, L + s * 8, -.6, 5.200, 6.600, BLACK, s * .55); if (e < .13) line(g, 1.300, '#9AA3B5', L + s * 7.600 - 2.600, -.8, L + s * 7.600, .9, L + s * 7.600 + 2.600, -.8); else { eye(g, L + s * 7.400, -1.200, 2.700, e, { white: '#0E1016', lid: BLACK, lash: BLACK }); } }
    const m = L * 1.400; blob(g, m, 7.500, 7.500, 5.300, '#FFFFFF'); shape(g, `M${m - 3} 4.500Q${m} 3 ${m + 3} 4.500Q${m + 1.500} 7.300 ${m} 7.500Q${m - 1.500} 7.300 ${m - 3} 4.500Z`, BLACK);
    if (o.mouth > .5) blob(g, m, 10.500, 2.800, min(4.200, o.mouth), '#7C3440'); else { line(g, 1, '#4A4F5C', m, 7.500, m, 9.600, m - 3, 9.800); line(g, 1, '#4A4F5C', m, 7.500, m, 9.600, m + 3, 9.800); } g.restore();
  }
  function panda(g, P, o) {
    const [by, bw, bh] = P; g.save(); g.rotate(P[3]);
    const bod = new Path2D(`M0 ${by - bh}C${bw * .7} ${by - bh} ${bw * .98} ${by - bh * .3} ${bw} ${by + bh * .3}C${bw * 1.010} ${by + bh * .82} ${bw * .6} ${by + bh} 0 ${by + bh}C${-bw * .6} ${by + bh} ${-bw * 1.010} ${by + bh * .82} ${-bw} ${by + bh * .3}C${-bw * .98} ${by - bh * .3} ${-bw * .7} ${by - bh} 0 ${by - bh}Z`);
    shape(g, bod, glow(g, -5, by - 2, 4, bw * 1.350, '#FFFFFF', '#F3F2F0', '#C9CBD2')); g.save(); g.clip(bod); fuzz(g, 0, by + bh * .3, bw, bh * .75, 130, 'rgba(255,255,255,.8)', 'rgba(140,146,162,.26)', 4.500, 90, .4);
    /* the black yoke over the shoulders */
    shape(g, `M${-bw - 4} ${by - bh - 4}L${bw + 4} ${by - bh - 4}L${bw + 4} ${by - bh * .12}Q${bw * .5} ${by - bh * .36} 0 ${by - bh * .3}Q${-bw * .5} ${by - bh * .36} ${-bw - 4} ${by - bh * .12}Z`, BLACK); for (let i = 0; i < 90; i++) { const u = HAIR[i].u * 2 - 1, x = u * bw, y = by - bh * (.3 - .16 * u * u); line(g, .9, i % 5 ? BLACK : '#8E94A2', x, y - 3, x + HAIR[i].j * 2.500, y + 1 + HAIR[i].l * 1.900); } g.restore();
    /* legs stretched out towards you, soles showing */
    for (const s of [-1, 1]) { const fx = P[s < 0 ? 11 : 13], fy = P[s < 0 ? 12 : 14]; g.fillStyle = BLACK; tube(g, spline([[s * bw * .5, by + bh * .5, 11], [(s * bw * .5 + fx) / 2 + s * 2, (by + bh * .5 + fy) / 2 - 1, 11], [fx, fy, 10]], 8)); g.fill(); fuzz(g, (s * bw * .5 + fx) / 2, (by + bh * .5 + fy) / 2 - 2, 11, 9, 26, 'rgba(120,130,152,.4)', 'rgba(8,10,14,.4)', 4, 60, s); g.save(); g.translate(fx, fy); g.rotate(s * .2); blob(g, 0, 0, 10.300, 10.800, LIT); blob(g, 0, 0, 9, 9.500, BLACK); blob(g, 0, 2.600, 5, 4, '#6B6470'); for (const k of [-1, 0, 1]) blob(g, k * 4.200, -3.600 - (k ? 0 : 1.300), 1.800, 2, '#6B6470'); g.restore(); }
    const arm = s => { const x0 = s * bw * .64, y0 = by - bh * .42, x1 = P[s < 0 ? 7 : 9], y1 = P[s < 0 ? 8 : 10], d = max(6, Math.hypot(x1 - x0, y1 - y0)), l = max(15, d * .54), q = d / 2 / l, h = Math.sqrt(max(0, l * l - d * d / 4)), ex = (x0 + x1) / 2 + s * h * abs(y1 - y0) / d, ey = (y0 + y1) / 2 + h * .35 * (1 - q * .5); const S = spline([[x0, y0, 9.500], [ex, ey, 8.600], [x1, y1, 7.300]], 12); g.fillStyle = BLACK; tube(g, S); g.fill(); hairs(g, S, 0, 70, .13, 1.200, v => v > .35 ? SHEEN : v > 0 ? LIT : null, [.85, .97]); line(g, 1, 'rgba(120,130,152,.35)', x1 - 3, y1 + 3, x1 - 2.500, y1 + 5.500); line(g, 1, 'rgba(120,130,152,.35)', x1 + 1.500, y1 + 3.500, x1 + 1.500, y1 + 6); };
    if (o.w && o.carry) { arm(-1); head(g, P, o); g.save(); g.translate(P[4] + 1, P[5] + 11); g.rotate(.52); bamboo(g, o.left ?? 1); g.restore(); arm(1); }
    else if (o.tuck) { head(g, P, o); arm(-1); arm(1); } else { arm(-1); if (P[10] > -60) arm(1); head(g, P, o); if (P[10] <= -60) arm(1); }
    g.restore();
  }

  const Y = -50, SPOT = -104;
  const RAD = 30; /* rolls like a ball this big, so it never slides */
  Companion('panda', { name: 'Panda', v: 2 }, st => {
    const O = st.O; let left, front, leaves; const right = SPOT + 40;
    function* munch(sec) {
      O.carry = 'paws'; yield* st.to('eat', .6, 5); O.chew = 1;
      yield* st.during(sec, (u, q) => { O.left = 1 - .95 * q; O.chew = (u % 2.400) < 1.900; if (O.chew && Math.random() < st.dt * 4) st.crumb(pick(['#8DB85C', '#C6DB8E']), 0, -54); }); O.chew = 0; O.left = 0; O.carry = null; yield* st.to('sit', .7, 5); if (Math.random() < .5) { st.say('♥', 1.500); yield* st.wait(1); }
    }
    function* fetch() { O.look = 2.500; yield* st.to('reach', .8, 4.500); O.tug = 1; yield* st.wait(.9); O.tug = 0; O.left = 1; for (let i = 0; i < 5; i++) leaf(st.pos().x + R(20, 60), -R(130, 220)); st.sqv += 1.500; O.look = 0; O.carry = 'paws'; yield* st.to('eat', .5, 7); yield* munch(R(6, 9)); }
    const leaf = (x, y) => leaves.length < 14 && leaves.push({ x, y, p: R(0, 6), v: R(16, 30), k: R(.7, 1.100), a: 1 });
    /* lean back, tuck in, go over like a ball, rock to a stop, sit up */
    function* tumble(to) {
      const x0 = st.s, n = Math.sign(to - x0) || 1, turns = max(1, Math.round(abs(to - x0) / (TAU * RAD))), dx = n * turns * TAU * RAD, T = 1.250 + turns * .35;
      O.tuck = 1; st.goal = POSES.ball; st.k = 6; yield* st.during(.5, (u, q) => { O.roll = -n * .26 * ease(min(1, q)); st.s = x0 + O.roll * RAD; });
      const r0 = O.roll, r1 = dx / RAD; yield* st.during(T, (u, q) => { const k = min(1, q), v = k * k * k * (k * (k * 6 - 15) + 10); O.roll = lerp(r0, r1, v); st.s = x0 + O.roll * RAD; });
      yield* st.during(.8, u => { const w = n * .2 * Math.exp(-u * 4) * sin(u * 9); O.roll = r1 + w; st.s = x0 + dx + w * RAD; if (u > .3) { st.goal = POSES.sit; st.k = 6; O.tuck = 0; } }); O.roll = 0; st.s = x0 + dx; O.tuck = 0; yield* st.wait(.25);
    }
    const span = TAU * RAD, fits = n => { const x = st.s + n * span; return x > left && x < right; };
    function* roll(home) { const n = home ? Math.sign(SPOT - st.s) || 1 : fits(-1) && (!fits(1) || Math.random() < .5) ? -1 : 1; if (!home && !fits(n)) { yield* rock(); return; } yield* tumble(st.s + n * span); if (home) return; if (Math.random() < .5) st.say('!', 1); O.dizzy = 1; yield* st.wait(1.200); O.dizzy = 0; yield* st.wait(.4); }
    /* not enough room for a whole turn: tip onto one side, wave the feet, rock back up */
    function* rock() { const n = st.s < SPOT - 40 ? 1 : -1, x0 = st.s, go = function* (a, b, T) { yield* st.during(T, (u, q) => { O.roll = lerp(a, b, ease(min(1, q))); st.s = x0 + O.roll * RAD; }); }; st.goal = POSES.ball; O.tuck = 1; st.k = 6; yield* go(0, -n * .2, .4); yield* go(-n * .2, n * 1.350, .75); O.tuck = 0; st.goal = POSES.side; st.k = 5; O.kick = 1; yield* st.wait(R(2.500, 4)); O.kick = 0; st.goal = POSES.ball; O.tuck = 1; yield* st.wait(.4); yield* go(n * 1.350, -n * .16, .75); O.tuck = 0; st.goal = POSES.sit; yield* go(-n * .16, 0, .4); st.s = x0; O.roll = 0; yield* st.wait(.3); }
    const d = {
      poses: POSES, eye: EYE, fast: [EYE], size: .98, box: [-162, -152, 116, 108], dim: [.36, .46], fades: ['chew', 'tug', 'dizzy', 'kick'], above: P => [P[4] + 22, P[5] - 26],
      layout() {
        left = -st.VW + 78; leaves = leaves || [];
        front = st.sprite(-st.VW + 10, -64, st.VW, 64, g => { const r = seeded(8); for (let i = 0; i < 26; i++) { const x = -st.VW + 40 + r() * st.VW; if (x < -st.VW + 70 && r() < .5) continue; fern(g, x, -20 + r() * 12, r); } melt(g, st, ['x', -st.VW + 20, -st.VW + 110], ['y', 4, -30]); });
      },
      back(b) {
        const top = -st.VH + 14, r = seeded(23); blob(b, -96, -210, 170, 170, glow(b, -96, -210, 10, 170, 'rgba(120,170,140,.2)', 'rgba(70,120,100,.08)', 'rgba(40,80,70,0)'));
        const cane = (x, w, c, lean, seed) => { const q = seeded(seed); let y = 6, X = x; while (y > top) { const h = 38 + q() * 12, x1 = X + lean * h; b.fillStyle = grad(b, X - w / 2, 0, X + w / 2, 0, c[0], c[1], c[2]); b.beginPath(); b.moveTo(X - w / 2, y); b.lineTo(x1 - w / 2, y - h); b.lineTo(x1 + w / 2, y - h); b.lineTo(X + w / 2, y); b.fill(); line(b, 1.700, 'rgba(12,20,8,.7)', x1 - w / 2 - .5, y - h, x1 + w / 2 + .5, y - h); line(b, .9, 'rgba(214,232,170,.35)', x1 - w / 2, y - h + 1.800, x1 + w / 2, y - h + 1.800); if (y < -110 && q() < .75) spray(b, x1 + (q() < .5 ? -w / 2 : w / 2), y - h, q() < .5 ? -1 : 1, q, w / 13); y -= h; X = x1; } };
        for (let i = 0; i < 9; i++) cane(-190 + i * 26 + r() * 10, 6 + r() * 3, ['#1C2C1C', '#2A3F28', '#142014'], (r() - .5) * .06, 50 + i);
        for (const [x, w, l] of [[-212, 11, -.03], [-172, 13, .02], [-150, 9, .05], [-44, 12, -.03], [-22, 14, .01], [2, 12, .03]]) cane(x, w, ['#4B6A33', '#7E9C4E', '#33491F'], l, x * -7 | 0);
        melt(b, st, ['y', top, top + 170]);
        const gx = -st.VW + 20; shape(b, `M${gx} ${Y + 5}Q${gx + 90} ${Y - 6} -160 ${Y - 4}T30 ${Y - 6}L30 14L${gx} 14Z`, grad(b, 0, Y - 6, 0, 8, '#3A4A28', '#222E17', '#080B05')); for (let i = 0; i < 240; i++) { const x = gx + r() * (-gx + 20), y = Y - 4 + r() * 26; line(b, 1, ['#4F6433', '#66803F', '#2C3A1C', '#7B6B3A'][r() * 4 | 0], x, y, x + (r() - .5) * 5, y - 3 - r() * 5); }
        melt(b, st, ['x', gx, gx + 90], ['y', 8, -30]);
      },
      where: s => ({ x: s, y: Y, a: 0 }),
      rest() { st.free = null; st.s = SPOT; st.dir = st.face = 1; O.sleepy = true; O.left = 1; O.roll = 0; st.setPose(POSES.sleep); },
      still() { O.sleepy = false; O.carry = 'paws'; O.left = 1; st.goal = POSES.eat; },
      tick(e) { if (Math.random() < e * .16) leaf(R(-200, 0), -R(200, 300)); for (const q of leaves) { q.y += q.v * e; q.x += sin(st.t * 1.700 + q.p) * 22 * e; if (q.y > Y + 4) q.a -= e; } leaves = leaves.filter(q => q.a > 0); if (O.sleepy) for (const q of leaves) q.a -= e * .5; },
      move(p, br) {
        const t = st.t, w = st.w; if (O.sleepy) { p[1] += br * 1.200; p[2] += br * .8; p[0] -= br * .8; p[5] -= br * 1.300; p[8] -= br * 1.100; p[10] -= br * 1.100; O.mouth = 0; return; }
        p[1] += br * .5; p[5] -= br * .9; const c = w('chew'), g = w('tug'), z = w('dizzy'), k = w('kick'); p[5] += sin(t * 15) * .8 * c; p[10] += sin(t * 7.500) * .8 * c; p[8] += sin(t * 7.500) * .8 * c; O.mouth = c > .3 ? 1.400 + sin(t * 15) * 1.300 : O.yawn || 0;
        if (g > .01) { p[9] += sin(t * 22) * 2.500 * g; p[10] += 4 * sin(t * 11) * g; p[3] += sin(t * 11) * .03 * g; } if (z > .01) { p[6] += sin(t * 7) * .17 * z; p[4] += cos(t * 7) * 2.500 * z; } if (k > .01) { p[8] += sin(t * 5) * 5 * k; p[10] += sin(t * 5 + 2) * 5 * k; p[12] += sin(t * 5 + 1) * 5 * k; p[14] += sin(t * 5 + 3) * 5 * k; p[6] += sin(t * 2.500) * .12 * k; }
      },
      scene(c) {
        blob(c, st.pos().x, Y + 1, 40, 4, 'rgba(0,0,0,.35)'); const T = st.live(); st.body(c, g => { if (O.roll) { g.translate(0, -RAD); g.rotate(O.roll); g.translate(0, RAD); } panda(g, T, O); });
        for (const q of leaves) { c.save(); c.globalAlpha = clamp(q.a, 0, 1); c.translate(q.x, q.y); c.rotate(sin(st.t * 1.700 + q.p) * .9 + q.p); c.scale(q.k, q.k); shape(c, 'M-9 0Q0-4 10 0Q0 3-9 0Z', '#8DB85C'); c.restore(); } front(c);
      },
      *play() {
        if (O.sleepy) { yield* st.during(.35, (u, q) => { O.twitch = sin(q * PI); }); O.twitch = 0; const a = POSES.sleep.slice(); a[5] += 5; a[6] += .08; yield* st.to(a, .7, 3); O.sleepy = false; st.say('!', 1); yield* st.to('sit', .9, 7); const y = POSES.sit.slice(); y[EYE] = 0; y[5] -= 2; y[6] = -.1; st.goal = y; st.k = 5; yield* st.during(1.300, (u, q) => { O.yawn = 4.200 * sin(min(1, q) * PI); }); O.yawn = 0; yield* st.to('sit', .3, 7); }
        yield* fetch(); yield* roll();
        for (;;) { const r = Math.random(); if (r < .4) yield* fetch(); else if (r < .68) yield* roll(); else if (r < .82) yield* rock(); else { yield* st.to('sit', R(.8, 1.600), 5); O.look = pick([-5, 5]); yield* st.wait(1.200); O.look = 0; yield* st.wait(.4); } }
      },
      *bed() {
        O.look = 0; O.mouth = 0; O.yawn = 0; O.carry = null; O.tuck = 0;
        if (!O.sleepy) {
          /* stopped halfway through a roll: finish it first */
          if (O.roll) { const a = O.roll, x = st.s, b = Math.round(a / TAU) * TAU; O.tuck = 1; st.goal = POSES.ball; st.k = 7; yield* st.during(.35 + abs(b - a) * .22, (u, q) => { const v = ease(min(1, q)); O.roll = lerp(a, b, v); st.s = x + (O.roll - a) * RAD; }); O.roll = 0; O.tuck = 0; }
          if (abs(SPOT - st.s) > 1) { const k = Math.round((SPOT - st.s) / span); if (k) yield* roll(1); }
          yield* st.to('sit', .6, 6); const x = st.s; if (abs(SPOT - x) > 1) yield* st.during(max(.4, abs(SPOT - x) / 40), (u, q) => { const v = ease(min(1, q)); st.s = lerp(x, SPOT, v); O.roll = sin(u * 11) * .07 * sin(min(1, q) * PI); }); O.roll = 0; st.s = SPOT;
          const y = POSES.sit.slice(); y[EYE] = 0; st.goal = y; yield* st.during(1.200, (u, q) => { O.yawn = 4.200 * sin(min(1, q) * PI); }); O.yawn = 0;
        }
        const p = POSES.sleep.slice(); p[EYE] = .4; yield* st.to(p, 1.300, 2.500); O.sleepy = true; yield* st.to('sleep', 2.200, 3); st.setPose(POSES.sleep); leaves = []; st.t = 0;
      }
    };
    function spray(g, x, y, s, q, z) { for (let i = 0; i < 4; i++) { g.save(); g.translate(x, y); g.scale(s * z * 1.200, z * 1.200); g.rotate(-.5 + i * .38 + q() * .2); shape(g, 'M0 0Q9-5 25 0Q9 4 0 0Z', ['#5F8440', '#769B4C', '#466530'][q() * 3 | 0]); line(g, .5, 'rgba(220,240,180,.35)', 2, 0, 22, 0); g.restore(); } }
    function fern(g, x, y, r) { for (let i = 0; i < 6; i++) { const a = -PI / 2 + (i - 2.500) * .34 + (r() - .5) * .2, l = 13 + r() * 14, X = x + cos(a) * l, Y1 = y + sin(a) * l; line(g, 2.200, ['#33471F', '#48602C', '#26361A'][r() * 3 | 0], x, y, x + cos(a) * l * .5, y + sin(a) * l * .7, X, Y1 + 4); } }
    return d;
  });
})();
