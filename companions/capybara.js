/* Focus companion: Capybara, in a hot spring. Needs kit.js. */
(function () {
  'use strict';
  const { TAU, sin, cos, min, max, abs, PI, lerp, clamp, ease, R, pick, seeded, spline, tube, at, hairs, blob, line, shape, grad, glow, eye, fuzz, melt } = Companion.kit;
  const FUR = ['#5A3A22', '#7A5232', '#9A6C43', '#B78858', '#D6AD7C'];
  const WY = -74; /* the water line */
  /* pose: body lift, head x, head y, head angle, eye, ear, jaw */
  const pose = (b, x, y, a, e, r = 0, j = 0) => [b, x, y, a, e, r, j];
  const POSES = { doze: pose(3, 46, -26, .03, 0), chill: pose(0, 46, -31, 0, .5), awake: pose(-1, 46, -34, -.04, .92), up: pose(-3, 45, -38, -.2, .8), sunk: pose(15, 47, -9, -.12, .55), yawn: pose(-2, 45, -36, -.24, 0, -.2, 7) };
  const HEAD = new Path2D('M-22 9C-25-5-19-17-5-19C6-20.500 16-18.500 25-15.500C34-13 38.500-7.500 38.500 0C38.500 8 35 13 27 14.500C14 17.500-4 20-14 18C-19 16.500-21 14-22 9Z');
  function orange(g, z = 1) {
    g.save(); g.scale(z, z); blob(g, 0, 0, 9.500, 8.900, glow(g, -3, -3.500, 1, 13, '#FFC765', '#F39A2B', '#C96A12')); for (const [x, y] of [[-4, 2], [2, 4], [5, -1], [-1, -2], [-6, -2], [3, -5], [0, 6]]) blob(g, x, y, .5, .5, 'rgba(150,70,10,.4)');
    line(g, 1.300, '#5C4320', 0, -8, .4, -10.500); shape(g, 'M.4-9.800C4-14.500 9-14 11-12C8-8.500 4-8 .4-9.800Z', '#5F8A3A'); line(g, .6, 'rgba(220,240,180,.5)', 1.500, -10, 5, -12, 9, -12); g.restore();
  }
  function capy(g, p, o, t) {
    const [b, hx, hy, ha, e, ear, jaw] = p, S = spline([[-66, 6 + b, 15], [-50, -9 + b, 26], [-20, -14 + b, 31], [8, -12 + b, 28], [lerp(20, hx, .3), lerp(-14 + b, hy, .4), 22], [lerp(24, hx, .62), lerp(-10 + b, hy, .75), 17]], 28);
    g.fillStyle = FUR[2]; tube(g, S); g.fill(); g.save(); g.clip(); g.fillStyle = FUR[1]; tube(g, S, .7, -.6); g.fill(); g.fillStyle = FUR[3]; tube(g, S, .34, .78); g.fill();
    hairs(g, S, 0, 330, .06, 1.500, v => v > .72 ? FUR[4] : v > .3 ? FUR[3] : v > -.2 ? FUR[2] : v > -.6 ? FUR[1] : FUR[0], [.96, .98], -.1); g.restore(); hairs(g, S, 0, 160, .045, 1.200, v => v > .82 ? FUR[3] : v > .7 ? FUR[4] : null, [.97, 1.050], -.1);
    g.save(); g.translate(hx, hy); g.rotate(ha);
    const E = (x, y, c, s) => { g.save(); g.translate(x, y); g.rotate(-.25 + ear + s); blob(g, 0, -4, 5, 5.800, c); blob(g, .8, -3.600, 2.900, 3.600, '#4B2F20'); g.restore(); };
    E(-4.500, -17.500, FUR[1], 0);
    if (jaw > .4) { shape(g, `M6 10L34 8L32 ${12 + jaw}Q22 ${18 + jaw} 6 16Z`, FUR[1]); shape(g, `M12 10L34 7L31 ${11 + jaw * .8}Q22 ${14 + jaw} 13 14Z`, '#7C3440'); g.fillStyle = '#F6EFDC'; g.fillRect(29, 8, 4, 3.600); }
    shape(g, HEAD, grad(g, -4, -19, 4, 18, '#C39463', '#A67648', '#7E5535')); g.save(); g.clip(HEAD);
    blob(g, 34, 0, 17, 18, glow(g, 38, -2, 2, 20, 'rgba(74,46,30,.85)', 'rgba(92,60,38,.6)', 'rgba(110,74,46,0)')); blob(g, 8, 6, 8, 5, 'rgba(236,150,120,.3)');
    fuzz(g, -2, -1, 21, 16, 120, 'rgba(232,194,146,.42)', 'rgba(74,44,24,.3)', 5, 20); g.restore();
    E(-12, -14.500, FUR[2], (o.twitch || 0) * .5);
    eye(g, 7, -7.500, 3.300, e, { lid: '#A67648', lash: '#2E1A10', lw: 1.600 }); if (e >= .13) line(g, 1.100, 'rgba(60,34,20,.6)', 3, -12, 7, -13, 11, -11.500);
    blob(g, 34, -7, 2.300, 1.700, '#2A1712', .5); line(g, 1.300, '#4A2C1C', 38, 5.500, 33, 9 + jaw * .2, 24, 7.500 + (o.smile || 0)); for (const a of [-1, 1, 3]) line(g, .5, 'rgba(255,240,215,.3)', 30, 3 + a, 38, 4 + a * 1.600, 45, 5 + a * 3);
    if (o.leaf) { g.save(); g.translate(37, 6); g.rotate(.2 + sin(t * 13) * .12); const n = o.leaf; line(g, 1.500, '#6E9A4A', 0, 0, 12 * n, 2, 20 * n, 8); shape(g, `M${8 * n} 2Q${16 * n}-6 ${24 * n} 1Q${16 * n} 5 ${8 * n} 2Z`, '#8DB85C'); g.restore(); }
    g.restore();
  }
  Companion('capybara', { name: 'Capybara', v: 1 }, st => {
    const O = st.O, CX = -128; let L, oranges, rip, steam, water, puff;
    const headTop = (n, p) => { const a = p[3], y = -27 - n * 16, x = -1 + sin(st.t * 1.300 + n) * n * .8; return [st.pos().x + st.face * .94 * (p[1] + x * cos(a) - y * sin(a)), WY + 6 + .94 * (p[2] + x * sin(a) + y * cos(a))]; };
    const ripple = (x, y, r = 8, a = .7) => rip.push({ x, y, r, a });
    const splash = (x, n = 6) => { ripple(x, WY + 4, 6, 1); for (let i = 0; i < n; i++) st.crumb('rgba(190,226,240,.9)', x, WY, { world: 1, vx: R(-40, 40), vy: R(-90, -40), r: R(.9, 2), fade: 1.700 }); };
    const loose = () => oranges.filter(q => q.m === 'float'), stack = () => oranges.filter(q => q.m === 'head').sort((a, b) => a.n - b.n);
    function* blink(e = .5) { st.goal = st.goal.slice(); st.goal[4] = 0; yield* st.wait(R(.4, 1)); st.goal[4] = e; }
    function* chill(sec) { yield* st.to(O.leaf ? 'awake' : 'chill', .6, 2.600); for (let u = 0; u < sec;) { const q = R(1.200, 2.600); yield* st.wait(q); u += q; if (Math.random() < .5) yield* blink(); else if (Math.random() < .5) yield* st.during(.35, (v, k) => { O.twitch = sin(k * PI * 2); }); O.twitch = 0; } }
    /* sink, slide under a floating orange, and come up wearing it */
    function* wear(q) {
      yield* st.to('sunk', 1, 2.200); const hx = 43 * .94;
      let u = 0; const x0 = st.s, x1 = clamp(q.x - st.face * hx, L + 66, -62); if (abs(x1 - x0) > 3) for (let w = 0; u < 1; u = min(1, u + st.dt / max(.9, abs(x1 - x0) / 26))) { st.s = lerp(x0, x1, ease(u)); if ((w += st.dt) > .3) { w = 0; ripple(st.s + st.face * 70, WY + 5, 5, .5); } yield; }
      q.m = 'head'; q.n = 0; q.jump = 0; splash(q.x, 5); st.say('♪', 1.800); yield* st.to('awake', 1, 2.600); yield* st.to('chill', .6, 2.600);
    }
    /* one more drops from above and lands on the pile */
    function* drop() {
      const n = stack().length, q = loose()[0]; if (!q) return; q.m = 'gone'; yield* st.wait(.5); const T = headTop(n, st.P); q.m = 'fall'; q.x = T[0]; q.y = -st.VH; q.v = 0;
      for (;;) { q.v += 520 * st.dt; q.y += q.v * st.dt; if (q.y >= headTop(n, st.live())[1]) break; yield; } q.m = 'head'; q.n = n; st.V[2] += 50; st.goal = st.goal.slice(); st.goal[4] = 1; yield* st.wait(.7); if (Math.random() < .6) st.say('…', 1.500); yield* st.to('chill', .8, 2.400);
    }
    function* tumble() { for (const q of stack().reverse()) { q.m = 'roll'; q.vx = st.face * R(14, 30); q.vy = -50; yield* st.wait(.16); } yield* st.wait(.8); }
    function* yawn() { st.k = 3; st.goal = POSES.yawn; yield* st.wait(.5); if (stack().length > 1) yield* tumble(); yield* st.wait(.9); yield* st.to('chill', .8, 2.600); }
    function* bubbles() { yield* st.to('sunk', .9, 2.200); yield* st.during(2.400, () => { if (Math.random() < st.dt * 9) { const x = st.s + st.face * R(70, 86); st.crumb('rgba(200,232,244,.55)', x, WY + 3, { world: 1, vx: 0, vy: -8, g: -10, r: R(1.300, 3), fade: 1.600 }); if (Math.random() < .3) ripple(x, WY + 6, 3, .5); } }); yield* st.to('chill', 1, 2.400); }
    function* munch() { O.leaf = 1; yield* st.to('awake', .5, 3); yield* st.during(4.500, (u, q) => { O.leaf = 1 - q * .85; O.chew = 1; }); O.leaf = 0; O.chew = 0; yield* chill(1); }
    function* drift() { const x = st.s + (st.s < (L + 66 + -62) / 2 ? 1 : -1) * R(20, 46), x1 = clamp(x, L + 66, -62), x0 = st.s, T = abs(x1 - x0) / 13; if (T < .5) return; let w = 0; yield* st.during(T, (u, q) => { st.s = lerp(x0, x1, ease(min(1, q))); if ((w += st.dt) > .7) { w = 0; ripple(st.s + st.face * 60, WY + 5, 8, .5); } }); }
    const d = {
      poses: POSES, eye: 4, fast: [4], size: .94, box: [-216, -160, 172, 104], dim: [.36, .52], fades: ['chew'], wide: 470, above: p => [p[1] + 14, p[2] - 30 - 16 * stack().length],
      layout() {
        L = max(-st.VW + 42, -330); st.s = CX;
        if (!oranges) { rip = []; steam = Array.from({ length: 9 }, (_, i) => ({ u: i / 9, x: Math.random(), k: R(.7, 1.300) })); oranges = [0, 1, 2].map(i => ({ m: 'float', f: [.09, .3, .93][i], ph: i * 2, x: 0, y: 0, rot: 0 })); }
        oranges.forEach(q => { q.home = lerp(L + 18, -12, q.f); if (q.m === 'float') q.x = q.home; });
        puff = st.sprite(-32, -32, 64, 64, g => blob(g, 0, 0, 32, 32, glow(g, 0, 0, 0, 32, 'rgba(215,226,238,.22)', 'rgba(205,218,232,.09)', 'rgba(200,214,230,0)')));
        /* near water, drawn over the animal so it sits in the pool */
        water = st.sprite(L - 20, WY - 2, -L + 60, 84, g => {
          const w = new Path2D(`M${L} ${WY + 6}C${L + 40} ${WY - 1} ${L + 90} ${WY + 1} -150 ${WY + 1}C-90 ${WY + 1}-40 ${WY - 1} 24 ${WY + 3}L24 -24C-60 -12 ${L + 60} -14 ${L + 14} -36C${L - 4} -46 ${L - 6} -62 ${L} ${WY + 6}Z`);
          g.save(); g.clip(w); g.fillStyle = grad(g, 0, WY, 0, -16, 'rgba(66,128,138,.62)', 'rgba(38,92,108,.9)', '#173C4A'); g.fillRect(L - 20, WY - 2, 400, 90); const r = seeded(4); for (let i = 0; i < 34; i++) { const x = L + r() * -L, y = WY + 5 + r() * 48, l = 8 + r() * 26; line(g, .7 + r(), `rgba(190,232,232,${.07 + r() * .16})`, x, y, x + l / 2, y - 1.500, x + l, y); } g.restore();
          stones(g, seeded(12));
          function stones(g, r) { for (const [x, y, a, b] of [[L + 2, -56, 17, 12], [L + 18, -38, 20, 13], [L + 50, -26, 24, 13], [L + 92, -19, 25, 13], [-196, -15, 27, 13], [-146, -12, 28, 14], [-94, -14, 27, 14], [-46, -16, 28, 14], [2, -18, 26, 15]]) stone(g, x, y, a, b, r); }
        });
      },
      back(b) {
        const r = seeded(31), top = -st.VH + 14;
        /* bamboo fence and a stone lantern behind the pool */
        for (let x = -196; x < 30; x += 11.500) { const h = 205 + sin(x * .7) * 4, c = r() < .5 ? ['#3B4526', '#59663A', '#2A331B'] : ['#434A28', '#646C3E', '#2E351C']; b.fillStyle = grad(b, x, 0, x + 11, 0, ...c); b.fillRect(x, -h, 10.500, h - 70); for (let y = -h + 20 + r() * 30; y < -80; y += 40) { line(b, 1.600, 'rgba(16,20,8,.6)', x, y, x + 10.500, y); line(b, .7, 'rgba(200,210,150,.3)', x, y + 1.500, x + 10.500, y + 1.500); } }
        for (const y of [-186, -116]) { b.fillStyle = grad(b, 0, y, 0, y + 7, '#5E5030', '#2F2715'); b.fillRect(-198, y, 230, 7); for (let x = -190; x < 20; x += 34) line(b, 1.500, '#15110A', x, y - 2, x + 4, y + 9); }
        const lx = L + 26; blob(b, lx, -132, 60, 60, glow(b, lx, -132, 4, 60, 'rgba(255,190,96,.4)', 'rgba(255,170,80,.12)', 'rgba(255,160,70,0)')); const S = ['#6E6A66', '#3E3B3A']; shape(b, `M${lx - 7} -110L${lx + 7} -110L${lx + 9} -78L${lx - 9} -78Z`, grad(b, lx - 9, 0, lx + 9, 0, ...S)); shape(b, `M${lx - 14} -116L${lx + 14} -116L${lx + 10} -109L${lx - 10} -109Z`, S[0]); b.fillStyle = '#4B4746'; b.fillRect(lx - 11, -138, 22, 22); b.fillStyle = '#FFD084'; b.fillRect(lx - 7, -134, 14, 15); b.fillStyle = '#4B4746'; b.fillRect(lx - .9, -134, 1.800, 15); shape(b, `M${lx - 21} -137Q${lx - 8} -142 ${lx - 4} -154L${lx + 4} -154Q${lx + 8} -142 ${lx + 21} -137Z`, grad(b, 0, -154, 0, -137, '#8A8580', '#4A4644')); blob(b, lx, -157, 4, 4.500, '#7C7772');
        melt(b, st, ['y', -212, -150]);
        /* far water and far stones */
        shape(b, `M${L} ${WY + 6}C${L + 30} -92 ${L + 90} -97 -150 -97C-80 -97-30 -96 24 -92L24 -20L${L + 30} -20Z`, grad(b, 0, -98, 0, -40, '#2B6470', '#2E7480', '#1C4B58')); for (let i = 0; i < 16; i++) { const x = L + 30 + r() * -L, y = -92 + r() * 16; line(b, .8, `rgba(200,236,236,${.1 + r() * .16})`, x, y, x + 9, y - 1, x + 18, y); }
        blob(b, lx + 14, -84, 12, 5, 'rgba(255,196,110,.3)');
        for (const [x, y, a, c] of [[L + 10, -84, 18, 11], [L + 44, -95, 21, 10], [L + 84, -99, 22, 10], [-176, -101, 24, 11], [-130, -100, 22, 9], [-88, -102, 25, 11], [-40, -100, 24, 10], [2, -98, 22, 12]]) stone(b, x, y, a, c, r);
        b.fillStyle = grad(b, 0, -20, 0, 10, '#141312', '#000'); b.fillRect(L + 30, -14, 400, 30);
      },
      where: s => ({ x: s, y: WY + 6, a: 0 }),
      rest() { st.free = null; st.s = CX; st.dir = st.face = -1; O.sleepy = true; O.smile = 0; if (oranges) for (const q of oranges) Object.assign(q, { m: 'float', x: q.home }); st.setPose(POSES.doze); },
      still() { O.sleepy = false; st.goal = POSES.chill; const q = oranges[1]; q.m = 'head'; q.n = 0; },
      tick(e) {
        for (const q of rip) { q.r += e * 26; q.a -= e * .8; } rip = rip.filter(q => q.a > 0);
        for (const s of steam) { s.u += e * .075 * s.k; if (s.u > 1) { s.u = 0; s.x = Math.random(); } }
        for (const q of oranges) {
          if (q.m === 'float') { q.x += (q.home - q.x) * min(1, e * .25); q.rot = sin(st.t * .9 + q.ph) * .16; }
          else if (q.m === 'roll') { q.vy += 420 * e; q.x += q.vx * e; q.y += q.vy * e; q.rot += q.vx * .09 * e; if (q.y > WY + 2) { q.m = 'float'; splash(q.x, 7); } }
          else if (q.m === 'head') { const T = headTop(q.n, st.P); q.x = T[0]; q.y = T[1]; q.rot = st.face * st.P[3] * .8; }
        }
      },
      move(p, br) { p[0] -= br * 1.500; p[2] -= br * 1.200; if (st.w('chew') > .01) { p[6] += (1 + sin(st.t * 13)) * 1.300 * st.w('chew'); } p[5] += O.sleepy ? 0 : sin(st.t * .9) * .05; },
      scene(c) {
        const fl = c => { for (const q of oranges) if (q.m === 'float') { const y = WY + 1 + sin(st.t * 1.200 + q.ph) * 1.200 * (O.sleepy && st.goal === POSES.doze ? 0 : 1); c.save(); c.translate(q.x, y); c.rotate(q.rot); orange(c); c.restore(); } };
        const T = st.live(); st.body(c, g => capy(g, T, O, st.t));
        for (const q of stack()) { const h = headTop(q.n, T); c.save(); c.translate(h[0], h[1]); c.rotate(q.rot); orange(c); c.restore(); }
        fl(c); for (const q of oranges) if (q.m === 'fall' || q.m === 'roll') { c.save(); c.translate(q.x, q.y); c.rotate(q.rot); orange(c); c.restore(); }
        water(c); const x = st.pos().x; line(c, 1.300, 'rgba(210,240,240,.4)', x - 66, WY + 4.500, x, WY + 8, x + 66, WY + 4.500);
        for (const q of rip) { c.strokeStyle = `rgba(214,242,242,${q.a * .5})`; c.lineWidth = 1.200; c.beginPath(); c.ellipse(q.x, q.y, q.r, q.r * .2, 0, 0, TAU); c.stroke(); }
        for (const s of steam) { const a = sin(s.u * PI), z = 1 + s.u * 1.500; c.save(); c.globalAlpha = a; c.translate(lerp(L + 30, -20, s.x) + sin(s.u * 5 + s.x * 9) * 10, WY - 4 - s.u * 120); c.scale(z, z * 1.250); puff(c); c.restore(); }
      },
      *play() {
        O.sleepy = false; yield* st.during(.4, (u, q) => { O.twitch = sin(q * PI * 2); }); O.twitch = 0; yield* st.to('chill', 1.200, 2); O.smile = 1.600;
        if (!stack().length) yield* wear(loose().sort((a, b) => abs(a.x - st.s - st.face * 40) - abs(b.x - st.s - st.face * 40))[0]); yield* chill(3);
        for (;;) {
          const r = Math.random(), n = stack().length;
          if (!n) { yield* wear(pick(loose())); yield* chill(3); } else if (r < .24 && n < 3) yield* drop(); else if (r < .36) yield* yawn(); else if (r < .5) yield* munch(); else if (r < .62 && n < 2) yield* bubbles(); else if (r < .78) yield* drift(); else { yield* st.to('up', 1.300, 2.200); yield* blink(.8); }
          yield* chill(R(2, 5));
        }
      },
      *bed() {
        O.leaf = 0; O.twitch = 0; for (const q of oranges) if (q.m === 'fall' || q.m === 'gone') { q.m = 'float'; q.x = q.home; }
        yield* st.to('yawn', .7, 3); if (stack().length) yield* tumble(); yield* st.to('chill', .8, 2.600); const x0 = st.s; yield* st.during(max(.1, abs(x0 - CX) / 22), (u, q) => { st.s = lerp(x0, CX, ease(min(1, q))); }); st.s = CX;
        if (st.dir > 0) yield* st.turn(-1); O.sleepy = true; O.smile = 0; yield* st.to('doze', 3, 1.800); yield* st.during(2, () => { for (const q of oranges) q.x += (q.home - q.x) * min(1, st.dt * 2); }); st.setPose(POSES.doze); st.t = 0; rip = [];
      }
    };
    function stone(g, x, y, a, b, r) { const p = new Path2D(`M${x - a} ${y + b * .4}C${x - a * 1.050} ${y - b * .5} ${x - a * .5} ${y - b * (1 + r() * .2)} ${x + a * (r() * .3 - .1)} ${y - b}C${x + a * .7} ${y - b} ${x + a * 1.050} ${y - b * .3} ${x + a} ${y + b * .5}C${x + a * .8} ${y + b} ${x - a * .8} ${y + b} ${x - a} ${y + b * .4}Z`); shape(g, p, grad(g, x, y - b, x, y + b, '#7A7672', '#4A4745', '#201E1D')); g.save(); g.clip(p); for (let i = 0; i < 9; i++) { const X = x - a + r() * a * 2, Y = y - b * .6 + r() * b * 1.500; line(g, .8, r() < .5 ? 'rgba(10,10,10,.35)' : 'rgba(210,214,220,.14)', X, Y, X + 6, Y - 1.500 + r() * 3, X + 11, Y); } line(g, 1.600, 'rgba(200,214,232,.35)', x - a * .7, y - b * .62, x - a * .1, y - b * 1.080, x + a * .6, y - b * .78); g.restore(); }
    return d;
  });
})();
