/* Focus companion: Dog, on the rug by the door. Needs kit.js. */
(function () {
  'use strict';
  const { TAU, sin, cos, min, max, abs, PI, lerp, clamp, ease, R, pick, seeded, tube, at, hairs, blob, line, shape, grad, glow, fuzz, pose, I, quad, tailLine, gait, eye, melt, plank } = Companion.kit;
  const FUR = ['#8F5E30', '#BC8449', '#DCA964', '#EFC88C', '#FBE5BE'], CREAM = '#FFF3DD', EAR = ['#C48A4C', '#8E5A2B'];
  const POSES = {
    sleep: pose({ hip: [-22, -14.5, 15], mid: [0, -16, 15], chest: [20, -13.5, 13.5], head: [38, -15, .05], f1: [44, -1], f2: [50, -1], b1: [-9, 0], b2: [-3, 0], tail: [[-35, -9], [-46, -5], [-56, -3.5], [-65, -4], [-73, -5], [-80, -7]], eye: 0 }),
    lie: pose({ hip: [-22, -14.5, 15], mid: [0, -17, 14.5], chest: [19, -18, 13.5], head: [34, -34, 0], f1: [42, -1], f2: [48, -1], b1: [-9, 0], b2: [-3, 0], tail: [[-35, -9], [-46, -6], [-56, -7], [-65, -11], [-72, -17], [-77, -24]] }),
    crouch: pose({ hip: [-21, -23, 13.5], mid: [0, -23, 13], chest: [20, -20, 13], head: [36, -34, .04], f1: [21, 0], f2: [26, 0], b1: [-19, 0], b2: [-13, 0], tail: [[-33, -28], [-43, -34], [-51, -43], [-54, -54], [-51, -64], [-46, -70]] }),
    stand: pose({ hip: [-22, -32, 13], mid: [0, -32.5, 12.800], chest: [20, -32, 13], head: [36, -51, 0], f1: [20, 0], f2: [25, 0], b1: [-23, 0], b2: [-17, 0], tail: [[-33, -39], [-42, -47], [-48, -58], [-47, -69], [-41, -78], [-34, -82]] }),
    run: pose({ hip: [-21, -29, 13], mid: [1, -31, 12.500], chest: [21, -29, 12.500], head: [40, -42, .02], f1: [20, 0], f2: [25, 0], b1: [-23, 0], b2: [-17, 0], tail: [[-34, -33], [-46, -38], [-58, -43], [-69, -44], [-79, -41], [-87, -36]], ear: .5 }),
    sit: pose({ hip: [-10, -16, 16.500], mid: [-5, -29, 15], chest: [5, -42, 13], head: [12, -64, 0], f1: [14, 0], f2: [19, 0], b1: [4, 0], b2: [10, 0], tail: [[-24, -7], [-35, -5], [-45, -7], [-54, -12], [-60, -20], [-63, -28]] }),
    bow: pose({ hip: [-20, -38, 13], mid: [2, -27, 12.800], chest: [21, -17, 12.500], head: [37, -31, -.05], f1: [40, 0], f2: [46, 0], b1: [-21, 0], b2: [-15, 0], tail: [[-30, -46], [-38, -55], [-42, -67], [-39, -78], [-32, -86], [-24, -89]] }),
    chase: pose({ hip: [-15, -28, 14], mid: [2, -31, 14], chest: [14, -29, 13], head: [16, -44, .25], f1: [16, 0], f2: [22, 0], b1: [-17, 0], b2: [-10, 0], tail: [[-27, -34], [-37, -44], [-37, -58], [-26, -68], [-11, -71], [3, -68]], ear: .5 }),
    sniff: pose({ hip: [-21, -30, 13], mid: [1, -28, 12.800], chest: [20, -24, 13], head: [38, -19, .3], f1: [22, 0], f2: [27, 0], b1: [-22, 0], b2: [-16, 0], tail: [[-32, -37], [-41, -46], [-47, -57], [-46, -68], [-40, -77], [-33, -81]] })
  };
  function ball(g, z = 1) { g.save(); g.scale(z, z); blob(g, 0, 0, 7.500, 7.500, glow(g, -2.500, -3, .5, 10, '#F58B78', '#DB4F42', '#9E2E2A')); g.beginPath(); g.arc(0, 0, 7.500, 0, TAU); g.clip(); line(g, 1.400, 'rgba(255,240,225,.8)', -8, -3, 0, 2, 8, -3); line(g, 1.400, 'rgba(255,240,225,.8)', -8, 5, 0, 10, 8, 5); g.restore(); }
  function head(g, P, o) {
    const e = P[I.eye], L = 4 + (o.look || 0), sw = P[I.ear]; g.save(); g.translate(P[9], P[10]); g.rotate(P[11] + (o.tilt || 0));
    const ear = (x, s) => { g.save(); g.translate(x, -8.500); g.rotate(s * .12 + sw * .9 * (s < 0 ? 1 : .8) + (s < 0 ? (o.twitch || 0) * .2 : 0)); g.scale(s, 1); shape(g, 'M-3-3.500C3-7 9-4 11 3C13 10 12 17 7.500 19C3 20 0 14-1.500 8Z', grad(g, 0, -5, 4, 20, ...EAR)); line(g, 1, 'rgba(255,225,180,.3)', 3, -2, 8, 4, 8, 13); line(g, 1, 'rgba(70,38,14,.3)', 1, 1, 4, 8, 5, 15); g.restore(); };
    ear(10 + L * .3, 1);
    const f = new Path2D('M-14.500 0C-15-9-8-14.500 1-14.500C10-14.500 16-9 15.500 0C15.200 7 12 12.500 1 13.500C-9 13-14 7-14.500 0Z'); shape(g, f, grad(g, 0, -14, 0, 13, FUR[3], FUR[2], '#D09A55'));
    g.save(); g.clip(f); shape(g, `M${L * .8 - 2} -15L${L * .8 + 3} -15L${L + 5} 4L${L - 3} 4Z`, 'rgba(255,243,221,.65)'); fuzz(g, -4, -3, 12, 11, 60, 'rgba(255,236,200,.5)', 'rgba(150,96,44,.3)', 4, 30); g.restore();
    /* mouth: a lower jaw that swings down, then the tongue or the ball, then the upper lips on top */
    g.save(); g.translate(0, 1.200); const m = L * 1.350, open = o.ball ? 5.200 : o.pant ? 3.800 + sin((o.time || 0) * 15) * .8 : (o.mouth || 0) * 1.700, y0 = 7.500;
    if (open > .3) {
      const j = min(open, 7.500), w = 6.600 - j * .12;
      shape(g, `M${m - w - 1} ${y0 - 1}C${m - w - .6} ${y0 + j * .9 + 2} ${m - 3.500} ${y0 + j + 3.800} ${m} ${y0 + j + 3.800}C${m + 3.500} ${y0 + j + 3.800} ${m + w + .6} ${y0 + j * .9 + 2} ${m + w + 1} ${y0 - 1}Z`, '#EBD3AC');
      shape(g, `M${m - w + .4} ${y0 - 1}C${m - w + 1} ${y0 + j * .8 + .6} ${m - 2.800} ${y0 + j + 1.700} ${m} ${y0 + j + 1.700}C${m + 2.800} ${y0 + j + 1.700} ${m + w - 1} ${y0 + j * .8 + .6} ${m + w - .4} ${y0 - 1}Z`, '#6A2430');
      if (!o.ball) { const out = o.pant ? 5.500 + sin((o.time || 0) * 15) * 1 : 0, ty = y0 + j + .8 + out; shape(g, `M${m - 3.300} ${y0 + 1}C${m - 3.900} ${ty - 2} ${m - 3.200} ${ty} ${m} ${ty}C${m + 3.200} ${ty} ${m + 3.900} ${ty - 2} ${m + 3.300} ${y0 + 1}Z`, '#F08A94'); line(g, .8, 'rgba(180,70,90,.6)', m, y0 + 2.500, m, ty - 2.200); }
    }
    blob(g, m, 3, 6.800, 5.200, CREAM); for (const s of [1, -1]) blob(g, m + s * 3.500, 6, 4.900, 4.100, CREAM, s * .18); for (const s of [-1, 1]) for (const k of [0, 1]) blob(g, m + s * (4 + k * 1.700), 6.300 - k, .45, .45, '#B08A62');
    line(g, 1.100, '#6B4630', m, 3, m, 6.600); line(g, 1.200, '#6B4630', m, 6.600, m - 1.800, 10.200, m - 6, 8.700); line(g, 1.200, '#6B4630', m, 6.600, m + 1.800, 10.200, m + 6, 8.700);
    shape(g, `M${m - 3.500} .2C${m - 3} -2.200 ${m + 3} -2.200 ${m + 3.500} .2C${m + 3} 2.600 ${m + 1} 3.600 ${m} 3.600C${m - 1} 3.600 ${m - 3} 2.600 ${m - 3.500} .2Z`, '#2B1A14'); blob(g, m + .8, -.5, 1.200, .6, 'rgba(255,255,255,.5)');
    /* the ball is held in front: whole, over the lips, just under the nose */
    if (o.ball) { blob(g, m, 10.300, 6.700, 6.300, 'rgba(70,30,20,.35)'); g.save(); g.translate(m, 9.700); ball(g, .82); g.restore(); }
    g.restore();
    const E = { lid: FUR[2], lash: '#3A2112', lw: 1.600 }; eye(g, L - 6.500, -2.800, 3, e, E); eye(g, L + 6.800, -2.800, 2.900, e, E);
    if (e > .13) for (const s of [-1, 1]) line(g, 1.700, 'rgba(255,243,221,.8)', L + s * 6.600 - 1.800, -8.200 - (s > 0 ? .3 : 0), L + s * 6.600 + 1.800, -8.600);
    ear(-10 + L * .2, -1); g.restore();
  }
  function tail(g, P) {
    const s = tailLine(P, [5, 6, 7.300, 7.600, 6.200, 2.800]); g.fillStyle = FUR[1]; tube(g, s, .85); g.fill();
    hairs(g, s, 0, 230, .14, 1.500, v => v > .55 ? FUR[2] : v > 0 ? FUR[3] : v > -.5 ? FUR[3] : FUR[4], [.55, 1.150]);
  }
  const LOOK = { fur: FUR, belly: CREAM, head, tail, paw: CREAM, farPaw: '#D9BE93', far: '#B07A40', farArm: '#B8824A', arm: FUR[2], neck: [11, 11], front: [6, 3.700, 7, 2.900], back: [7.500, 3.600, 9.500, 2.900], shoulder: [2, 4], haunch: 15.500, thigh: [FUR[3], FUR[2], '#D29C57'], hairs: 330, furLen: .095, furW: 1.500, fz: ['rgba(255,236,200,.45)', 'rgba(150,96,44,.26)'], crease: 'rgba(120,74,30,.34)' };

  const Y = -58, RUG = -106;
  Companion('dog', { name: 'Dog', v: 1 }, st => {
    const O = st.O; let left, b1 = null; const RUN = { stride: 78, kind: 'run', pose: 'run', rest: 'stand', v: 190, brake: 5 }, TROT = { stride: 50, kind: 'walk', pose: 'stand', rest: 'stand', v: 82 };
    const wagging = (v = 1) => { O.wag = v; };
    function* chase() {
      yield* st.to('stand', .3, 7); O.look = -5; st.say('?', 1); yield* st.to('chase', .55, 7); O.air = 0; const n = 6 + (Math.random() * 6 | 0), x = st.s;
      O.trot = 1; for (let i = 0; i < n; i++) { st.dir = -st.dir; const x0 = st.s, x1 = clamp(x + st.dir * 9, left, RUG + 20); yield* st.during(.23, (u, q) => { st.s = lerp(x0, x1, ease(min(1, q))); st.wave += st.dt * 2.600; }); }
      O.trot = 0; O.look = 0; yield* st.to('sit', .5, 8); O.dizzy = 1; O.pant = 1; yield* st.wait(1.600); O.dizzy = 0; yield* st.wait(.6); O.pant = 0;
    }
    function* grab() { const n = b1.x > st.s ? 1 : -1, r = Math.abs(b1.x - st.s) > 90 ? RUN : TROT; yield* st.go(clamp(b1.x - n * 38, left - 20, RUG + 40), r); yield* st.turn(n); yield* st.to('sniff', .3, 9); b1.held = 1; O.ball = 1; yield* st.to('stand', .35, 9); }
    /* carries it over, drops it, and waits for you to throw it */
    function* bring() {
      if (!b1.held) yield* grab(); wagging(); yield* st.go(clamp(R(-215, -165), left, RUG), TROT); yield* st.to('sniff', .3, 9); drop(18); yield* st.to('stand', .2, 9); yield* st.to('sit', .5, 8); O.pant = 1; st.say('♥', 1.700); yield* st.wait(R(1.600, 2.600)); O.pant = 0;
      if (Math.random() < .6) { yield* st.to('bow', .9, 9); st.say('!', 1); b1.vx = (Math.random() < .75 && st.s > left + 60 ? -1 : 1) * R(120, 200); b1.vy = -R(130, 210); yield* st.wait(.35); yield* st.to('stand', .1, 12); yield* grab(); if (Math.random() < .5) yield* bring(); }
    }
    const drop = v => { b1.held = 0; O.ball = 0; const q = st.place(P9() + 5.400, P10() + 11); b1.x = q[0]; b1.y = min(-.1, q[1] - Y + 7.500); b1.vx = st.face * v; b1.vy = 0; }; const P9 = () => st.P[9], P10 = () => st.P[10];
    function* scratch() { yield* st.to('sit', .4, 8); O.scratch = 1; yield* st.wait(R(1.200, 2)); O.scratch = 0; yield* st.wait(.4); }
    const d = {
      poses: POSES, tail: [I.tail, I.eye], eye: I.eye, fast: [I.eye], size: 1, box: [-206, -112, 194, 62], fades: ['wag', 'scratch', 'trot', 'dizzy', 'kick'], above: P => [P[9] + 18, P[10] - 24],
      layout() { left = -st.VW + 92; if (!b1) b1 = { x: 0, y: 0, vx: 0, vy: 0, rot: 0, held: 0 }; if (!b1.x) b1.x = left - 38; b1.x = max(b1.x, left - 50); },
      back(b) {
        const top = -st.VH + 14, r = seeded(17), DX = -172;
        /* the wall, the door, and the light under it */
        b.fillStyle = grad(b, 0, top, 0, Y - 16, '#1B1A22', '#2C2A33'); b.fillRect(DX - 70, top, 280, Y - 16 - top); melt(b, st, ['x', DX - 70, DX + 10]);
        b.fillStyle = '#5A4436'; b.fillRect(DX - 8, -318, 214, 302 + Y); plank(b, DX, -310, 150, 294 + Y, ['#6A3F2E', '#58321F', '#4A2A1B'], 3, 30); plank(b, DX + 158, -318, 40, 302 + Y, ['#4B382C', '#33251C'], 8, 6);
        for (const [x, y, w, h] of [[DX + 16, -150, 52, 66], [DX + 82, -150, 52, 66]]) { b.fillStyle = 'rgba(20,10,6,.45)'; b.fillRect(x, y, w, h); plank(b, x + 3, y + 3, w - 6, h - 6, ['#5C3524', '#472818'], 5, 10); line(b, 1, 'rgba(230,180,140,.2)', x, y + h, x + w, y + h); }
        const wx = DX + 75, wy = -228; blob(b, wx, wy, 90, 90, glow(b, wx, wy, 30, 90, 'rgba(255,196,110,.22)', 'rgba(255,180,90,0)')); b.fillStyle = '#3A2115'; b.beginPath(); b.arc(wx, wy, 41, 0, TAU); b.fill(); blob(b, wx, wy, 35, 35, glow(b, wx, wy + 8, 4, 40, '#FFD793', '#E39A4C', '#9A5A2C')); b.fillStyle = '#3A2115'; b.fillRect(wx - 2, wy - 36, 4, 72); b.fillRect(wx - 36, wy - 2, 72, 4);
        blob(b, DX + 14, -166, 5, 5, '#D9B25E'); blob(b, DX + 12.500, -167.500, 1.800, 1.600, '#FFF0C0'); b.fillStyle = '#FFCB7A'; b.fillRect(DX + 2, Y - 18, 146, 2.500);
        /* leash on a hook */
        line(b, 3, '#7A7F8C', DX - 34, -236, DX - 27, -236); line(b, 2.600, '#B4483F', DX - 30, -235, DX - 46, -190, DX - 42, -150, DX - 30, -146); line(b, 2.600, '#D0604F', DX - 30, -146, DX - 18, -150, DX - 18, -195, DX - 29, -235); blob(b, DX - 30, -143, 3, 4, '#C9CCD6');
        melt(b, st, ['y', top, top + 130]);
        /* floor */
        const fx = -st.VW + 22; for (let i = 0; i < 5; i++) { const y = Y - 16 + [0, 9, 20, 33, 49][i], h = [9, 11, 13, 16, 22][i]; plank(b, fx, y, -fx + 30, h, [['#4A3426', '#3E2B1F'], ['#443022', '#38271B'], ['#3C2A1E', '#2E2016'], ['#2E2017', '#1E150F'], ['#1C140E', '#0A0705']][i], 40 + i, 24); line(b, 1, 'rgba(8,4,2,.7)', fx, y, 30, y); }
        blob(b, DX + 74, Y - 12, 105, 14, glow(b, DX + 74, Y - 14, 4, 105, 'rgba(255,190,100,.4)', 'rgba(255,180,90,0)'));
        /* the rug */
        const rug = new Path2D(`M${RUG - 98} ${Y - 2}C${RUG - 80} ${Y - 13} ${RUG + 80} ${Y - 13} ${RUG + 100} ${Y - 2}C${RUG + 108} ${Y + 14} ${RUG + 70} ${Y + 20} ${RUG} ${Y + 20}C${RUG - 70} ${Y + 20} ${RUG - 108} ${Y + 14} ${RUG - 98} ${Y - 2}Z`); shape(b, rug, grad(b, 0, Y - 12, 0, Y + 20, '#5E7F8E', '#38515F')); b.save(); b.clip(rug);
        for (const [k, c] of [[.86, 'rgba(240,226,200,.6)'], [.8, '#4B6A78'], [.6, 'rgba(214,120,92,.75)'], [.54, '#4B6A78']]) blob(b, RUG, Y + 4, 101 * k, 15.500 * k, c); for (let i = 0; i < 90; i++) { const x = RUG - 100 + r() * 200, y = Y - 11 + r() * 31; line(b, .8, r() < .5 ? 'rgba(20,34,44,.35)' : 'rgba(230,240,244,.13)', x, y, x + 5, y + .6); } b.restore();
        for (let i = 0; i < 26; i++) for (const s of [-1, 1]) if (i < 9) line(b, 1.100, '#B9AE97', RUG + s * 99, Y - 1 + i * 1.700, RUG + s * (105 + r() * 3), Y + i * 1.800);
        melt(b, st, ['x', fx, fx + 80], ['y', 8, -26]);
      },
      where: s => ({ x: s, y: Y, a: 0 }),
      rest() { st.free = null; st.s = RUG; st.dir = st.face = -1; O.sleepy = true; if (b1) { b1.held = 0; b1.y = 0; } st.setPose(POSES.sleep); },
      still() { O.sleepy = false; st.goal = POSES.sit; },
      tick(e) {
        const q = b1; if (q.held) return; q.vy += 700 * e; q.x += q.vx * e; q.y += q.vy * e; if (q.y > 0) { q.y = 0; q.vy = q.vy > 60 ? -q.vy * .55 : 0; } if (!q.vy) q.vx *= Math.exp(-e * 1.400); q.rot += q.vx / 7.500 * e;
        if (q.x < left - 60) { q.x = left - 60; q.vx = abs(q.vx) * .5; } if (q.x > -20) { q.x = -20; q.vx = -abs(q.vx) * .5; }
      },
      move(p, br) {
        const T = I.tail, t = st.t, w = st.w; O.time = t; O.tilt = 0;
        if (O.sleepy) { p[4] -= br * 1.600; p[5] += br * .8; p[1] -= br * .7; p[7] -= br * .7; p[10] -= br * .4; const k = max(O.twitch || 0, 0); p[12] -= k * 5; p[13] -= k * 3.500; p[16] += k * 4; p[17] -= k * 2.500; return; }
        gait(p, w('run'), max(w('walk'), w('trot')), st.wave, { fx: [21, 26, -21, -15], stride: 25, lift: 11, wx: [20, 25, -23, -17], step: 13, wlift: 7 }); p[5] += br * .5; p[7] -= br * .8; p[10] -= br * 1.200;
        const g = w('wag'); for (let i = 1; i < 6; i++) { const u = i / 5, j = T + i * 2; p[j] += (sin(t * 17 - u * 1.600) * 10 * g + sin(t * 1.800 - u * 2) * 2) * u; p[j + 1] += cos(t * 17 - u * 1.600) * 2 * g * u; } if (g > .01) p[0] += sin(t * 17) * .7 * g;
        const s = w('scratch'), z = w('dizzy'); if (s > .01) { p[16] = lerp(p[16], p[9] - 12 + cos(t * 26) * 3, s); p[17] = lerp(p[17], p[10] + 12 + sin(t * 26) * 4, s); p[11] -= .28 * s; p[I.eye] *= 1 - s * .8; p[10] += 6 * s; } if (z > .01) { p[11] += sin(t * 7) * .16 * z; p[9] += cos(t * 7) * 2.500 * z; }
        p[I.ear] += clamp(-st.drag[0] * .05, -.6, .9) + clamp(st.drag[1] * .03, -.4, .6) + w('run') * sin(st.wave * TAU) * .3;
      },
      scene(c) {
        const bl = () => { c.save(); c.translate(b1.x, Y - 7.500 + 5 + b1.y); c.rotate(b1.rot); ball(c); c.restore(); }; blob(c, st.pos().x, Y + 1, 46, 3.500, 'rgba(0,0,0,.3)');
        st.body(c, g => quad(g, st.live(), O, LOOK)); if (!b1.held) { blob(c, b1.x, Y + 5, 7, 1.800, 'rgba(0,0,0,.35)'); bl(); }
      },
      *play() {
        if (O.sleepy) { for (let i = 0; i < 2; i++) { yield* st.during(.35, (u, q) => { O.twitch = sin(q * PI); }); O.twitch = 0; yield* st.wait(.2); } const p = POSES.sleep.slice(); p[I.eye] = .7; yield* st.to(p, .5, 4); yield* st.to('lie', .7, 5); O.sleepy = false; st.say('!', 1); wagging(); yield* st.wait(.5); yield* st.to('stand', .4, 6); yield* st.to('bow', 1.100, 6); yield* st.to('stand', .3, 8); }
        yield* bring(); wagging(1); yield* chase();
        for (;;) { const r = Math.random(); wagging(Math.random() < .75 ? 1 : 0); if (r < .5) yield* bring(); else if (r < .72) yield* chase(); else if (r < .84) yield* scratch(); else { yield* st.go(clamp(R(left, RUG + 10), left, RUG + 10), TROT); yield* st.to('sniff', R(.8, 1.500), 6); yield* st.to('stand', .3, 7); } }
      },
      *bed() {
        O.pant = 0; O.look = 0; O.mouth = 0; if (!O.sleepy) { yield* st.go(RUG, abs(st.s - RUG) > 110 ? RUN : TROT); if (O.ball) { yield* st.to('sniff', .25, 9); drop(30); } yield* st.turn(-1); if (abs(b1.x - RUG) < 90) { b1.vx = -230; b1.vy = -60; } O.trot = 1; for (let i = 0; i < 2; i++) { st.dir = -st.dir; yield* st.during(.42, () => { st.wave += st.dt * 1.500; }); } O.trot = 0; st.dir = -1; yield* st.to('lie', .9, 5); O.mouth = 0; yield* st.during(1, (u, q) => { O.mouth = 3.600 * sin(q * PI); }); O.mouth = 0; }
        const p = POSES.sleep.slice(); p[I.eye] = .4; yield* st.to(p, .9, 3); O.sleepy = true; yield* st.to('sleep', 2.200, 3); st.setPose(POSES.sleep); st.t = 0;
      }
    };
    return d;
  });
})();
