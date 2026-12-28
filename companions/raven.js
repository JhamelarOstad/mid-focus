/* Focus companion: Raven, on a branch under the moon. Needs kit.js. */
(function () {
  'use strict';
  const { TAU, sin, cos, min, max, abs, PI, lerp, clamp, ease, R, pick, seeded, spline, tube, at, hairs, blob, line, shape, grad, glow, eye, melt, birdPose, BI, bird } = Companion.kit;
  const F = ['#0B0E16', '#151A27', '#1F2737', '#2E3A54', '#4A5E86'];
  const POSES = {
    sleep: birdPose({ body: [-3, -26, 25, 18.5, -.5], head: [3, -41, 2.55], tail: -.12, f1: [-1, 0], f2: [5, 0], eye: 0 }),
    perch: birdPose({ body: [-4, -26, 26, 16, -.62], head: [15, -53, .02], tail: -.1, f1: [-2, 0], f2: [4, 0] }),
    alert: birdPose({ body: [-3, -28, 26, 14.500, -.85], head: [13, -62, -.08], tail: -.05, f1: [-2, 0], f2: [4, 0] }),
    low: birdPose({ body: [-3, -23, 26, 16, -.22], head: [24, -37, .15], tail: .1, f1: [-2, 0], f2: [4, 0] }),
    peck: birdPose({ body: [-3, -24, 26, 15.500, .16], head: [26, -17, .75], tail: .2, f1: [-3, 0], f2: [3, 0] }),
    caw: birdPose({ body: [-3, -25, 26, 16.500, -.3], head: [22, -45, -.28], tail: -.2, f1: [-2, 0], f2: [4, 0] }),
    fly: birdPose({ body: [0, -24, 27, 13, -.12], head: [30, -31, .05], tail: 0, wing: 1, f1: [-8, -14], f2: [-4, -14] }),
    brake: birdPose({ body: [-2, -28, 26, 15, -.7], head: [17, -52, .1], tail: .3, wing: .9, f1: [2, 0], f2: [8, 0] }),
    shake: birdPose({ body: [-3, -26, 25, 20, -.5], head: [14, -50, .1], tail: 0, wing: .12, f1: [-2, 0], f2: [4, 0], eye: 0 })
  };
  const LOOT = [
    g => { blob(g, 0, 0, 6, 6, glow(g, -2, -2, 0, 8, '#FFF3B8', '#F0BE4A', '#A8741E')); g.strokeStyle = 'rgba(140,90,20,.7)'; g.lineWidth = .9; g.beginPath(); g.arc(0, 0, 4, 0, TAU); g.stroke(); },
    g => { g.strokeStyle = '#D8DEEA'; g.lineWidth = 2.200; g.beginPath(); g.arc(-6, 0, 3.800, 0, TAU); g.stroke(); line(g, 2.200, '#D8DEEA', -2, 0, 9, 0); line(g, 2, '#B4BCCB', 6, 0, 6, 4); line(g, 2, '#B4BCCB', 9, 0, 9, 3.500); },
    g => { g.strokeStyle = '#F2C75A'; g.lineWidth = 1.900; g.beginPath(); g.arc(0, 1.500, 4.600, 0, TAU); g.stroke(); shape(g, 'M-3.500-5L0-1.500L3.500-5L1.800-7.500L-1.800-7.500Z', '#A9ECF5'); line(g, .7, '#fff', -1.500, -6.500, 0, -3); },
    g => { line(g, 2, '#C9D1DF', -9, 1, 3, 0); blob(g, 6.500, 0, 5, 3.400, glow(g, 5, -1, 0, 6, '#FFFFFF', '#A9B3C6')); },
    g => { shape(g, 'M0-7L1.900-2.200L7-1.900L3 1.400L4.400 6.400L0 3.600L-4.400 6.400L-3 1.400L-7-1.900L-1.900-2.200Z', grad(g, -5, -6, 5, 6, '#FFFFFF', '#93A6CC')); }
  ];
  function head(g, P, o) {
    const e = P[BI.eye]; g.save(); g.translate(P[5], P[6]); g.rotate(P[7] + (o.tilt || 0)); if (o.tuck) g.scale(1, -1);
    const jaw = o.mouth || 0; if (o.loot != null) { g.save(); g.translate(27, 6); LOOT[o.loot](g); g.restore(); }
    g.save(); g.translate(9, 2.500); g.rotate(jaw * .5); shape(g, 'M-2 0L16 1Q10 5-1 4.500Z', '#20242E'); g.restore();
    shape(g, 'M6-5C14-7 24-4 27.500 3.500C24 2.600 16 3.600 7 4Z', grad(g, 0, -6, 0, 5, '#5C6880', '#2B3140')); line(g, .9, 'rgba(190,206,240,.5)', 9, -4.200, 18, -4.200, 25, 1);
    blob(g, 0, 0, 12, 10.800, grad(g, 0, -11, 0, 11, '#3A4866', F[2], F[1])); hairs(g, spline([[-11, 3, 8], [0, 0, 10.500], [9, -1, 5.500]], 12), 0, 100, .12, 1.200, v => v > .5 ? '#5B719E' : v > 0 ? F[3] : F[1], [.9, 1.020], -.1);
    line(g, 1.300, F[4], 6, -5.500, 11, -5, 15, -3); if (e < .13) line(g, 1.300, '#7D8FB5', 1.500, -1.500, 4, .3, 6.500, -1.200); else eye(g, 4, -2.200, 2.500, e, { white: '#0A0B10', iris: ['#6A5238', '#2A1D14'], slit: .55, lid: F[2], lash: F[0] });
    g.restore();
  }
  const LOOK = { f: F, span: 62, fold: 1.720, neck: [11.500, 10], n: 260, fw: 1.700, leg: ['#3C4252', '#272C38', 2.200, 1], thigh: F[1], head, tail: { n: 5, len: 32, w: 9, spread: .1, c: [F[1], F[2]] },
    wing: { big: [F[1], '#1A2030'], small: ['#26304A', '#222B40', '#2E3B5A'], arm: '#232C40', far: '#10141E', rib: 'rgba(120,146,200,.28)' }, tone: v => v < -.66 ? '#53688F' : v < -.3 ? F[3] : v < .3 ? F[2] : F[1], edge: v => v < -.86 ? '#6A80AC' : null };

  Companion('raven', { name: 'Raven', v: 1 }, st => {
    const O = st.O; let tip, by, spots, nest, order = [0, 1, 2, 3, 4], got = []; const HOME = -128, NEST = -44;
    const sparkle = (x, y, n = 3) => { for (let i = 0; i < n; i++) st.crumb('#fff', x + R(-10, 10), y + R(-10, 6), { world: 1, vx: 0, vy: -6, g: 0, fade: 1.500, a: 1 + i * .3, draw: (c, q) => { const s = 5 * sin(clamp(q.a, 0, 1) * PI); shape(c, `M0 ${-s}L${s * .22} ${-s * .22}L${s} 0L${s * .22} ${s * .22}L0 ${s}L${-s * .22} ${s * .22}L${-s} 0L${-s * .22} ${-s * .22}Z`, '#FFF6D6'); } }); };
    function* caw(n = 2) { yield* st.to('caw', .3, 9); for (let i = 0; i < n; i++) { st.sqv += 2; yield* st.during(.34, (u, q) => { O.mouth = sin(min(1, q) * PI); }); O.mouth = 0; yield* st.wait(.16); } yield* st.to('perch', .3, 7); }
    function* tilt(n = 2) { for (let i = 0; i < n; i++) { O.tiltTo = pick([-.5, .5, .35, -.35]); yield* st.wait(R(.4, .9)); } O.tiltTo = 0; yield* st.wait(.2); }
    function* ruffle() { O.fan = .6; yield* st.to('shake', .25, 11); O.shiver = 1; yield* st.wait(.65); O.shiver = 0; O.fan = 0; yield* st.to('perch', .4, 7); if (Math.random() < .6) st.crumb('', 0, -26, { vx: R(-14, 14), vy: -10, g: 14, fade: .3, spin: 1.200, draw: c => { c.rotate(.4); shape(c, 'M-9 0Q0-4 10 0Q0 3-9 0Z', F[3]); line(c, .6, '#7C95C8', -8, 0, 9, 0); } }); }
    const beat = u => u < .5 ? 1 : .8;
    /* off into the dark, back with something that isn't its own */
    function* steal() {
      const n = order.shift(); order.push(n); yield* st.to('alert', .4, 8); yield* tilt(1); yield* st.turn(-1); const a = d.where(st.s), far = { x: -st.CW - 60, y: -st.VH * .72 };
      yield* st.fly(a, far, { via: { x: lerp(a.x, far.x, .45), y: -st.VH * .36 }, sec: 1.500, hz: 3.600, crouch: 'low', pose: 'fly', ease: u => u * u * .4 + u * .6, beat }); yield* st.wait(R(.9, 1.600)); O.loot = n; st.dir = 1; st.face = 1; const h = d.where(HOME);
      yield* st.fly(far, h, { via: { x: lerp(far.x, h.x, .55), y: h.y - 60 }, sec: 1.700, hz: 3.400, pose: 'fly', land: 'brake', ease: u => 1 - (1 - u) ** 1.700, beat: u => u > .45 && u < .75 ? .1 : 1 }); st.free = null; st.s = HOME; yield* st.to('perch', .5, 7); const m = st.place(st.P[5] + 27, st.P[6] + 6); sparkle(...m, 4); st.say('!', 1); yield* st.wait(.6); yield* stash();
    }
    function* stash() { yield* st.hop(-84); yield* st.turn(1); yield* st.to('peck', .4, 8); got = got.filter(q => q !== O.loot); got.push(O.loot); O.loot = null; st.sqv += 1; sparkle(NEST, nest.y - 16, 4); yield* st.wait(.35); yield* st.to('perch', .4, 7); yield* tilt(2); if (Math.random() < .6) { st.say('♥', 1.400); yield* st.wait(.8); } }
    function* admire() { if (!got.length) return; yield* st.hop(-84); yield* st.turn(1); yield* st.to('peck', .4, 8); O.loot = got.pop(); yield* st.to('alert', .5, 7); const m = st.place(st.P[5] + 27, st.P[6] + 6); sparkle(...m, 3); yield* tilt(2); yield* stash(); }
    const d = {
      poses: POSES, eye: BI.eye, fast: [BI.eye], size: 1.02, flies: 1, dim: [.26, .54], box: [-190, -146, 112, 96], fades: ['shiver', 'gone'], above: P => [P[5] + 20, P[6] - 20],
      layout() { tip = -st.VW + 38; by = x => -74 - 13 * sin((x + 20) / (tip + 20) * 2.700) + 4 * sin(x / 31); nest = { x: NEST, y: by(NEST) }; },
      back(b) {
        const r = seeded(5), top = -st.VH + 14, mx = -118, my = -188; blob(b, mx, my, 150, 150, glow(b, mx, my, 40, 150, 'rgba(150,170,215,.34)', 'rgba(120,140,190,.1)', 'rgba(100,120,170,0)'));
        blob(b, mx, my, 62, 62, glow(b, mx - 14, my - 16, 8, 80, '#E9E6D8', '#CFD0CC', '#959DB0')); b.save(); b.beginPath(); b.arc(mx, my, 62, 0, TAU); b.clip(); for (const [x, y, a, c] of [[-22, -18, 15, .22], [16, -28, 9, .18], [24, 8, 19, .2], [-14, 24, 12, .17], [-38, 14, 8, .16], [4, 2, 6, .13], [36, -22, 6, .14]]) blob(b, mx + x, my + y, a, a * .88, `rgba(112,120,142,${c})`); b.restore();
        for (const [x, y, w] of [[-190, -150, 74], [-52, -214, 60], [-20, -140, 66]]) { b.save(); b.globalAlpha = .5; for (let i = 0; i < 5; i++) blob(b, x + (i - 2) * w * .3, y + sin(i * 2) * 3, w * .28, 6 + sin(i * 1.500) * 2, glow(b, x + (i - 2) * w * .3, y, 0, w * .28, 'rgba(70,82,112,.65)', 'rgba(60,72,102,0)')); b.restore(); }
        for (let i = 0; i < 40; i++) { const x = -260 + r() * 280, y = top + r() * 230; if (Math.hypot(x - mx, y - my) > 74) blob(b, x, y, .4 + r() * .8, .4 + r() * .8, `rgba(220,228,255,${.2 + r() * .5})`); }
        /* a dead old branch */
        const limb = (p, c = 60) => { const s = spline(p, c); b.fillStyle = grad(b, 0, -110, 0, -40, '#4B4650', '#2A262E', '#0E0C11'); tube(b, s); b.fill(); b.save(); b.clip(); for (let i = 0; i < c * 1.300; i++) { const u = r(), v = r() * 1.800 - .9, a = at(s, u), q = at(s, u + .04 + r() * .06); line(b, .6 + r(), r() < .55 ? 'rgba(6,5,8,.55)' : 'rgba(170,172,196,.2)', a[0] + a[3] * a[2] * v, a[1] + a[4] * a[2] * v, q[0] + q[3] * q[2] * v, q[1] + q[4] * q[2] * v); } b.restore(); return s; };
        const twig = (x, k, l, n) => { const x1 = x + cos(k) * l, y0 = by(x) + 3, y1 = y0 + sin(k) * l; limb([[x, y0 + 2, 4], [lerp(x, x1, .5) + 4, lerp(y0, y1, .5) + 3, 2.600], [x1, y1, .9]], 14); if (n) for (const q of [-.6, .5]) line(b, 1.300, '#37333C', lerp(x, x1, .62), lerp(y0, y1, .62) + 1, lerp(x, x1, .62) + cos(k + q) * l * .42, lerp(y0, y1, .62) + sin(k + q) * l * .42); };
        twig(lerp(HOME, tip, .56), -2.100, 46, 1); twig(lerp(HOME, tip, .82), -2.500, 34, 1); twig(lerp(HOME, tip, .36), 2.300, 38, 1); twig(-186, 2.100, 30, 0); twig(-22, -1.900, 74, 1);
        const pts = []; for (let i = 0; i <= 11; i++) { const u = i / 11, x = lerp(26, tip, u), w = lerp(15, 1.600, u ** .75) + sin(i * 2.300) * .8; pts.push([x, by(x) + w, w]); } limb(pts); b.beginPath(); for (let x = 20; x > tip; x -= 5) b.lineTo(x, by(x) + .8); b.strokeStyle = 'rgba(196,210,244,.5)'; b.lineWidth = 1.300; b.stroke();
        melt(b, st, ['y', top, top + 100]);
      },
      where: s => ({ x: s, y: by(s) + 1, a: 0 }),
      rest() { st.free = null; st.s = HOME; st.dir = st.face = -1; O.sleepy = true; O.tuck = 1; O.loot = null; O.tilt = O.tiltTo = 0; st.setPose(POSES.sleep); },
      still() { O.sleepy = false; O.tuck = 0; O.loot = 2; st.goal = POSES.perch; },
      tick(e) { O.tilt = lerp(O.tilt || 0, O.tiltTo || 0, 1 - Math.exp(-e * 16)); },
      move(p, br) { const t = st.t; if (O.sleepy) { p[3] += br * 1.200; p[1] -= br * .7; p[6] -= br * .9; p[8] += (O.twitch || 0) * .12; return; } p[3] += br * .4; p[6] -= br * .8; p[8] += sin(t * 2.100) * .02 + clamp(st.drag[1] * .015, -.3, .3); const s = st.w('shiver'); if (s > .01) { p[4] += sin(t * 46) * .06 * s; p[7] += sin(t * 46 + 1) * .22 * s; p[3] += sin(t * 60) * .6 * s; } if (p[9] > .3) { p[1] += sin((O.flap || 0) + 2) * 4; p[6] += sin((O.flap || 0) + 1.700) * 3; } },
      scene(c) {
        /* the hoard: a scruffy nest full of other people's things */
        const x = nest.x, y = nest.y; got.forEach((q, i) => { c.save(); c.translate(x - 15 + i * 7.500, y - 13 - (i % 2) * 5); c.rotate(-.5 + i * .4); LOOT[q](c); c.restore(); });
        if (!O.away) st.body(c, g => bird(g, st.live(), O, LOOK)); const r = seeded(14); for (let i = 0; i < 46; i++) { const u = r() * 2 - 1, v = r(), X = x + u * 27, Y = y + 1 - v * 11 * (1 - u * u * .1); line(c, 1.300, ['#4A3F38', '#6B5A4C', '#332B28', '#84715E'][r() * 4 | 0], X - 8 - r() * 5, Y + (r() - .5) * 5, X, Y + 3, X + 8 + r() * 5, Y + (r() - .5) * 5); }
      },
      *play() {
        if (O.sleepy) { yield* st.during(.4, (u, q) => { O.twitch = sin(q * PI); }); O.twitch = 0; yield* st.wait(.3); O.sleepy = false; const p = POSES.perch.slice(); p[14] = 0; p[7] = 2.550; st.goal = p; st.k = 5; yield* st.wait(.35); O.tuck = 0; st.P[7] = -2.550 + 1.700; p[7] = 0; yield* st.wait(.5); p[14] = 1; yield* st.wait(.4); yield* ruffle(); yield* caw(2); }
        yield* steal();
        for (;;) { const r = Math.random(); if (r < .3) yield* steal(); else if (r < .5) yield* admire(); else if (r < .62) yield* caw(1 + (Math.random() * 3 | 0)); else if (r < .74) yield* ruffle(); else if (r < .92) { yield* st.hop(clamp(st.s + R(-70, 70), tip + 60, -84)); yield* tilt(2); } else { yield* st.to('alert', .4, 7); yield* tilt(3); yield* st.to('perch', .4, 6); } }
      },
      *bed() {
        O.mouth = 0; O.fan = 0; O.tiltTo = 0; if (st.free) { const h = d.where(HOME); st.dir = h.x > st.free.x ? 1 : -1; yield* st.fly(st.free, h, { via: { x: lerp(st.free.x, h.x, .5), y: h.y - 70 }, sec: 1.500, hz: 3.400, pose: 'fly', land: 'brake', ease: u => 1 - (1 - u) ** 1.600 }); st.free = null; st.s = HOME; yield* st.to('perch', .4, 7); }
        if (O.loot != null) yield* stash(); yield* st.hop(HOME); yield* st.turn(-1); if (!O.sleepy) { yield* ruffle(); const p = POSES.perch.slice(); p[14] = 0; p[7] = -.85; p[6] += 6; p[5] -= 6; yield* st.to(p, .55, 6); O.tuck = 1; st.P[7] = 1.500; } O.sleepy = true; yield* st.to('sleep', 2.500, 3); st.setPose(POSES.sleep); st.t = 0;
      }
    };
    return d;
  });
})();
