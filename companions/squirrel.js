/* Focus companion: Squirrel, in a tree hollow. Needs kit.js. */
(function () {
  'use strict';
  const { TAU, sin, cos, min, max, abs, hypot, atan2, exp, PI, lerp, clamp, ease, R, pick, seeded, spline, tube, at, HAIR, hairs, pose, I, quad, tailLine, gait } = Companion.kit;
  const FUR = ['#7E3412', '#A64A1B', '#C9652A', '#E58A46', '#F6B273'], CREAM = '#F7E3C6';
  const POSES = {
    sleep: pose({ hip: [-19, -21, 20], mid: [-3, -23, 20], chest: [12, -16, 14], head: [25, -13.5, .2], f1: [31, -1.5], f2: [35, -1.5], b1: [-3, 0], b2: [2, 0], tail: [[-34, -9], [-47, -25], [-34, -47], [-4, -53], [27, -42], [46, -17]], eye: 0, ear: -.35 }),
    crouch: pose({ hip: [-14, -17, 15.5], mid: [0, -18, 14], chest: [12, -16, 11.5], head: [25, -26, .06], f1: [17, 0], f2: [21, 0], b1: [-10, 0], b2: [-6, 0], tail: [[-26, -14], [-40, -20], [-47, -36], [-41, -53], [-47, -66], [-58, -70]] }),
    stretch: pose({ hip: [-15, -23, 15], mid: [2, -17, 12.5], chest: [17, -10, 11], head: [31, -15, -.35], f1: [32, 0], f2: [37, 0], b1: [-17, 0], b2: [-13, 0], tail: [[-26, -25], [-38, -36], [-44, -51], [-40, -67], [-46, -79], [-57, -82]], eye: 0, ear: -.5 }),
    alert: pose({ hip: [-10, -16.5, 15.5], mid: [-3, -25, 13.5], chest: [6, -33, 11], head: [15, -46, -.05], f1: [15, -27], f2: [18, -29], b1: [-3, 0], b2: [2, 0], tail: [[-23, -11], [-35, -21], [-40, -39], [-34, -56], [-40, -71], [-52, -76]], ear: .12 }),
    sit: pose({ hip: [-8, -16, 16], mid: [-5, -25, 14.5], chest: [1, -35, 11.5], head: [10, -47, .16], f1: [17, -34.5], f2: [19, -36], b1: [1, 0], b2: [6, 0], tail: [[-21, -8], [-33, -17], [-36, -37], [-29, -56], [-35, -73], [-48, -77]] }),
    dig: pose({ hip: [-13, -21, 15.5], mid: [2, -18, 13], chest: [14, -14, 11], head: [28, -12, .62], f1: [27, 0], f2: [31, 0], b1: [-13, 0], b2: [-9, 0], tail: [[-25, -21], [-38, -29], [-46, -43], [-43, -59], [-51, -71], [-62, -74]], ear: -.15 }),
    crawl: pose({ hip: [-15, -14.5, 14.5], mid: [1, -15, 12], chest: [15, -13, 10.5], head: [30, -17, .18], f1: [18, 0], f2: [22, 0], b1: [-14, 0], b2: [-10, 0], tail: [[-28, -13], [-42, -14], [-55, -21], [-66, -31], [-77, -35], [-88, -31]] }),
    run: pose({ hip: [-15, -18, 14.5], mid: [1, -20, 12], chest: [15, -18, 10.5], head: [30, -25, .03], f1: [18, 0], f2: [22, 0], b1: [-14, 0], b2: [-10, 0], tail: [[-28, -19], [-42, -24], [-55, -31], [-67, -33], [-79, -28], [-89, -20]], ear: -.4 })
  };
  function head(g, P, o) {
    const e = P[I.eye], ear = P[I.ear] + (o.earTwitch || 0);
    g.save(); g.translate(P[9], P[10]); g.rotate(P[11]);
    const drawEar = (x, y, far) => {
      g.save(); g.translate(x, y); g.rotate(ear + (far ? .22 : -.12)); 
      g.fillStyle = far ? '#7E3412' : '#B4541F'; g.beginPath(); g.moveTo(-4.6, 2); g.bezierCurveTo(-6.4, -5, -4, -10, -.6, -13); g.bezierCurveTo(2.6, -9.500, 5, -4, 4, 2.500); g.closePath(); g.fill();
      if (!far) { g.fillStyle = '#E9A583'; g.beginPath(); g.moveTo(-1.8, 1); g.bezierCurveTo(-3, -4, -1.6, -7.500, 0, -9.500); g.bezierCurveTo(2, -6.500, 3, -3, 2.400, 1); g.closePath(); g.fill(); }
      g.strokeStyle = far ? '#6A2C10' : '#8E3E17'; g.lineWidth = 1.1; g.beginPath(); for (const q of [-2.6, -.8, 1]) { g.moveTo(-.5 + q * .5, -10.500); g.quadraticCurveTo(-.8 + q * .6, -15, -1.400 + q, -18 + abs(q)); } g.stroke(); g.restore();
    };
    drawEar(3.6, -9.6, true);
    const f = new Path2D('M-11.500 4C-14-5.500-7-12.800 2-12.400C8-12 11.500-7.800 13.800-3.200C16.500-1.400 18.600 .8 18.200 3.400C17.700 6.800 13 8.800 8 10C0 12.400-9.500 12-11.500 4Z');
    const gr = g.createLinearGradient(0, -13, 2, 11); gr.addColorStop(0, '#E58A46'); gr.addColorStop(.5, '#CB682C'); gr.addColorStop(1, '#A64A1B'); g.fillStyle = gr; g.fill(f);
    g.save(); g.clip(f);
    g.fillStyle = CREAM; g.beginPath(); g.moveTo(19.500, 3.400); g.bezierCurveTo(14, 1.6, 10, 2.4, 6, 5); g.bezierCurveTo(2, 7.5, -4, 8, -8, 14); g.lineTo(20, 14); g.closePath(); g.fill();
    g.fillStyle = 'rgba(240,140,90,.35)'; g.beginPath(); g.ellipse(4.500, 4.600, 4.2, 2.8, -.3, 0, TAU); g.fill();
    const pa = new Path2D(), pb = new Path2D(); for (let i = 0; i < 46; i++) { const h = HAIR[i], x = -11 + h.u * 21, y = h.v * 11; if (hypot(x - 7, y + 2) < 5.500 || y > 5 - x * .25) continue; const p = i & 1 ? pa : pb; p.moveTo(x + 2, y); p.quadraticCurveTo(x, y - .8, x - 2.6 * h.l, y + 1.2 + h.j); }
    g.lineWidth = .9; g.strokeStyle = 'rgba(248,190,130,.5)'; g.stroke(pa); g.strokeStyle = 'rgba(126,52,18,.42)'; g.stroke(pb);
    g.restore();
    drawEar(-3.4, -8.6, false);
    /* eye */
    if (e > .12) {
      g.fillStyle = '#F9D9B0'; g.beginPath(); g.ellipse(7.2, -2.3, 4.5, 4.4 * (.35 + .65 * e), 0, 0, TAU); g.fill();
      g.fillStyle = '#1B0D08'; g.beginPath(); g.ellipse(7.4, -2.2, 3.5, 3.6 * e, 0, 0, TAU); g.fill();
      if (e > .5) { g.fillStyle = '#fff'; g.beginPath(); g.arc(8.500, -3.500, 1.15, 0, TAU); g.fill(); g.globalAlpha *= .5; g.beginPath(); g.arc(6.300, -.9, .6, 0, TAU); g.fill(); g.globalAlpha *= 2; }
    } else { g.strokeStyle = '#4A1C09'; g.lineWidth = 1.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(3.600, -2.200); g.quadraticCurveTo(7.200, 1.300, 10.700, -1.700); g.stroke(); }
    g.fillStyle = '#4A2018'; g.beginPath(); g.ellipse(17.300, 1.500, 1.900, 1.500, .5, 0, TAU); g.fill();
    g.strokeStyle = '#7A4028'; g.lineWidth = .9; g.beginPath(); g.moveTo(16.400, 3.600); g.quadraticCurveTo(14.600, 6.200 + (o.mouth || 0), 11.800, 5.500); g.stroke();
    if (o.mouth > 1) { g.fillStyle = '#7A2E28'; g.beginPath(); g.ellipse(14.200, 6.400, 2.300, min(3.400, o.mouth), .3, 0, TAU); g.fill(); }
    g.strokeStyle = 'rgba(255,240,220,.42)'; g.lineWidth = .5; g.beginPath(); for (const a of [-.2, .12, .42]) { g.moveTo(14, 4); g.quadraticCurveTo(19, 4 + a * 6, 25, 4 + a * 17); } g.stroke();
    if (o.carry === 'mouth') { g.save(); g.translate(18, 6.500); g.rotate(1.25); peanut(g, 1); g.restore(); }
    g.restore();
  }
  function peanut(g, z) {
    g.save(); g.scale(z, z); const p = new Path2D('M-8.500 0C-8.500-4.800-4-5.400-1.200-3.500C.4-2.500 1.500-3 3-3.900C6.500-5.600 9.500-3.400 9.300 .4C9 4.600 5 5.300 2.300 3.700C.8 2.900-.2 3.100-1.600 3.900C-5 5.500-8.500 4-8.500 0Z');
    const q = g.createLinearGradient(0, -5, 0, 5); q.addColorStop(0, '#F3CE8E'); q.addColorStop(1, '#B27D3E'); g.fillStyle = q; g.fill(p);
    g.save(); g.clip(p); g.strokeStyle = 'rgba(120,74,28,.55)'; g.lineWidth = .6; g.beginPath(); for (const y of [-2.600, 0, 2.600]) { g.moveTo(-9, y); g.quadraticCurveTo(0, y * .3, 10, y); } for (const x of [-6, -3.500, 3, 5.500, 7.500]) { g.moveTo(x, -5); g.lineTo(x + .5, 5); } g.stroke(); g.restore(); g.restore();
  }
  function tail(g, P) {
    const s = tailLine(P, [5.5, 9.5, 12.5, 13.5, 11, 5]); g.fillStyle = FUR[0]; tube(g, s, .84); g.fill(); g.fillStyle = FUR[1]; tube(g, s, .55, .2); g.fill();
    hairs(g, s, 0, 330, .15, 1.500, (v, u) => abs(v) > .84 ? (v > 0 ? '#F9C68E' : '#8E3E17') : v > .4 ? FUR[3] : v > -.1 ? FUR[2] : v > -.5 ? FUR[1] : FUR[0], [.6, 1.1]);
    hairs(g, s, 40, 110, .13, .8, v => v > .1 ? 'rgba(255,214,164,.6)' : null, [.6, 1.0]);
  }
  const LOOK = { fur: FUR, belly: CREAM, head, tail, paw: '#D9803F', farPaw: FUR[0], thigh: ['#E08440', '#CF6C2F', '#BE5A24'],
    food(g, P, o) { g.save(); g.translate(P[12] + 3.500, P[13] - 2.500); g.rotate(-.9); peanut(g, o.left ?? 1); g.restore(); } };

  /* ---------- the tree ---------- */
  const HOL = { x: -84, y: -146, rx: 61, ry: 44, floor: -108 };
  const hollow = (g, k = 1, dx = 0, dy = 0) => { const { x, y, rx, ry } = HOL, a = rx * k, b = ry * k; g.moveTo(x - a + dx, y + dy + b * .1); g.bezierCurveTo(x - a * 1.02 + dx, y - b * .7 + dy, x - a * .5 + dx, y - b * 1.06 + dy, x + a * .06 + dx, y - b + dy); g.bezierCurveTo(x + a * .62 + dx, y - b * .96 + dy, x + a * 1.03 + dx, y - b * .5 + dy, x + a + dx, y + b * .12 + dy); g.bezierCurveTo(x + a * .96 + dx, y + b * .78 + dy, x + a * .5 + dx, y + b * 1.02 + dy, x - a * .04 + dx, y + b + dy); g.bezierCurveTo(x - a * .6 + dx, y + b * 1.02 + dy, x - a * .98 + dx, y + b * .72 + dy, x - a + dx, y + b * .1 + dy); g.closePath(); };
  const edge = y => -166 + 5 * sin(y / 47) + 2.500 * sin(y / 19) - max(0, y + 74) ** 1.5 * .055;
  const LEAF = new Path2D('M0 0C-3-2-3-5-6-5C-9-5-8-9-6-10C-10-11-10-15-7-16C-9-19-6-22-4-21C-4-25-1-27 0-28C1-27 4-25 4-21C6-22 9-19 7-16C10-15 10-11 6-10C8-9 9-5 6-5C3-5 3-2 0 0Z');
  function leaf(g, x, y, a, z, c0, c1) {
    g.save(); g.translate(x, y); g.rotate(a); g.scale(z, z); const q = g.createLinearGradient(-8, -20, 8, 0); q.addColorStop(0, c0); q.addColorStop(1, c1); g.fillStyle = q; g.fill(LEAF);
    g.strokeStyle = 'rgba(255,225,170,.3)'; g.lineWidth = .8; g.beginPath(); g.moveTo(0, 4); g.lineTo(0, -24); for (const k of [-7, -13, -18]) { g.moveTo(0, k); g.lineTo(-5, k - 3); g.moveTo(0, k); g.lineTo(5, k - 3); } g.stroke(); g.restore();
  }
  const TONES = [['#C98A3A', '#7A4517'], ['#B5622A', '#5F2A10'], ['#8E8A3C', '#454A1C'], ['#D6A04C', '#8A5520']];
  function clump(g, seed, n, w) { const r = seeded(seed); for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1, t = TONES[r() * 4 | 0]; leaf(g, u * w + (r() - .5) * 4, 3 - (1 - u * u) * 2 * r(), u * 1.25 + (r() - .5) * .5, .5 + r() * .22, t[0], t[1]); } }
  function trunk(g, top) {
    const r = seeded(21); g.save(); g.beginPath(); g.moveTo(edge(top), top); for (let y = top; y <= 24; y += 6) g.lineTo(edge(y), y); g.lineTo(30, 24); g.lineTo(30, top); g.closePath();
    const q = g.createLinearGradient(-175, 0, 20, 0); q.addColorStop(0, '#4A3527'); q.addColorStop(.12, '#36261B'); q.addColorStop(.6, '#251911'); q.addColorStop(1, '#150D08'); g.fillStyle = q; g.fill(); g.clip();
    /* bark runs down the trunk and bends around the hollow */
    const bend = (x, y) => { const dx = x - HOL.x, dy = (y - HOL.y) / (HOL.ry + 16), f = exp(-dy * dy * 1.1) , s = dx < 0 ? -1 : 1; return HOL.x + s * lerp(abs(dx), HOL.rx + 14 + abs(dx) * .3, f); };
    for (let i = 0; i < 120; i++) {
      const x0 = -172 + r() * 200, y0 = top + r() * (30 - top), len = 24 + r() * 80, w = .7 + r() * 2.600, d = r() < .56, ph = r() * 9; g.beginPath();
      for (let y = y0; y <= y0 + len; y += 5) { const x = bend(x0 + sin(y / 15 + ph) * 2.200, y); y === y0 ? g.moveTo(x, y) : g.lineTo(x, y); }
      g.strokeStyle = d ? `rgba(10,6,4,${.35 + r() * .4})` : `rgba(${150 + r() * 30 | 0},${108 + r() * 16 | 0},76,${.09 + r() * .22})`; g.lineWidth = w; g.lineCap = 'round'; g.stroke();
    }
    /* cool light on the outer edge */
    for (const [w, a] of [[9, .07], [4.500, .13], [1.500, .4]]) { g.beginPath(); for (let y = top; y <= 24; y += 6) y === top ? g.moveTo(edge(y) + .5, y) : g.lineTo(edge(y) + .5, y); g.strokeStyle = `rgba(158,180,214,${a})`; g.lineWidth = w; g.stroke(); }
    /* the rolled lip of the hollow */
    for (const [k, c] of [[1.27, 'rgba(12,7,4,.55)'], [1.22, '#3C2A1D'], [1.15, '#53392A'], [1.08, '#6B4A33'], [1.03, '#3A2518']]) { g.beginPath(); hollow(g, k); g.fillStyle = c; g.fill(); }
    g.lineWidth = 1; for (let i = 0; i < 70; i++) { const a = r() * TAU, k0 = 1.04 + r() * .06, k1 = k0 + .05 + r() * .1; g.strokeStyle = r() < .5 ? 'rgba(20,11,6,.5)' : 'rgba(196,148,104,.3)'; g.beginPath(); for (let j = 0; j <= 6; j++) { const b = a + j * .05, k = lerp(k0, k1, j / 6 * .5); g.lineTo(HOL.x + cos(b) * HOL.rx * k, HOL.y + sin(b) * HOL.ry * k); } g.stroke(); }
    g.beginPath(); hollow(g, 1); const h = g.createRadialGradient(HOL.x + 4, HOL.y + 26, 6, HOL.x, HOL.y + 4, 66); h.addColorStop(0, '#5A3318'); h.addColorStop(.55, '#2C170A'); h.addColorStop(1, '#0C0603'); g.fillStyle = h; g.fill();
    g.save(); g.clip(); for (const [x, y, a] of [[-132, -106, .5], [-123, -103, -.4], [-116, -108, .2]]) { g.save(); g.translate(x, y); g.rotate(a); peanut(g, .95); g.restore(); } g.restore();
    g.restore();
  }
  function bedding(g) { g.save(); g.beginPath(); hollow(g, 1); g.clip(); const r = seeded(5); for (let i = 0; i < 17; i++) { const u = i / 16 * 2 - 1, t = TONES[r() * 4 | 0]; leaf(g, HOL.x + u * 58, HOL.y + HOL.ry * (1.06 - .42 * u * u) + 4, (r() - .5) * 2.400, .42 + r() * .16, t[0], t[1]); } g.restore(); }

  const pick2 = (r, a) => a[r() * a.length | 0];
  const RUN = { stride: 54, kind: 'run', pose: 'run', rest: 'crouch' }, CREEP = { stride: 27, kind: 'walk', pose: 'crawl', rest: 'crouch', v: 44 };
  Companion('squirrel', { name: 'Squirrel', v: 2 }, st => {
    const O = st.O; let path, len, spots, bits, bed, clip = 1;
    const nest = { x: HOL.x + 2, y: HOL.floor, a: 0 };
    const paw = function* (sec) { st.goal = POSES.dig; st.k = 9; O.dig = 1; yield* st.during(sec, () => { if (Math.random() < st.dt * 9) st.crumb('#8A5520', 30, -3); }); O.dig = 0; };
    function* scurry(target, slow) {
      target = clamp(target, 26, len - 40);
      while (abs(target - st.s) > 1) {
        const d = target > st.s ? 1 : -1, hop = slow ? 1e9 : R(55, 120), stop = abs(target - st.s) < hop * 1.35 ? target : st.s + d * hop;
        yield* st.go(stop, slow ? CREEP : { ...RUN, v: R(165, 210) });
        if (stop !== target) { st.flick = 1; yield* st.to(pick(['crouch', 'crouch', 'alert']), R(.2, .6), 10); }
      }
    }
    const HOME = () => path.find(q => q[0] > -203)[2];
    function* out() { const h = d.where(HOME()); yield* st.turn(-1); O.tailFront = false; yield* st.leap(nest, h, { crouch: 'crouch', pose: 'run', land: 'crouch', sec: .46, up: 18, each: u => { clip = lerp(1, 3.200, ease(u)); } }); st.s = HOME(); st.free = null; clip = 0; yield* st.wait(.25); }
    function* home() { yield* scurry(HOME()); yield* st.turn(1); clip = 3.200; yield* st.leap(d.where(st.s), nest, { crouch: 'crouch', pose: 'run', land: 'crouch', sec: .46, up: 22, each: u => { clip = lerp(3.200, 1, ease(u)); } }); clip = 1; yield* st.wait(.3); }
    /* caught in mid-air by the timer: finish the trip home */
    function* back() { const a = { ...st.free }, c = clip, n = hypot(a.x - nest.x, a.y - nest.y); if (n > 1) yield* st.during(max(.12, n / 260), (u, q) => { const v = ease(min(1, q)); st.free = { x: lerp(a.x, nest.x, v), y: lerp(a.y, nest.y, v) - 50 * v * (1 - v) * min(1, n / 60), a: lerp(a.a, 0, v) }; clip = lerp(c, 1, v); }); st.free = nest; clip = 1; }
    const stand = (sp, n) => sp.s - n * 27;
    function* reach(sp) { let n = sp.s > st.s ? 1 : -1; if (stand(sp, n) < 27) n = -1; yield* scurry(stand(sp, n)); yield* st.turn(n); }
    function* look(n = 2) { for (let i = 0; i < n; i++) { yield* st.to('alert', R(.5, .9), 8); if (Math.random() < .6) yield* st.turn(-st.dir); if (Math.random() < .5) st.flick = 1; } yield* st.wait(.25); }
    function* fetchNut() { yield* home(); yield* st.turn(-1); yield* paw(.7); O.carry = 'mouth'; yield* st.to('alert', .6); yield* out(); }
    function* hide(sp) { yield* reach(sp); yield* paw(1); O.carry = null; sp.nut = true; yield* st.wait(.15); yield* paw(.6); yield* look(2); }
    function* search(sp) {
      yield* reach(sp); yield* st.to('dig', .4); yield* paw(1.100);
      if (sp.nut) { sp.nut = false; O.carry = 'mouth'; st.say('!', 1.100); yield* st.to('alert', .7, 11); yield* eat(); return true; }
      yield* st.to('alert', .35, 9); st.say('?', 1.900); yield* wash('scratch', 1.500); return false;
    }
    function* wash(kind, sec) { st.goal = POSES.sit; st.k = 8; O.pawTop = true; O[kind] = 1; yield* st.wait(sec); O[kind] = 0; yield* st.wait(.3); O.pawTop = false; }
    function* eat() { if (!O.carry) return; if (d.where(st.s).a < -.5) yield* scurry(R(60, len * .35)); yield* st.to('sit', .4, 8); O.carry = 'paws'; O.left = 1; O.nib = 1; yield* st.during(R(4, 6.500), (u, q) => { O.left = 1 - .75 * q; O.nib = (u % 1.7) < 1.250; if (O.nib && Math.random() < st.dt * 5) st.crumb('#E2B878', 19, -40); }); O.nib = 0; O.carry = null; O.left = 1; yield* st.to('sit', .5); yield* wash('groom', 1.600); }
    function* climb() { yield* scurry(len - R(42, 70)); st.flick = 1; yield* st.to('crouch', R(.6, 1.200)); yield* st.turn(-1); yield* st.to('crawl', R(.6, 1.300), 6); yield* scurry(HOME() - R(10, 50), Math.random() < .5); }
    const full = () => spots.filter(q => q.nut), empty = () => spots.filter(q => !q.nut);
    const clumps = c => spots.forEach((q, i) => { if (q.nut) { c.save(); c.translate(q.x + 7, q.y - 9); c.rotate(-.9); peanut(c, .95); c.restore(); } bits[i](c); });
    const d = {
      poses: POSES, tail: [I.tail, I.eye], eye: I.eye, fast: [I.eye], size: .92, box: [-150, -196, 134, 96], fades: ['dig', 'nib', 'groom', 'scratch'], above: P => [P[9] + 14, P[10] - 24],
      layout() {
        const tip = -st.VW + 40, by = d.by = x => -72 - 9 * sin((x + 170) / (tip + 170) * 2.500) - (x + 170) / (tip + 170) * 6; d.tip = tip;
        /* where feet can go: along the branch, round the corner, up the trunk */
        path = []; const add = (x, y) => { const q = path[path.length - 1]; path.push([x, y, q ? q[2] + hypot(x - q[0], y - q[1]) : 0]); };
        for (let x = tip + 8; x < -206; x += 4) add(x, by(x));
        const a = [-206, by(-206)], c = [edge(-112), -112]; for (let i = 0; i <= 12; i++) { const u = i / 12; add(lerp(lerp(a[0], -172, u), lerp(-172, c[0], u), u), lerp(lerp(a[1], a[1] - 1, u), lerp(a[1] - 1, c[1], u), u)); }
        for (let y = -118; y > -st.VH + 60; y -= 4) add(edge(y), y);
        len = path[path.length - 1][2]; const span = -215 - tip, old = spots;
        spots = [.08, .43, .78].map((f, i) => { const x = tip + 14 + span * f; return { s: path.find(q => q[0] >= x)[2], x, y: by(x), nut: old ? old[i].nut : false }; });
        bits = spots.map((q, i) => st.sprite(q.x - 32, q.y - 31, 64, 40, x => { x.translate(q.x, q.y + 1); clump(x, 11 + i * 7, i === 1 ? 7 : 6, 12); })); bed = st.sprite(-159, -150, 150, 70, bedding); st.s = min(st.s, len - 60);
      },
      back(b) { const tip = d.tip, by = d.by, VW = st.VW, VH = st.VH;
      const r = seeded(3), pts = []; for (let i = 0; i <= 9; i++) { const u = i / 9, x = lerp(-150, tip, u), R0 = lerp(12, 2.300, u ** .8) + (i ? 0 : 5); pts.push([x, by(x) + R0, R0]); }
      const sp = spline(pts, 60);
      /* twigs */
      const twig = (x, dx, dy, w) => { const y = by(x) + 8; b.strokeStyle = '#3A291D'; b.lineWidth = w; b.lineCap = 'round'; b.beginPath(); b.moveTo(x, y); b.quadraticCurveTo(x + dx * .5, y + dy * .2, x + dx, y + dy); b.stroke(); return [x + dx, y + dy]; };
      const w1 = twig(lerp(-170, tip, .38), -26, 25, 3), w2 = twig(lerp(-170, tip, .76), -20, 22, 2.300);
      leaf(b, w1[0], w1[1], -2.3, .62, '#8E8A3C', '#3C4119'); leaf(b, w1[0] + 3, w1[1] - 1, 2.9, .66, '#B5622A', '#5F2A10'); leaf(b, w2[0], w2[1], -2.7, .56, '#C98A3A', '#6A3B12');
      leaf(b, tip + 3, by(tip) + 1, -1.2, .7, '#8E8A3C', '#454A1C'); leaf(b, tip + 5, by(tip) + 4, -2.1, .62, '#C98A3A', '#7A4517');
      const q = b.createLinearGradient(0, -92, 0, -48); q.addColorStop(0, '#59402F'); q.addColorStop(.5, '#38271B'); q.addColorStop(1, '#130B07'); b.fillStyle = q; tube(b, sp); b.fill(); b.save(); b.clip();
      for (let i = 0; i < 80; i++) { const u = r(), a = at(sp, u), c = at(sp, u + .05 + r() * .07), v = r() * 1.8 - .9; b.beginPath(); b.moveTo(a[0] + a[3] * a[2] * v, a[1] + a[4] * a[2] * v); b.lineTo(c[0] + c[3] * c[2] * v, c[1] + c[4] * c[2] * v); b.strokeStyle = r() < .55 ? 'rgba(12,7,4,.5)' : 'rgba(176,130,92,.26)'; b.lineWidth = .6 + r() * 1.200; b.stroke(); }
      b.restore(); trunk(b, -VH + 10);
      b.save(); b.strokeStyle = 'rgba(158,180,214,.42)'; b.lineWidth = 1.300; b.beginPath(); for (let x = -176; x >= tip; x -= 5) b.lineTo(x, by(x) + .6); b.stroke();
      /* moss where the branch meets the trunk */
      for (let i = 0; i < 90; i++) { const x = -204 + r() * 44, y = by(max(-206, x)) + 1 + r() * 7 - max(0, x + 178) * .55; b.strokeStyle = pick2(r, ['#4E5A26', '#6C7A34', '#38431B', '#7F8C42']); b.lineWidth = 1.200; b.beginPath(); b.moveTo(x, y); b.lineTo(x + (r() - .5) * 3, y - 3 - r() * 3.500); b.stroke(); } b.restore();
      /* melt into the black at the top and bottom */
      b.globalCompositeOperation = 'destination-in'; const m = b.createLinearGradient(0, -VH + 10, 0, 10); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(.3, 'rgba(0,0,0,.75)'); m.addColorStop(.45, '#000'); m.addColorStop(.86, '#000'); m.addColorStop(1, 'rgba(0,0,0,.25)'); b.fillStyle = m; b.fillRect(-VW - 20, -VH - 20, VW + 60, VH + 60); b.globalCompositeOperation = 'source-over';
      },
      where(q) { q = clamp(q, 0, len); let a = 0, b = path.length - 1; while (b - a > 1) { const m = a + b >> 1; path[m][2] <= q ? a = m : b = m; } const u = (q - path[a][2]) / (path[b][2] - path[a][2] || 1), an = i => { const A = path[max(0, i - 4)], B = path[min(path.length - 1, i + 4)]; return atan2(B[1] - A[1], B[0] - A[0]); }; return { x: lerp(path[a][0], path[b][0], u), y: lerp(path[a][1], path[b][1], u), a: lerp(an(a), an(b), u) }; },
      rest() { st.free = nest; clip = 1; O.sleepy = O.tailFront = true; O.left = 1; st.setPose(POSES.sleep); },
      still() { st.free = null; clip = 0; st.s = len * .3; O.tailFront = false; O.carry = 'paws'; st.goal = POSES.sit; },
      /* small movements on top of the pose */
      move(p, br) {
        const T = I.tail, t = st.t, w = st.w, A = st.wave * TAU;
        if (O.sleepy) { p[4] -= br * 1.700; p[5] += br * .8; p[1] -= br; for (let i = 1; i < 5; i++) p[T + i * 2 + 1] -= br * (i < 4 ? 1.700 : .8); p[10] -= br * .5; O.earTwitch = (O.twitch || 0) * .3; return; }
        gait(p, w('run'), w('walk'), st.wave); p[5] += br * .5; p[7] -= br * .6; p[10] -= br * .9; O.earTwitch = clamp(st.drag[0] * .03, -.5, .4);
        for (let i = 1; i < 6; i++) { const u = i / 5, j = T + i * 2; p[j] += sin(t * 1.500 - u * 2.500) * 2.200 * u + sin(st.flick * 19 - u * 3) * st.flick * 9 * u; p[j + 1] += lerp(sin(t * 1.900 - u * 2) * 1.200, sin(A - u * 3.600) * 7, w('run')) * u; }
        const dig = w('dig'), nib = w('nib'), gr = w('groom'), sc = w('scratch');
        if (dig > .01) { const q = t * 26; p[12] += cos(q) * 4 * dig; p[13] -= max(0, sin(q)) * 6 * dig; p[14] -= cos(q) * 4 * dig; p[15] -= max(0, -sin(q)) * 6 * dig; p[10] += sin(q) * .8 * dig; }
        if (nib > .01) { p[10] += sin(t * 30) * .7 * nib; p[11] += sin(t * 30) * .03 * nib; p[13] += sin(t * 15) * .5 * nib; }
        if (gr > .01) { const q = t * 11; p[12] = lerp(p[12], p[9] + 11 + cos(q) * 2.500, gr); p[13] = lerp(p[13], p[10] + 3 + sin(q) * 5, gr); p[14] = lerp(p[14], p[12] + 2, gr); p[15] = lerp(p[15], p[13] - 1, gr); p[I.eye] *= 1 - gr; p[11] += (.12 + sin(q) * .05) * gr; }
        if (sc > .01) { p[12] = lerp(p[12], p[9] - 1 + cos(t * 24) * 2, sc); p[13] = lerp(p[13], p[10] - 6 + sin(t * 24) * 2, sc); p[11] -= .2 * sc; }
      },
      scene(c) {
        const inside = clip && clip < 1.500; if (!inside) bed(c); c.save(); if (clip) { c.beginPath(); hollow(c, clip); c.clip(); } st.body(c, q => quad(q, st.live(), O, LOOK)); c.restore(); clumps(c); if (inside) bed(c);
      },
      *play() {
        if (!O.sleepy) { if (!st.free) st.goal = POSES.crouch; } else {
          for (let i = 0; i < 2; i++) { yield* st.during(.3, (u, q) => { O.twitch = sin(q * PI) * 1.500; }); O.twitch = 0; yield* st.wait(.25); }
          const p = POSES.sleep.slice(); p[I.eye] = .55; p[I.head + 1] -= 3; yield* st.to(p, 1, 3); st.goal[I.eye] = 0; yield* st.wait(.25); st.goal[I.eye] = 1; yield* st.wait(.6);
          yield* st.to('crouch', .3, 5); O.tailFront = false; O.sleepy = false; yield* st.wait(.5);
          st.goal = POSES.stretch; st.k = 4; yield* st.during(1.500, (u, q) => { O.mouth = 3.400 * sin(clamp(q * 1.250 - .15, 0, 1) * PI); }); O.mouth = 0; yield* st.to('crouch', .4, 7);
        }
        if (st.free) { yield* back(); yield* st.turn(-1); yield* paw(.8); O.carry = 'mouth'; yield* st.to('alert', .7); yield* out(); }
        /* first round tells the joke: hide it, wander off, look in the wrong place */
        if (O.carry) { const a = pick(empty().length ? empty() : spots); yield* hide(a); yield* st.wait(.2); yield* search(pick(spots.filter(q => q !== a))); }
        for (;;) {
          const r = Math.random();
          if (O.carry) yield* (r < .5 && empty().length ? hide(pick(empty())) : eat());
          else if (r < .3 && full().length < 3) yield* fetchNut();
          else if (r < .58) { for (const q of spots.slice().sort(() => Math.random() - .5).slice(0, 2)) if (yield* search(q)) break; }
          else if (r < .8) yield* climb();
          else if (r < .9) { yield* scurry(R(40, len * .5), Math.random() < .5); yield* st.to('sit', .4); yield* wash('groom', R(1.400, 2.600)); }
          else { yield* scurry(R(40, len * .6), true); yield* look(2); }
        }
      },
      *bed() {
        O.pawTop = false; O.mouth = 0; O.left = 1; if (O.carry === 'paws') O.carry = 'mouth';
        if (!st.free) yield* home(); else yield* back();
        if (O.carry) { yield* st.turn(-1); yield* paw(.4); O.carry = null; } yield* st.turn(1);
        if (!O.sleepy) { st.goal = POSES.stretch; st.k = 4; yield* st.during(1.200, (u, q) => { O.mouth = 3.200 * sin(q * PI); }); O.mouth = 0; }
        const p = POSES.sleep.slice(); p[I.eye] = .5; yield* st.to(p, .5, 3); O.tailFront = O.sleepy = true; yield* st.wait(1); yield* st.to('sleep', 2.400, 3); st.setPose(POSES.sleep); st.t = 0;
      }
    };
    return d;
  });
})();
