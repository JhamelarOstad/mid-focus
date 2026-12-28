/* Focus companion: Budgie, on a play stand with a mirror. Comes in five colours. Needs kit.js. */
(function () {
  'use strict';
  const { TAU, sin, cos, min, max, abs, PI, lerp, clamp, ease, R, pick, seeded, spline, tube, at, hairs, blob, line, shape, grad, glow, fuzz, eye, melt, plank, birdPose, BI, bird, feather } = Companion.kit;
  /* body dark to light, face, bars, cheek, tail */
  const COLORS = {
    green: { name: 'Green', dot: '#74BE3E', f: ['#3E7A22', '#58A030', '#74BE3E', '#94D65C', '#BDEB8A'], face: '#F8E45A', faceLo: '#E3C02E', bar: '#2C2E26', wing: '#F0DE72', cheek: '#5A62D0', tail: ['#1F4E7A', '#2C6C96'] },
    blue: { name: 'Blue', dot: '#4FA9E6', f: ['#1F5C92', '#3486C2', '#4FA9E6', '#7CC5F2', '#B4E0FA'], face: '#FBFBF8', faceLo: '#D6DCE4', bar: '#2A2E3A', wing: '#EEF1F4', cheek: '#6A5AC8', tail: ['#1C3C74', '#2B5A9C'] },
    yellow: { name: 'Yellow', dot: '#F9DC3C', f: ['#C08E12', '#E2B722', '#F9DC3C', '#FDEA72', '#FFF6B4'], face: '#FFEF80', faceLo: '#F0CE3A', bar: '#C9A438', wing: '#FFF3A0', cheek: '#F2F0E4', tail: ['#E0C24A', '#F2DA74'] },
    white: { name: 'White', dot: '#F4F6FA', f: ['#A8B2C2', '#CBD3DE', '#E9EDF3', '#F8FAFC', '#FFFFFF'], face: '#FFFFFF', faceLo: '#DDE3EC', bar: '#B6BFCD', wing: '#FFFFFF', cheek: '#C5D4F0', tail: ['#C9D2E0', '#E4E9F0'] },
    violet: { name: 'Violet', dot: '#8E6CDA', f: ['#46308C', '#6A4BB8', '#8E6CDA', '#AE92EC', '#D3C2F8'], face: '#FBFAFD', faceLo: '#DAD3E8', bar: '#2E2A3E', wing: '#F0ECF8', cheek: '#4454C4', tail: ['#2F2468', '#4A3A92'] }
  };
  const POSES = {
    sleep: birdPose({ body: [-1, -23, 20.500, 17.500, -1.050], head: [6, -41, .22], tail: .02, f1: [-1, 0], f2: [4, 0], eye: 0 }),
    perch: birdPose({ body: [-2, -24, 21, 12.500, -1.050], head: [9, -48, 0], tail: 0, f1: [-1, 0], f2: [4, 0] }),
    tall: birdPose({ body: [-1, -26, 22, 11, -1.220], head: [8, -54, -.08], tail: 0, f1: [-1, 0], f2: [4, 0] }),
    down: birdPose({ body: [0, -21, 21, 12.500, -.62], head: [18, -36, .3], tail: .1, f1: [-1, 0], f2: [4, 0] }),
    lean: birdPose({ body: [2, -23, 21, 12, -.78], head: [17, -43, .05], tail: .05, f1: [-1, 0], f2: [4, 0] }),
    preen: birdPose({ body: [-1, -23, 21, 14, -1], head: [2, -44, 1.900], tail: 0, f1: [-1, 0], f2: [4, 0], eye: .3 }),
    fluff: birdPose({ body: [-1, -24, 21, 17, -1.050], head: [8, -46, .05], tail: 0, wing: .1, f1: [-1, 0], f2: [4, 0], eye: 0 }),
    fly: birdPose({ body: [0, -20, 21, 11, -.4], head: [19, -33, 0], tail: 0, wing: 1, f1: [-4, -8], f2: [0, -8] })
  };
  function look(c) {
    const bars = (g, s, n0, n1) => { g.lineCap = 'butt'; for (let i = 0; i < 9; i++) { const u = lerp(n0, n1, i / 8), q = at(s, u); line(g, 1.500, c.bar, q[0] + q[3] * q[2] * 1.020, q[1] + q[4] * q[2] * 1.020, q[0] + q[3] * q[2] * .5 + 1, q[1] + q[4] * q[2] * .5 + 1.500, q[0] + q[3] * q[2] * .12, q[1] + q[4] * q[2] * .12); } g.lineCap = 'round'; };
    return { f: c.f, span: 37, fold: 1.500, neck: [10.500, 10.500], n: 170, fw: 1.300, leg: ['#C99AA0', '#A87880', 1.800, .62], thigh: c.f[2], tail: { n: 3, len: 34, w: 6, spread: .06, c: c.tail },
      wing: { big: [c.tail[0], c.tail[1]], small: [c.bar, c.bar], arm: c.wing, far: c.f[1], rib: 'rgba(255,255,255,.22)', over(g, L, ry) { for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { const x = L * (.02 + i * .13), y = ry * (-.4 + j * .26) * (1 - i * .09); g.strokeStyle = c.bar; g.lineWidth = 1.500; g.beginPath(); g.arc(x, y, ry * .16, -1.200, 1.200); g.stroke(); } } },
      tone: v => v < -.4 ? c.f[3] : v < .3 ? c.f[2] : c.f[1], edge: v => v < -.85 ? c.f[4] : null,
      under(g, B) { g.fillStyle = c.face; tube(g, B.slice(15), 1.100); g.fill(); bars(g, B, .62, .95); },
      head(g, P, o) {
        const e = P[BI.eye]; g.save(); g.translate(P[5], P[6]); g.rotate(P[7] + (o.tilt || 0)); const h = new Path2D('M-11.500 2C-11.500-7-6-12 1-12C8-12 12-7 12-1C12 5 9 10 3 11.500C-4 13-11 10-11.500 2Z'); shape(g, h, grad(g, 0, -12, 0, 12, c.face, c.face, c.faceLo)); g.save(); g.clip(h); for (let i = 0; i < 6; i++) line(g, 1.300, c.bar, -12.500, -7 + i * 3.200, -9, -8 + i * 3.200, -4.500 + (i > 2 ? -1 : 1), -8.500 + i * 3.200); fuzz(g, 3, 0, 9, 10, 34, 'rgba(255,255,255,.55)', c.faceLo, 2.500, 40); g.restore();
        blob(g, 3.500, 7, 3.600, 2.500, c.cheek, .3); for (const [x, y] of [[-1.500, 9.500], [2.500, 11], [6.500, 10]]) blob(g, x, y, 1.250, 1.350, c.bar);
        const j = o.mouth || 0; if (j > .1) blob(g, 11.500, 5 + j * .5, 1.700, 1 + j, '#6E3A30'); shape(g, 'M9.500-3C14-3.500 16.500 .5 14.300 6.500C13 4.500 11 4.500 9.500 4Z', grad(g, 10, -3, 15, 6, '#F0CE8A', '#C8954A')); blob(g, 11, -3, 2.600, 1.800, c.f === COLORS.yellow.f || c.f === COLORS.white.f ? '#D9A4B4' : '#5C86D6'); blob(g, 11.300, -3, .6, .5, 'rgba(30,20,40,.6)');
        eye(g, 4.500, -3.200, 2.700, e, { white: '#120F14', lid: c.face, lash: '#3A3230', lw: 1.300 }); if (e >= .13) { g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = .7; g.beginPath(); g.arc(4.500, -3.200, 3.200, 0, TAU); g.stroke(); } g.restore();
      } };
  }
  const LOOKS = {}; for (const k in COLORS) LOOKS[k] = look(COLORS[k]);

  const Y = -112, MX = -50, MY = -152, MR = 27, HOME = -128;
  Companion('budgie', { name: 'Budgie', v: 1, colors: Object.entries(COLORS).map(([id, c]) => ({ id, name: c.name, dot: c.dot })) }, st => {
    const O = st.O; let left, bell = { a: 0, v: 0 }, mir = { a: 0, v: 0 }; const L = () => LOOKS[st.color] || LOOKS.green, AT = MX - MR - 22;
    const chirp = (n = 1) => { st.say(pick(['♪', '♫']), 1.300, R(-6, 8)); };
    function* bob(sec) { O.bob = 1; let w = 0; yield* st.during(sec, () => { if ((w -= st.dt) < 0) { w = R(.5, .9); if (Math.random() < .7) chirp(); } O.mouth = max(0, sin(st.t * 19)) * 2 * (sin(st.t * 3.100) > -.3 ? 1 : 0); }); O.bob = 0; O.mouth = 0; yield* st.wait(.2); }
    /* flirting with that very handsome bird in the mirror */
    function* mirror() { yield* side(AT); yield* st.turn(1); yield* st.to('tall', .4, 8); O.tiltTo = .45; yield* st.wait(.5); O.tiltTo = -.4; yield* st.wait(.45); O.tiltTo = 0; yield* st.to('perch', .2, 8); yield* bob(R(2, 3.500)); yield* st.to('lean', .35, 9); for (let i = 0; i < 2; i++) { const p = POSES.lean.slice(); p[5] += 7; yield* st.to(p, .13, 20); mir.v += .8; yield* st.to('lean', .22, 14); } if (Math.random() < .7) { st.say('♥', 1.500); yield* st.wait(.9); } yield* st.to('perch', .3, 7); }
    /* sideways shuffle along the perch */
    function* side(x) { x = clamp(x, left + 24, AT); if (abs(x - st.s) < 2) return; if (abs(x - st.s) > 150) { yield* flutter(x); return; } const n = x > st.s ? 1 : -1; yield* st.turn(n); st.goal = POSES.perch; O.step = 1; while (n * (x - st.s) > .5) { st.s += n * min(abs(x - st.s), 40 * st.dt * (1 + sin(st.t * 18))); yield; } st.s = x; O.step = 0; yield* st.wait(.12); }
    function* flutter(x) { x = clamp(x, left + 24, AT); yield* st.turn(x > st.s ? 1 : -1); const a = d.where(st.s), b = d.where(x); yield* st.fly(a, b, { via: { x: (a.x + b.x) / 2, y: Y - 120 }, sec: max(.8, abs(b.x - a.x) / 170), hz: 9, crouch: 'down', pose: 'fly', land: 'perch' }); st.free = null; st.s = x; yield* st.wait(.2); }
    /* a lap out of sight and back */
    function* lap() { const a = d.where(st.s), out = { x: -st.CW - 40, y: -st.VH * .7 }; yield* st.turn(-1); yield* st.fly(a, out, { via: { x: lerp(a.x, out.x, .4), y: -st.VH * .95 }, sec: 1.300, hz: 9, crouch: 'down', pose: 'fly' }); yield* st.wait(.6); st.dir = st.face = 1; const b = d.where(HOME); yield* st.fly({ ...out, y: -150 }, b, { via: { x: lerp(out.x, b.x, .6), y: Y - 80 }, sec: 1.500, hz: 9, pose: 'fly', land: 'perch', ease: u => 1 - (1 - u) ** 1.500 }); st.free = null; st.s = HOME; yield* fluff(); }
    function* fluff() { yield* st.to('fluff', .3, 10); O.shiver = 1; yield* st.wait(.5); O.shiver = 0; yield* st.to('perch', .4, 8); if (Math.random() < .5) { const c = L().f[3]; st.crumb('', 0, -24, { vx: R(-14, 14), vy: -8, g: 10, fade: .35, spin: 1.500, draw: g => shape(g, 'M-6 0Q0-3.500 6 0Q0 2.500-6 0Z', c) }); } }
    function* ring() { yield* side(left + 42); yield* st.turn(-1); yield* st.to('lean', .35, 9); for (let i = 0; i < 3; i++) { const p = POSES.lean.slice(); p[5] += 8; p[6] -= 3; yield* st.to(p, .12, 20); bell.v -= 5; st.say('♪', 1, R(-20, -4)); yield* st.to('lean', R(.25, .45), 13); } yield* bob(1.500); yield* st.to('perch', .3, 7); }
    function* preen() { yield* st.to('preen', .5, 7); O.nib = 1; yield* st.wait(R(1.200, 2)); O.nib = 0; yield* fluff(); }
    const d = {
      poses: POSES, eye: BI.eye, fast: [BI.eye], size: 1.080, flies: 1, box: [-168, -182, 78, 106], dim: [.36, .5], wide: 420, fades: ['bob', 'step', 'shiver', 'nib'], above: P => [P[5] + 15, P[6] - 16],
      layout() { left = max(-st.VW + 40, -330); },
      back(b) {
        const r = seeded(12), top = -st.VH + 14;
        /* lamplight, and a trailing plant from above */
        blob(b, -110, -190, 170, 170, glow(b, -110, -190, 10, 170, 'rgba(255,206,140,.17)', 'rgba(230,170,110,.07)', 'rgba(200,140,90,0)'));
        for (let k = 0; k < 6; k++) { const x = -34 + k * 10, l = 60 + r() * 95; let px = x, py = top; for (let i = 1; i <= 9; i++) { const y = top + l * i / 9, X = x + sin(i * .8 + k) * 6; line(b, 1.300, '#3F5A2E', px, py, X, y); px = X; py = y; for (const s of [-1, 1]) { b.save(); b.translate(X, y); b.rotate(s * .9 + .4 + (r() - .5) * .6); b.scale(s, 1); shape(b, 'M0 0C3-5 10-5 12 1C8 5 3 4 0 0Z', ['#5B8042', '#74994F', '#44632F'][r() * 3 | 0]); b.restore(); } } } melt(b, st, ['y', top - 10, top + 70]);
        /* the stand */
        const post = x => { b.fillStyle = grad(b, x - 4.500, 0, x + 4.500, 0, '#A97C52', '#C99B6C', '#6E4C30'); b.fillRect(x - 4.500, Y - 78, 9, 78 - Y - 26); blob(b, x, Y - 80, 6.500, 6.500, glow(b, x - 2, Y - 82, 0, 7, '#E0B687', '#8A6240')); };
        post(left); post(-12); b.fillStyle = grad(b, 0, Y - 72, 0, Y - 65, '#C4966A', '#7A5636'); b.fillRect(left, Y - 72, -left - 12, 7);
        const s = spline([[left - 14, Y + 6, 5], [lerp(left, 0, .3), Y + 6.500, 5.800], [lerp(left, 0, .6), Y + 5.500, 5.500], [2, Y + 6, 5]], 40); b.fillStyle = grad(b, 0, Y, 0, Y + 12, '#C09468', '#8A6240', '#513722'); tube(b, s); b.fill(); for (let i = 0; i < 46; i++) { const u = r(), v = r() * 1.600 - .8, q = at(s, u), w = at(s, u + .04); line(b, .8, r() < .6 ? 'rgba(50,28,14,.45)' : 'rgba(255,226,186,.25)', q[0] + q[3] * q[2] * v, q[1] + q[4] * q[2] * v, w[0] + w[3] * w[2] * v, w[1] + w[4] * w[2] * v); }
        /* little ladder and tray */
        const lx = lerp(left, 0, .28); for (const x of [0, 18]) line(b, 3, '#9A6F48', lx + x, Y + 10, lx + x - 26, -30); for (let i = 1; i < 6; i++) { const u = i / 6; line(b, 2.600, '#C49A70', lx - 26 * u, lerp(Y + 10, -30, u), lx - 26 * u + 18, lerp(Y + 10, -30, u)); }
        plank(b, left - 22, -34, -left + 50, 9, ['#B58A60', '#7E5A3A'], 6, 30); plank(b, left - 22, -25, -left + 50, 12, ['#6A4A30', '#2E1F14'], 8, 20); for (let i = 0; i < 60; i++) blob(b, left + r() * -left, -35 - r() * 2, 1.300, .9, ['#E2C48C', '#C9A05E', '#A5B36A'][r() * 3 | 0]);
        shape(b, 'M-60-58L-26-58L-30-36Q-43-32-56-36Z', grad(b, -60, 0, -26, 0, '#6FA7B8', '#3C6877')); blob(b, -43, -58, 17, 3.500, '#2C4C58'); for (let i = 0; i < 26; i++) blob(b, -57 + r() * 28, -59.500 + r() * 2.500, 1.600, 1.100, ['#E8CD94', '#D0A661', '#B7C47C'][r() * 3 | 0]);
        melt(b, st, ['x', left - 24, left + 2], ['y', 0, -26]);
      },
      where: s => ({ x: s, y: Y + 1, a: 0 }),
      rest() { st.free = null; st.s = HOME; st.dir = st.face = 1; O.sleepy = true; O.tilt = O.tiltTo = 0; st.setPose(POSES.sleep); },
      still() { O.sleepy = false; st.goal = POSES.perch; },
      tick(e) { O.tilt = lerp(O.tilt || 0, O.tiltTo || 0, 1 - Math.exp(-e * 16)); for (const q of [bell, mir]) { q.v += (-q.a * 60 - q.v * 1.900) * e; q.a += q.v * e; } },
      move(p, br) {
        const t = st.t; if (O.sleepy) { p[3] += br * 1.300; p[1] -= br * .6; p[6] -= br * 1.100; p[8] += (O.twitch || 0) * .1; return; } p[3] += br * .4; p[6] -= br * .6;
        const b = st.w('bob'), s = st.w('step'), z = st.w('shiver'), n = st.w('nib'); if (b > .01) { const q = max(0, sin(t * 9.500)); p[6] += q * 8 * b; p[5] += q * 5 * b; p[7] += q * .3 * b; p[1] += q * 2 * b; } if (s > .01) { p[10] += max(0, sin(t * 18)) * 3 * s; p[12] -= max(0, -sin(t * 18)) * 3 * s; p[0] += sin(t * 18) * 1.300 * s; p[4] += sin(t * 18) * .07 * s; }
        if (z > .01) { p[4] += sin(t * 50) * .06 * z; p[7] += sin(t * 50) * .2 * z; } if (n > .01) { p[7] += sin(t * 22) * .16 * n; p[6] += sin(t * 22) * 1.200 * n; } if (p[9] > .3) p[1] += sin((O.flap || 0) + 2) * 2.500; p[8] += clamp(st.drag[1] * .02, -.4, .4);
      },
      scene(c) {
        /* the bell */
        c.save(); c.translate(left + 14, Y - 66); c.rotate(bell.a); line(c, 1.300, '#B9A070', 0, 0, 0, 18); shape(c, 'M-7 30C-7 22-5 17 0 17C5 17 7 22 7 30Q0 33-7 30Z', grad(c, -7, 0, 7, 0, '#F2D37C', '#D9A63C', '#9A6E1E')); blob(c, 0, 32, 2.300, 2.300, '#7A5516'); c.restore();
        const T = st.live(), w = st.pos(), draw = g => bird(g, T, O, L());
        /* the mirror, with the other budgie in it */
        c.save(); c.translate(MX, Y - 66); c.rotate(mir.a * .4); c.translate(-MX, 66 - Y); line(c, 1.300, '#B9A070', MX - 8, Y - 66, MX, MY - MR - 3); line(c, 1.300, '#B9A070', MX + 8, Y - 66, MX, MY - MR - 3); blob(c, MX, MY, MR + 4, MR + 4, grad(c, MX - 28, 0, MX + 28, 0, '#F0A0B4', '#C05E7C')); blob(c, MX, MY, MR, MR, grad(c, MX - 20, MY - 24, MX + 18, MY + 24, '#A9C4D6', '#5E7C92', '#3A5268'));
        c.save(); c.beginPath(); c.arc(MX, MY, MR, 0, TAU); c.clip(); const far = MX + MR - 6 + (MX - MR - w.x) * .55; if (far < MX + MR + 60) { c.globalAlpha = .85; c.translate(far, w.y + 9); c.scale(-1.080 * (st.face < 0 ? -1 : 1), 1.080); draw(c); } c.restore(); c.globalAlpha = 1; c.save(); c.beginPath(); c.arc(MX, MY, MR, 0, TAU); c.clip(); shape(c, `M${MX - 24} ${MY + 6}L${MX + 4} ${MY - 28}L${MX + 13} ${MY - 28}L${MX - 24} ${MY + 18}Z`, 'rgba(255,255,255,.2)'); c.restore(); c.restore();
        st.body(c, draw);
      },
      *play() {
        if (O.sleepy) { yield* st.during(.4, (u, q) => { O.twitch = sin(q * PI); }); O.twitch = 0; const p = POSES.sleep.slice(); p[14] = .6; yield* st.to(p, .6, 5); p[14] = 0; yield* st.to(p.slice(), .25, 8); O.sleepy = false; yield* st.to('tall', .5, 8); yield* fluff(); yield* bob(1); }
        yield* mirror();
        for (;;) { const r = Math.random(); if (r < .36) yield* mirror(); else if (r < .54) yield* ring(); else if (r < .66) yield* preen(); else if (r < .8) yield* lap(); else if (r < .9) yield* flutter(R(left + 30, AT)); else { yield* side(R(left + 30, AT)); yield* bob(1.500); } yield* st.wait(R(.2, .8)); }
      },
      *bed() {
        O.mouth = 0; O.tiltTo = 0; if (st.free) { const b = d.where(HOME); st.dir = b.x > st.free.x ? 1 : -1; yield* st.fly(st.free, b, { via: { x: lerp(st.free.x, b.x, .5), y: Y - 90 }, sec: 1.300, hz: 9, pose: 'fly', land: 'perch', ease: u => 1 - (1 - u) ** 1.500 }); st.free = null; st.s = HOME; }
        yield* side(HOME); yield* st.turn(1); if (!O.sleepy) { yield* st.to('perch', .4, 6); yield* fluff(); } const p = POSES.sleep.slice(); p[14] = .45; yield* st.to(p, 1, 3); O.sleepy = true; yield* st.to('sleep', 2.300, 3); st.setPose(POSES.sleep); bell = { a: 0, v: 0 }; mir = { a: 0, v: 0 }; st.t = 0;
      }
    };
    return d;
  });
})();
