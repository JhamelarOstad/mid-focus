/* Focus companion: Owl, on an old clock tower. The clock shows the real time. Needs kit.js. */
(function () {
  'use strict';
  const { TAU, sin, cos, min, max, abs, PI, lerp, clamp, ease, R, pick, seeded, spline, tube, hairs, blob, line, shape, grad, glow, fuzz, eye, melt, feather, openWing } = Companion.kit;
  const F = ['#4A3423', '#6E5036', '#93714D', '#B8966C', '#DCC39A'], CREAM = '#F1E4C8';
  /* pose: body y, body half-width, half-height, lean, head x, head y, head turn, head tilt, left eye, right eye, wing, tuft */
  const pose = (y, w, h, a, hx, hy, turn, tilt, l, r, wing = 0, tuft = 0) => [y, w, h, a, hx, hy, turn, tilt, l, r, wing, tuft];
  const POSES = {
    sleep: pose(-27, 25, 27, 0, 0, -50, .1, .06, 0, .5, 0, -.3), doze: pose(-27, 25, 27, 0, 0, -50, .1, .06, 0, .34, 0, -.3),
    sit: pose(-29, 22.500, 29, 0, 0, -57, 0, 0, 1, 1), tall: pose(-32, 19.500, 32, 0, 0, -66, 0, 0, 1, 1, 0, .3), low: pose(-23, 25, 23, 0, 0, -44, 0, 0, 1, 1, .1, -.2), fluff: pose(-29, 28, 29, 0, 0, -55, 0, 0, 0, 0, .08, -.2),
    fly: pose(-28, 19, 24, 0, 0, -46, 0, 0, 1, 1, 1, -.4), flare: pose(-32, 21, 27, 0, 0, -56, 0, 0, 1, 1, 1, .1)
  };
  const WING = { big: ['#6E5036', '#7F5E40'], small: ['#93714D', '#A98459'], arm: '#8A6845', rib: 'rgba(240,220,180,.25)' };
  function owl(g, P, o) {
    const [by, bw, bh, a, hx, hy, turn, tilt, le, re, W, tuft] = P, flap = sin(o.flap || 0);
    if (W > .3) for (const s of [-1, 1]) { g.save(); g.scale(s, 1); openWing(g, bw * .6, by - bh * .45, -.18 - flap * .62 + (o.bank || 0) * s, 66 * W, W, WING); g.restore(); }
    g.save(); g.rotate(a);
    /* tail and feet */
    for (let i = -2; i <= 2; i++) { g.save(); g.translate(i * 3, by + bh * .62); g.rotate(PI / 2 - i * .1 * (1 + W * 1.500)); feather(g, 23, 9, i % 2 ? F[1] : F[0], 'rgba(230,205,160,.25)'); g.restore(); }
    const ft = W > .5 ? by + bh + 5 : 0;
    const bod = new Path2D(`M0 ${by - bh}C${bw * .85} ${by - bh} ${bw * 1.080} ${by - bh * .2} ${bw} ${by + bh * .3}C${bw * .88} ${by + bh * .86} ${bw * .5} ${by + bh} 0 ${by + bh}C${-bw * .5} ${by + bh} ${-bw * .88} ${by + bh * .86} ${-bw} ${by + bh * .3}C${-bw * 1.080} ${by - bh * .2} ${-bw * .85} ${by - bh} 0 ${by - bh}Z`);
    shape(g, bod, grad(g, 0, by - bh, 0, by + bh, F[2], F[3], '#C4A67C')); g.save(); g.clip(bod); blob(g, 0, by + bh * .3, bw * .74, bh * .98, CREAM);
    /* breast: rows of little arrow marks */
    for (let r = 0; r < 7; r++) for (let c = -4; c <= 4; c++) { const x = (c + (r % 2 ? .5 : 0)) * bw * .23, y = by - bh * .34 + r * bh * .21; if (abs(x) > bw * .72) continue; line(g, 1.800, r < 2 ? F[1] : F[2], x - 2.300, y - 1.200, x, y + 2.200, x + 2.300, y - 1.200); }
    fuzz(g, 0, by, bw * .95, bh * .95, 70, 'rgba(255,248,228,.5)', 'rgba(110,80,54,.3)', 3, 10, .3); g.restore();
    for (const x of [-7, 7]) for (const k of [-3.200, 0, 3.200]) { line(g, 3, '#C99A3E', x + k * .5, ft - 3, x + k, ft - .5); blob(g, x + k * 1.100, ft + .6, 1, 1.500, '#2B2118'); }
    if (W <= .3) for (const s of [-1, 1]) { g.save(); g.scale(s, 1); g.translate(bw * .74, by - bh * .52); g.rotate(1.420 - W * 1.800 + (s < 0 ? 0 : (o.twitch || 0) * .1)); for (let i = 0; i < 5; i++) { g.save(); g.translate(i * 2, 4 - i * 3); g.rotate(.14 - i * .04); feather(g, bh * (1.500 - i * .13), 12, WING.big[i % 2], WING.rib); g.restore(); } shape(g, `M-6 0C-2-10 ${bh * .5} -10 ${bh * .95} 1C${bh * .5} 9 0 10-6 0Z`, F[1]); for (let i = 0; i < 9; i++) { g.save(); g.translate(1 + (i % 3) * bh * .22, -4 + (i / 3 | 0) * 4.500); feather(g, 10, 7, WING.small[i % 2], WING.rib); g.restore(); } g.restore(); }
    g.restore();
    /* the head: a ball whose face slides round it, so it can turn right over the back */
    g.save(); g.translate(hx, hy); g.rotate(tilt); const C = cos(turn), S = sin(turn), Rr = 20;
    for (const s of [-1, 1]) { const x = s * 12.500 * C, z = -s * S; g.save(); g.translate(x, -13); g.rotate(s * C * .42 - tuft * s * C); shape(g, 'M-5 4C-4.500-5-2-10 1-15C4.500-9 5.500-3 5 4Z', z > .4 ? F[0] : F[1]); line(g, 1.200, F[3], 0, 2, .5, -8); g.restore(); }
    const ball = new Path2D(); ball.ellipse(0, 0, Rr + 1.500, Rr - 2.500, 0, 0, TAU); shape(g, ball, glow(g, -4, -8, 2, 28, F[3], F[2], F[1])); g.save(); g.clip(ball);
    for (let i = 0; i < 44; i++) { const q = i * 2.399, u = (i + .5) / 44 * 2 - 1, w = Math.sqrt(1 - u * u), z = cos(q + turn) * w, x = sin(q + turn) * w; if (z < 0) continue; line(g, 1.600, i % 3 ? 'rgba(74,52,35,.6)' : 'rgba(241,228,200,.6)', x * Rr, u * 16 - 2, x * Rr * 1.020, u * 16 + 2); }
    if (C > -.35) {
      const k = max(.05, C), fx = x => (x * k + S * 17 * (1 - abs(x) / 60)); g.save(); g.globalAlpha *= clamp((C + .35) / .3, 0, 1);
      for (const s of [-1, 1]) { const cx = fx(s * 8.300); blob(g, cx, 1, 10.200 * k + 1, 12, F[1]); blob(g, cx, 1, 9.200 * k + .8, 11, glow(g, cx, 0, 2, 11, '#C79E6C', '#EAD6B0', '#F3E7CC')); for (let i = 0; i < 12; i++) { const q = i / 12 * TAU; line(g, .7, 'rgba(110,80,54,.4)', cx + cos(q) * 6 * k, sin(q) * 6.500, cx + cos(q) * 9 * k, 1 + sin(q) * 10); } }
      shape(g, `M${fx(-6)} -14Q${fx(0)} -5 ${fx(6)} -14L${fx(1.500)} 0L${fx(-1.500)} 0Z`, F[2]); for (const s of [-1, 1]) line(g, 2.800, CREAM, fx(s * 1.800), -3, fx(s * 5.500), -9, fx(s * 13), -11.500);
      for (const [s, e] of [[-1, le], [1, re]]) { g.save(); g.translate(fx(s * 8), 0); g.scale(k, 1); eye(g, 0, 0, 5.800, e, { white: '#F2A72E', iris: ['#FFD45E', '#E8901F'], slit: .56, lid: '#A98055', lash: '#2B1B10', lw: 1.700, lx: o.gx || 0 }); g.restore(); }
      const bx = fx(0) + S * 2.500; shape(g, `M${bx - 3 * k - .6} 2.500Q${bx} 0 ${bx + 3 * k + .6} 2.500Q${bx + 2} 9 ${bx + S * 3} ${11 + (o.mouth || 0) * .2}Q${bx - 2} 9 ${bx - 3 * k - .6} 2.500Z`, grad(g, 0, 1, 0, 11, '#6B6258', '#332C27')); if (o.mouth > .5) blob(g, bx, 12, 2.200, o.mouth, '#7C3440'); g.restore();
    }
    g.restore(); g.restore();
  }
  const moth = (c, q, t) => { c.save(); c.translate(q.x, q.y); blob(c, 0, 0, 13, 13, glow(c, 0, 0, 0, 13, 'rgba(255,240,190,.5)', 'rgba(255,230,170,0)')); const f = abs(sin(t * 26)) * .8 + .2; for (const s of [-1, 1]) { c.save(); c.scale(s * f, 1); shape(c, 'M0 0C3-7 9-6 8-1C8 3 3 4 0 1Z', '#EFE3C2'); c.restore(); } line(c, 1.500, '#8A7A5A', 0, -2, 0, 3); c.restore(); };

  Companion('owl', { name: 'Owl', v: 1 }, st => {
    const O = st.O, Y = -88, HOME = -152, CX = -82, CY = -196, CR = 56; let bug = null;
    const face = (turn, tilt = 0, base = 'sit') => { const p = POSES[base].slice(); p[6] = turn; p[7] = tilt; return p; };
    /* all the way round, a pause at the back, and round again */
    function* spin() { const n = pick([-1, 1]); yield* st.to(face(n * PI * .5), .55, 5); yield* st.to(face(n * PI), .75, 4.500); yield* st.wait(.35); yield* st.to(face(n * PI * 1.500), .8, 4.500); yield* st.wait(R(.7, 1.200)); st.say('…', 1.200); yield* st.to(face(0), 1.150, 3.800); }
    function* tilts() { const n = pick([-1, 1]); for (const a of [.55 * n, -.6 * n, 1.250 * n]) { yield* st.to(face(0, a), R(.5, .9), 8); } yield* st.to('sit', .5, 7); }
    function* hoot() { yield* st.to('tall', .4, 7); for (let i = 0; i < 2; i++) { const p = POSES.sit.slice(); p[1] = 26; st.goal = p; st.k = 9; st.say(i ? 'hooo' : 'hoo', 1.300, i ? 8 : -6); yield* st.during(i ? .8 : .4, (u, q) => { O.mouth = 1.600 * sin(q * PI); }); O.mouth = 0; yield* st.wait(.22); } yield* st.to('sit', .3, 6); }
    function* fluff() { yield* st.to('fluff', .35, 9); O.shiver = 1; yield* st.wait(.8); O.shiver = 0; yield* st.to('sit', .5, 6); }
    function* winks() { for (const i of [8, 9]) { const p = POSES.sit.slice(); p[i] = 0; yield* st.to(p, .45, 9); yield* st.to('sit', .35, 9); } }
    /* a moth drifts by; crouch, wiggle, swoop, and glide home */
    function* swoop() {
      const L = -st.CW, tx = max(L + 60, HOME - 210), ty = -150; bug = { x: L - 20, y: -230, m: 1 }; const b0 = { ...bug }; let ready = 0;
      yield* st.during(2.300, (u, q) => { const k = ease(min(1, q)); bug.x = lerp(b0.x, tx, k) + sin(u * 7) * 6; bug.y = lerp(b0.y, ty, k) + sin(u * 5) * 9; const p = POSES.sit.slice(); p[6] = -.75 + .2 * k; p[7] = -.1; st.goal = p; st.k = 5; });
      const low = POSES.low.slice(); low[6] = -.5; st.goal = low; st.k = 9; yield* st.during(.7, u => { O.wig = 1; bug.x = tx + sin(u * 7) * 5; bug.y = ty + sin(u * 5) * 5; }); O.wig = 0; const a = { x: HOME, y: Y };
      yield* st.fly(a, { x: tx, y: ty + 34 }, { via: { x: lerp(HOME, tx, .4), y: -40 }, sec: .95, hz: 2.600, pose: 'fly', ease: u => u * u * .5 + u * .5, beat: u => u < .35 ? 1.400 : .06, each: u => { O.bank = -.28 * sin(u * PI); if (bug) bug.y = ty + sin(st.t * 5) * 5; } }); bug = null; O.catch = 1;
      const out = { x: L - 80, y: -st.VH * .78 }; yield* st.fly(st.free, out, { via: { x: lerp(tx, out.x, .5), y: -70 }, sec: 1.250, hz: 2.400, pose: 'fly', ease: u => u, beat: u => 1, each: u => { O.bank = .2 * sin(u * PI); } }); yield* st.wait(.8);
      yield* st.fly({ x: L - 80, y: -st.VH * .7 }, a, { via: { x: lerp(L, HOME, .62), y: -96 }, sec: 2.100, hz: 2.500, pose: 'fly', land: 'flare', ease: u => 1 - (1 - u) ** 1.700, beat: u => u > .3 && u < .7 ? .05 : 1.300, each: u => { O.bank = -.16 * sin(u * PI); } }); O.bank = 0; O.catch = 0; st.free = null; yield* st.to('sit', .6, 6); yield* fluff(); if (Math.random() < .6) { st.say('♥', 1.300); yield* st.wait(.8); }
    }
    const d = {
      poses: POSES, eye: 0, fast: [8, 9], size: 1, box: [-196, -170, 88, 90], dim: [.3, .54], fades: ['shiver', 'wig'], flies: 1, stamp: () => new Date().getMinutes(), above: P => [P[4] + 22, P[5] - 24],
      back(b) {
        const top = -st.VH + 14, r = seeded(77), x0 = -186; for (let i = 0; i < 46; i++) blob(b, -st.VW + 20 + r() * st.VW, top + r() * 240, .4 + r() * .8, .4 + r() * .8, `rgba(220,228,255,${.16 + r() * .45})`);
        /* rooftops far below */
        for (let x = -st.VW + 26, i = 0; x < x0; i++) { const w = 26 + r() * 24, h = 16 + r() * 34; b.fillStyle = i % 2 ? '#12151F' : '#181C29'; b.fillRect(x, -h, w + 1, h + 10); shape(b, `M${x - 4} ${-h}L${x + w / 2} ${-h - 15}L${x + w + 4} ${-h}Z`, '#0E1119'); if (r() < .7) { b.fillStyle = 'rgba(255,200,110,.6)'; b.fillRect(x + w * .4, -h + 7, 4, 6); } x += w; }
        melt(b, st, ['x', -st.VW + 20, -st.VW + 120], ['y', 8, -24]);
        /* stone tower */
        b.fillStyle = grad(b, x0 + 14, 0, 20, 0, '#5C5A62', '#403E47', '#2A2830'); b.fillRect(x0 + 14, top, 200, -top + 20); for (let y = top, k = 0; y < 14; y += 17, k++) for (let x = x0 + 14 - (k % 2) * 15; x < 24; x += 30) { const X = max(x, x0 + 14); b.fillStyle = `rgba(${r() < .5 ? '10,9,14' : '190,190,206'},${.04 + r() * .1})`; b.fillRect(X, y, x + 29 - X, 16); line(b, 1, 'rgba(8,7,11,.55)', X, y + 16.500, x + 29, y + 16.500); if (x > x0 + 14) line(b, 1, 'rgba(8,7,11,.5)', x, y, x, y + 16); }
        line(b, 1.600, 'rgba(190,202,234,.4)', x0 + 14.800, top, x0 + 14.800, 14); melt(b, st, ['y', top, top + 120], ['y', 12, -50]);
        /* clock face */
        blob(b, CX, CY, 100, 100, glow(b, CX, CY, 50, 100, 'rgba(255,206,120,.2)', 'rgba(255,200,110,0)')); blob(b, CX, CY, CR + 9, CR + 9, grad(b, 0, CY - 64, 0, CY + 64, '#7C766F', '#37332F')); blob(b, CX, CY, CR + 3, CR + 3, '#231F1C'); blob(b, CX, CY, CR, CR, glow(b, CX, CY, 6, CR, '#F7DFA2', '#EBC67A', '#BE8F48'));
        for (let i = 0; i < 60; i++) { const q = i / 60 * TAU, k = i % 5 ? 3 : 8; line(b, i % 5 ? .8 : i % 15 ? 2.600 : 4, '#3A2A1A', CX + sin(q) * (CR - 4), CY - cos(q) * (CR - 4), CX + sin(q) * (CR - 4 - k), CY - cos(q) * (CR - 4 - k)); } b.strokeStyle = 'rgba(58,42,26,.35)'; b.lineWidth = 1; b.beginPath(); b.arc(CX, CY, CR - 16, 0, TAU); b.stroke();
        /* ledge */
        const g = (y, h, x, c) => { b.fillStyle = grad(b, 0, y, 0, y + h, ...c); b.fillRect(x, y, 230, h); line(b, 1.300, 'rgba(200,212,240,.45)', x, y + .6, 26, y + .6); }; g(Y, 9, x0 - 24, ['#8A868C', '#5E5A62']); g(Y + 9, 9, x0 - 12, ['#4A4750', '#35323A']); for (let x = x0 - 2; x < 20; x += 26) { b.fillStyle = grad(b, x, 0, x + 13, 0, '#5C5961', '#2C2A31'); b.fillRect(x, Y + 18, 13, 13); }
        for (let i = 0; i < 24; i++) line(b, 1.100, ['#4E5A2E', '#66743A'][i % 2], x0 - 20 + r() * 30, Y + 2, x0 - 22 + r() * 34, Y - 2 + r() * 8);
      },
      where: () => ({ x: HOME, y: Y, a: 0 }),
      rest() { st.free = null; st.dir = st.face = 1; O.sleepy = true; O.bank = 0; bug = null; st.setPose(POSES.sleep); },
      still() { O.sleepy = false; st.goal = POSES.sit; },
      move(p, br) {
        const t = st.t; if (O.sleepy) { p[2] += br * 1; p[1] += br * 1.200; p[0] -= br; p[5] -= br * 1.900; p[9] *= 1 - max(0, O.twitch || 0); return; }
        p[2] += br * .5; p[5] -= br * 1.200; const s = st.w('shiver'), w = st.w('wig'); p[3] += sin(t * 44) * .05 * s + sin(t * 15) * .07 * w; p[4] += sin(t * 44 + 1) * 2 * s + sin(t * 15) * 2 * w; if (p[10] > .3) { p[3] += O.bank || 0; p[0] += sin((O.flap || 0) + 2.200) * 4; p[5] += sin((O.flap || 0) + 1.900) * 3; }
        if (O.blink > 0) { p[8] *= .05; p[9] *= .05; } p[11] += clamp(st.drag[1] * .03, -.4, .4);
      },
      tick(e) { O.next = (O.next ?? 2) - e; if (O.next < 0) { O.blink = .13; O.next = R(2, 5); } O.blink = max(0, (O.blink || 0) - e); },
      scene(c) {
        const n = new Date(), h = (n.getHours() % 12 + n.getMinutes() / 60) / 12 * TAU, m = n.getMinutes() / 60 * TAU; for (const [q, l, w] of [[h, 28, 4], [m, 43, 2.600]]) { line(c, w, '#2A1C11', CX - sin(q) * 9, CY + cos(q) * 9, CX + sin(q) * l, CY - cos(q) * l); } blob(c, CX, CY, 4.500, 4.500, '#2A1C11'); blob(c, CX - 1, CY - 1, 1.500, 1.500, '#C99A3E');
        if (!st.free) blob(c, HOME, Y + 1, 20, 2.500, 'rgba(0,0,0,.4)'); if (bug) moth(c, bug, st.t); st.body(c, g => owl(g, st.live(), O));
      },
      *play() {
        if (O.sleepy) { const p = POSES.sleep.slice(); p[9] = .05; yield* st.to(p, .5, 5); p[8] = .5; p[9] = .7; yield* st.to(p.slice(), .7, 5); O.sleepy = false; yield* st.to('tall', .6, 8); yield* fluff(); yield* winks(); }
        yield* spin(); yield* swoop();
        for (;;) { const r = Math.random(); if (r < .28) yield* spin(); else if (r < .52) yield* swoop(); else if (r < .68) yield* tilts(); else if (r < .82) yield* hoot(); else if (r < .92) yield* fluff(); else yield* winks(); yield* st.wait(R(.6, 2)); }
      },
      *bed() {
        O.mouth = 0; bug = null; if (st.free) { const a = { x: HOME, y: Y }; yield* st.fly(st.free, a, { via: { x: lerp(st.free.x, HOME, .6), y: -100 }, sec: 1.700, hz: 2.500, pose: 'fly', land: 'flare', ease: u => 1 - (1 - u) ** 1.700, each: () => { O.bank = lerp(O.bank || 0, 0, .1); } }); O.bank = 0; st.free = null; }
        if (!O.sleepy) { yield* st.to('sit', .6, 5); yield* fluff(); } const p = POSES.sleep.slice(); p[8] = .4; yield* st.to(p, 1, 3); O.sleepy = true; yield* st.to('sleep', 2.300, 3); st.setPose(POSES.sleep); st.t = 0;
      }
    };
    return d;
  });
})();
