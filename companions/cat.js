/* Focus companion: Cat, on a windowsill at night. Needs kit.js. */
(function () {
  'use strict';
  const { TAU, sin, cos, min, max, abs, PI, lerp, clamp, ease, R, pick, seeded, tube, at, hairs, blob, line, shape, grad, glow, pose, I, quad, tailLine, gait, eye, melt, plank } = Companion.kit;
  const FUR = ['#434B59', '#646D7C', '#8A93A1', '#AEB6C1', '#DADEE5'], WHITE = '#F4F1EC', STRIPE = 'rgba(52,58,71,.78)';
  const POSES = {
    sleep: pose({ hip: [-19, -18, 17.5], mid: [-2, -20.5, 18], chest: [14, -14.5, 14], head: [27, -14.5, .12], f1: [30, -1], f2: [34, -1], b1: [2, 0], b2: [6, 0], tail: [[-34, -11], [-37, -2], [-22, 1], [-4, 1], [12, 0], [24, -2]], eye: 0, ear: -.12 }),
    crouch: pose({ hip: [-17, -18, 13.5], mid: [2, -20, 12.5], chest: [18, -17, 11.5], head: [32, -26, .05], f1: [22, 0], f2: [26, 0], b1: [-14, 0], b2: [-9, 0], tail: [[-30, -15], [-42, -10], [-54, -8], [-65, -11], [-73, -18], [-78, -26]] }),
    stand: pose({ hip: [-20, -28, 12.5], mid: [0, -28.5, 11.5], chest: [18, -28, 11], head: [33, -42, 0], f1: [19, 0], f2: [23, 0], b1: [-20, 0], b2: [-15, 0], tail: [[-31, -33], [-42, -40], [-49, -52], [-48, -66], [-42, -77], [-46, -88]] }),
    sit: pose({ hip: [-9, -14.5, 15], mid: [-5, -26, 13.5], chest: [4, -37, 11], head: [9, -56, 0], f1: [12, 0], f2: [16, 0], b1: [3, 0], b2: [8, 0], tail: [[-21, -5], [-33, -3], [-44, -4], [-52, -10], [-51, -19], [-44, -22]] }),
    stretch: pose({ hip: [-19, -33, 12.5], mid: [2, -23, 11.5], chest: [20, -14, 10.5], head: [36, -20, -.15], f1: [38, 0], f2: [43, 0], b1: [-19, 0], b2: [-14, 0], tail: [[-30, -39], [-41, -48], [-46, -62], [-41, -75], [-46, -86], [-55, -91]], eye: 0, ear: -.35 }),
    tap: pose({ hip: [-19, -26, 13], mid: [0, -27, 11.8], chest: [18, -26, 11], head: [31, -40, .1], f1: [38, -14], f2: [22, 0], b1: [-18, 0], b2: [-13, 0], tail: [[-31, -29], [-43, -30], [-54, -36], [-61, -46], [-61, -57], [-55, -64]] }),
    peer: pose({ hip: [-18, -27, 13], mid: [1, -23, 12], chest: [19, -17, 11], head: [36, -17, .42], f1: [25, 0], f2: [29, 0], b1: [-17, 0], b2: [-12, 0], tail: [[-30, -32], [-41, -39], [-48, -51], [-46, -64], [-40, -74], [-43, -84]] })
  };
  function head(g, P, o) {
    const e = P[I.eye], L = 3 + (o.look || 0); g.save(); g.translate(P[9], P[10]); g.rotate(P[11]);
    for (const s of [1, -1]) { /* ears */
      g.save(); g.translate(s * 8.6 + L * .4, -7.500); g.rotate(s * .2 + P[I.ear] * s + (s < 0 ? -(o.twitch || 0) * .3 : 0)); g.scale(s, 1);
      g.fillStyle = s > 0 ? FUR[1] : FUR[2]; g.beginPath(); g.moveTo(-6, 3); g.quadraticCurveTo(-3, -9, 2.600, -13); g.quadraticCurveTo(7, -6, 6, 4); g.closePath(); g.fill();
      g.fillStyle = '#E4A9A6'; g.beginPath(); g.moveTo(-2.500, 2); g.quadraticCurveTo(-.5, -5, 2.500, -8.500); g.quadraticCurveTo(4.600, -3, 3.800, 3); g.closePath(); g.fill(); line(g, 1, 'rgba(244,241,236,.7)', -2, 2, 0, -2, 1.500, -4); line(g, 1, 'rgba(244,241,236,.6)', 0, 3, 1.500, -1, 2.500, -3); g.restore();
    }
    const f = new Path2D('M-15.500 1C-15.500-8-9-13 0-13C9-13 15.500-8 15.500 1C15.500 5-14 8.500 10.500 10C7 12.600 3.500 13.200 0 13.200C-3.500 13.200-7 12.600-10.500 10C-14 8.500-15.500 5-15.500 1Z'.replace('5-14', '5 14'));
    shape(g, f, grad(g, 0, -13, 0, 13, FUR[3], FUR[2], FUR[2])); g.save(); g.clip(f);
    blob(g, L * 1.500, 9.500, 9.500, 8, WHITE); shape(g, `M${L - 2} -3L${L + 2} -3L${L * 1.500 + 5} 6L${L * 1.500 - 5} 6Z`, WHITE);
    for (const [x, y, x1, y1] of [[L * .7, -13.500, L * .7, -6.500], [L * .7 - 4.500, -13, L * .7 - 3.300, -7.500], [L * .7 + 4.500, -13, L * .7 + 3.300, -7.500], [-16, 0, -10.500, 1], [-15.500, 5, -10, 4.500], [16, 0, 13, 1], [15.500, 5, 12.500, 4.500]]) line(g, 1.900, STRIPE, x, y, x1, y1);
    g.restore(); const E = { white: '#D7E27A', iris: ['#E9F09A', '#93B64A'], slit: .5, lid: FUR[2], lash: '#262B36', lx: .4, lw: 1.500 };
    eye(g, L - 6.400, -.8, 3.700, e, E); eye(g, L + 6.400, -.8, 3.600, e, E);
    const m = L * 1.500; shape(g, `M${m - 2} 4.400Q${m} 3.600 ${m + 2} 4.400Q${m + 1} 6.600 ${m} 6.700Q${m - 1} 6.600 ${m - 2} 4.400Z`, '#D98A8E');
    if (o.mouth > .8) blob(g, m, 9.600, 2.800, min(4, o.mouth), '#8C3B45'); else { line(g, .9, '#5A5F6C', m, 6.700, m - .4, 9, m - 3, 8.700); line(g, .9, '#5A5F6C', m, 6.700, m + .4, 9, m + 3, 8.700); }
    for (const s of [-1, 1]) for (const a of [-1.500, .8, 3]) line(g, .5, 'rgba(255,255,255,.5)', m + s * 5, 7 + a * .4, m + s * 11, 6 + a, m + s * 17, 6.500 + a * 1.700);
    g.restore();
  }
  function tail(g, P) {
    const s = tailLine(P, [5, 4.700, 4.500, 4.300, 4.100, 3.500]); g.fillStyle = FUR[2]; tube(g, s); g.fill(); g.fillStyle = FUR[3]; tube(g, s, .4, .45); g.fill();
    g.save(); tube(g, s); g.clip(); for (const u of [.18, .34, .5, .66, .82]) { const q = at(s, u); line(g, 3, STRIPE, q[0] + q[3] * q[2], q[1] + q[4] * q[2], q[0] - q[3] * q[2], q[1] - q[4] * q[2]); } const z = at(s, 1); blob(g, z[0], z[1], 5.500, 5.500, FUR[0]); g.restore();
    hairs(g, s, 0, 90, .05, .9, v => v > .5 ? FUR[4] : v < -.6 ? FUR[1] : null, [.8, 1.150]);
  }
  const LOOK = { fur: FUR, belly: WHITE, head, tail, paw: WHITE, farPaw: '#B9BCC4', far: FUR[1], arm: FUR[2], neck: [9.500, 9.500], front: [5.200, 3.200, 6, 2.600], back: [6.500, 3.200, 8.500, 2.600], shoulder: [2, 4], haunch: 14.500, thigh: [FUR[3], FUR[2], FUR[2]], crease: 'rgba(50,56,70,.4)', fz: ['rgba(230,234,240,.4)', 'rgba(60,68,82,.3)'],
    over(g, B) { for (const u of [.1, .2, .3, .4, .5, .6]) { const a = at(B, u), b = at(B, u + .035); line(g, 2.800, STRIPE, a[0] + a[3] * a[2], a[1] + a[4] * a[2], b[0] + b[3] * b[2] * .55, b[1] + b[4] * b[2] * .55, b[0] + b[3] * b[2] * .1, b[1] + b[4] * b[2] * .1); } } };

  const Y = -84, BED = -92;
  /* things that ask to be pushed; drawn standing on 0,0 */
  const THINGS = [
    g => { shape(g, 'M-9 0L-10-19L10-19L9 0Q0 2-9 0Z', grad(g, -10, 0, 10, 0, '#D9705E', '#A8463C')); line(g, 3, '#B9503F', 10, -15, 17, -14, 16, -5, 9.500, -5); blob(g, 0, -19, 10, 2.600, '#7D2E27'); blob(g, 0, -18.700, 8, 1.700, '#3B1D14'); shape(g, 'M-2-11C-5-15-8-10-2-6C4-10 1-15-2-11Z', '#F6E3D2'); },
    g => { for (const [a, l] of [[-1, 20], [-.5, 26], [0, 29], [.5, 25], [1, 19]]) { g.save(); g.translate(0, -15); g.rotate(a); shape(g, `M0 0C-5 ${-l * .4}-4 ${-l * .8} 0 ${-l}C4 ${-l * .8} 5 ${-l * .4} 0 0Z`, a % 1 ? '#6E9A5C' : '#4F7A45'); line(g, .8, 'rgba(210,235,190,.4)', 0, -2, 0, -l * .85); g.restore(); } shape(g, 'M-11-16L11-16L8 0Q0 2-8 0Z', grad(g, -11, 0, 11, 0, '#D08A5C', '#96552F')); g.fillStyle = '#DD9A6C'; g.fillRect(-12.500, -19, 25, 5); },
    g => { shape(g, 'M-7 0L-7-17Q0-19 7-17L7 0Q0 2-7 0Z', 'rgba(170,205,225,.45)'); shape(g, 'M-6-1L-6-10Q0-11.500 6-10L6-1Q0 .6-6-1Z', 'rgba(130,185,215,.6)'); blob(g, 0, -17.500, 7, 1.800, 'rgba(220,240,250,.55)'); line(g, 1.200, 'rgba(255,255,255,.7)', -4.500, -14, -4.500, -4); }
  ];
  Companion('cat', { name: 'Cat', v: 1 }, st => {
    const O = st.O, bed = { x: BED, y: Y - 9, a: 0 }; let things = [], slots = [], left, cushion;
    const WALK = { stride: 46, kind: 'walk', pose: 'stand', rest: 'stand', v: 56 }, TROT = { ...WALK, v: 95, stride: 58 };
    const near = -178;
    const yawn = function* () { st.goal = POSES.stretch; st.k = 4; yield* st.during(1.800, (u, q) => { O.mouth = 4 * sin(clamp(q * 1.400 - .3, 0, 1) * PI); }); O.mouth = 0; };
    function* down() { yield* st.turn(-1); O.tailFront = false; yield* st.leap(bed, { x: near, y: Y, a: 0 }, { crouch: 'crouch', pose: 'stand', land: 'crouch', sec: .42, up: 14 }); st.s = near; st.free = null; yield* st.to('stand', .3, 7); }
    function* push(q) {
      const s = q.x + (q.x - 48 > left ? 48 : -48) * 1, n = s > q.x ? -1 : 1; yield* st.go(clamp(s, left, near), WALK); yield* st.turn(n);
      yield* st.to('sit', R(.5, 1), 7); O.look = 2; const taps = 2 + (Math.random() * 3 | 0);
      for (let i = 0; i < taps; i++) { yield* st.to('tap', .28, 12); q.w = .16; q.x += n * 3.500; yield* st.wait(.12); const p = POSES.tap.slice(); p[12] = 27; p[13] = -12; yield* st.to(p, i ? .3 : .75, 10); }
      yield* st.to('tap', .2, 15); q.fall = 1; q.vx = n * 34; q.vy = -20; q.vr = n * 3.400; O.look = 0; st.goal = POSES.stand; yield* st.wait(.2); yield* st.to('peer', 1.300, 7); if (Math.random() < .5) st.say('♥', 1.300); yield* st.to('sit', .8, 7);
    }
    function* wash(sec) { yield* st.to('sit', .4, 7); O.pawTop = true; O.wash = 1; yield* st.wait(sec); O.wash = 0; yield* st.wait(.35); O.pawTop = false; }
    function* moon() { yield* st.go(R(near - 60, near), WALK); yield* st.turn(1); yield* st.to('sit', .4, 6); O.gaze = 1; yield* st.wait(R(2, 4)); O.gaze = 0; st.flick = 1; yield* st.wait(.4); }
    const d = {
      poses: POSES, tail: [I.tail, I.eye], eye: I.eye, fast: [I.eye], size: 1.04, box: [-152, -150, 126, 66], fades: ['wash', 'gaze'], above: P => [P[9] + 16, P[10] - 22],
      layout() {
        left = -st.VW + 74; slots = [left + 8, lerp(left, near, .36), lerp(left, near, .7)].map(x => x - 4); if (slots[1] - slots[0] < 34) slots.splice(1, 1);
        if (things.length !== slots.length) things = slots.map((x, i) => ({ x, i, w: 0, rot: 0, dy: 0, a: 1 })); else things.forEach((q, i) => { if (!q.fall) q.x = slots[i]; });
        cushion = st.sprite(-164, Y - 16, 146, 22, g => { shape(g, `M-158 ${Y - 1}C-166 ${Y - 12}-150 ${Y - 13}-92 ${Y - 11}C-34 ${Y - 13}-20 ${Y - 12}-26 ${Y - 1}C-40 ${Y + 2}-146 ${Y + 2}-158 ${Y - 1}Z`, grad(g, 0, Y - 14, 0, Y + 2, '#A65A74', '#5E2C43')); line(g, 1.200, 'rgba(255,210,220,.35)', -152, Y - 8, -92, Y - 12, -32, Y - 8); });
      },
      back(b) {
        const top = -st.VH + 14, x0 = -206, r = seeded(9);
        /* the night outside */
        b.fillStyle = grad(b, 0, top, 0, Y, '#0B1530', '#16274A', '#2B3C61'); b.fillRect(x0, top, 230, Y - top);
        const mx = -118, my = max(top + 74, -262); blob(b, mx, my, 74, 74, glow(b, mx, my, 14, 74, 'rgba(190,210,245,.42)', 'rgba(190,210,245,.1)', 'rgba(190,210,245,0)')); blob(b, mx, my, 19, 19, '#EFEBDA'); blob(b, mx - 5, my - 4, 4.500, 4, 'rgba(180,176,160,.5)'); blob(b, mx + 6, my + 5, 3.400, 3, 'rgba(180,176,160,.45)'); blob(b, mx + 5, my - 8, 2.200, 2, 'rgba(180,176,160,.4)');
        for (let i = 0; i < 34; i++) blob(b, x0 + r() * 220, top + r() * (Y - top) * .62, .4 + r() * .7, .4 + r() * .7, `rgba(225,232,255,${.25 + r() * .5})`);
        for (let x = x0, i = 0; x < 20; i++) { const w = 26 + r() * 26, h = 26 + r() * 44, y = Y - h; b.fillStyle = i % 2 ? '#0D1730' : '#111D39'; b.fillRect(x, y, w + 1, h); if (r() < .6) shape(b, `M${x - 3} ${y}L${x + w / 2} ${y - 15}L${x + w + 3} ${y}Z`, '#0A1228'); for (let k = 0; k < 5; k++) if (r() < .42) { b.fillStyle = `rgba(255,206,122,${.35 + r() * .4})`; b.fillRect(x + 5 + r() * (w - 13), y + 7 + r() * (h - 18), 3.600, 5); } x += w; }
        /* frame and curtain */
        const wood = ['#6B4A35', '#4A3122']; for (const [x, w] of [[x0 - 9, 12], [-84, 6]]) { b.fillStyle = grad(b, x, 0, x + w, 0, ...wood); b.fillRect(x, top, w, Y - top); line(b, 1, 'rgba(190,205,235,.25)', x + w, top, x + w, Y); } b.fillStyle = '#4A3122'; b.fillRect(x0, Y - 128, 230, 5); 
        const c = new Path2D(`M22 ${top}L-46 ${top}C-40 ${top + 90}-52 ${Y - 120}-34 ${Y - 70}C-26 ${Y - 40}-30 ${Y - 18}-34 ${Y - 4}L22 ${Y - 4}Z`); shape(b, c, grad(b, -50, 0, 14, 0, '#6E4A63', '#442B42', '#5C3D55', '#2E1B2E')); b.save(); b.clip(c); for (let i = 0; i < 7; i++) line(b, 3 + r() * 4, i % 2 ? 'rgba(20,8,20,.3)' : 'rgba(220,170,200,.1)', -40 + i * 9, top, -44 + i * 10, Y - 110, -22 + i * 7, Y - 60, -28 + i * 8, Y); b.restore();
        melt(b, st, ['y', top, top + 120]);
        /* the sill */
        const sx = -st.VW + 24; plank(b, sx, Y - 1, -sx + 30, 9, ['#A5795A', '#7A543B'], 4, 40); plank(b, sx + 6, Y + 8, -sx + 24, 13, ['#5B3C2A', '#2C1B12'], 6, 40); line(b, 1.200, 'rgba(200,215,240,.45)', sx + 1, Y - .8, 20, Y - .8);
        b.fillStyle = grad(b, 0, Y + 21, 0, 10, '#1C1411', '#0B0807', '#000'); b.fillRect(-216, Y + 21, 240, 90); melt(b, st, ['x', sx - 1, sx + 40]);
      },
      where: s => ({ x: s, y: Y, a: 0 }),
      rest() { st.free = bed; O.sleepy = O.tailFront = true; st.setPose(POSES.sleep); },
      still() { st.free = null; st.s = near - 20; O.tailFront = O.sleepy = false; st.goal = POSES.sit; },
      tick(e) {
        for (const q of things) {
          q.w = max(0, q.w - e * .5); if (q.fall) { q.vy += 620 * e; q.dy += q.vy * e; q.x += q.vx * e; q.rot += q.vr * e; if (q.dy > 160) { q.gone = (q.gone || 0) + e; if (q.gone > 24) Object.assign(q, { fall: 0, gone: 0, dy: 0, rot: 0, x: slots[q.i], a: 0 }); } } else q.a = min(1, q.a + e * .8);
        }
      },
      move(p, br) {
        const T = I.tail, t = st.t, w = st.w; if (O.sleepy) { p[4] -= br * 1.600; p[5] += br * .7; p[1] -= br * .8; p[10] -= br * .4; return; }
        gait(p, w('run'), w('walk'), st.wave, { wx: [20, 23, -20, -16], step: 12, wlift: 6 }); p[5] += br * .5; p[7] -= br * .6; p[10] -= br * .9;
        for (let i = 1; i < 6; i++) { const u = i / 5, j = T + i * 2; p[j] += sin(t * 1.600 - u * 2.600) * 6 * u + sin(st.flick * 16 - u * 3) * st.flick * 9 * u; p[j + 1] += sin(t * 1.300 - u * 2) * 2 * u; }
        const s = w('wash'), z = w('gaze'); if (s > .01) { const q = t * 7; p[12] = lerp(p[12], p[9] + 10, s); p[13] = lerp(p[13], p[10] + 9 + sin(q) * 4, s); p[I.eye] *= 1 - s; p[11] += (.16 + sin(q) * .07) * s; p[9] += 1.500 * s; } if (z > .01) { p[11] -= .22 * z; }
        p[I.ear] += clamp(st.drag[0] * .012, -.3, .3);
      },
      scene(c) {
        cushion(c); const it = f => { for (const q of things) if (!!q.fall === f && q.dy < 170) { c.save(); c.globalAlpha = q.a; c.translate(q.x, Y + q.dy); c.rotate(q.rot + sin(st.t * 38) * q.w); THINGS[q.i](c); c.restore(); } };
        it(false); st.body(c, g => quad(g, st.live(), O, LOOK)); it(true);
      },
      *play() {
        if (O.sleepy) { for (let i = 0; i < 2; i++) { yield* st.during(.35, (u, q) => { O.twitch = sin(q * PI); }); O.twitch = 0; yield* st.wait(.3); } const p = POSES.sleep.slice(); p[I.eye] = .5; p[10] -= 3; yield* st.to(p, 1.200, 3); O.tailFront = false; yield* st.to('crouch', .5, 4); O.sleepy = false; yield* yawn(); yield* st.to('crouch', .4, 6); }
        if (st.free) yield* down(); yield* push(things[things.length - 1]);
        for (;;) {
          const up = things.filter(q => !q.fall && q.a > .9), r = Math.random();
          if (r < .5 && up.length) yield* push(pick(up)); else if (r < .68) yield* wash(R(2, 3.500)); else if (r < .84) yield* moon();
          else { yield* st.go(R(left, near), pick([WALK, TROT])); yield* yawn(); yield* st.to('stand', .4, 6); }
        }
      },
      *bed() {
        O.pawTop = false; O.mouth = 0; O.look = 0;
        if (!st.free) { yield* st.go(near, TROT); yield* st.turn(1); yield* st.leap(d.where(near), bed, { crouch: 'crouch', pose: 'stand', land: 'crouch', sec: .42, up: 24 }); } else st.free = bed;
        yield* st.turn(1); if (!O.sleepy) { yield* yawn(); yield* st.to('crouch', .5, 5); } const p = POSES.sleep.slice(); p[I.eye] = .45; O.sleepy = true; yield* st.to(p, .5, 3); O.tailFront = true; yield* st.wait(1.200); yield* st.to('sleep', 2, 3); st.setPose(POSES.sleep); st.t = 0;
      }
    };
    return d;
  });
})();
