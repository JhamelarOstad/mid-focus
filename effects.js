/* Black-screen effects. Made to sip power: 12 frames a second or fewer, one low-resolution canvas,
   few dim pixels, and only the small boxes that changed are redrawn. Nothing runs while hidden. */
(function () {
  'use strict';
  const R = (a, b) => a + Math.random() * (b - a);
  let cv, x, W, H, list = [], timer = 0, kind = 'none', last = 0, t = 0, sprite = null, dirty = [];

  function petalSprite(tone) {
    const c = document.createElement('canvas'); c.width = c.height = 72;
    const g = c.getContext('2d'), grad = g.createLinearGradient(0, 6, 0, 66);
    grad.addColorStop(0, tone ? '#FFC4D6' : '#F7AFC6'); grad.addColorStop(1, '#D9668F');
    g.translate(36, 34); g.scale(2, 2); g.fillStyle = grad;
    g.fill(new Path2D('M1 15C-5 11-8.500 3-7.500-4C-7-9-4-13-1.800-13.500L0-11 2-13C5-12 7.500-8 7.500-3C7.500 4 5 11 1 15Z'));
    return c;
  }
  function breathSprite() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 40, 128, 128, 128);
    gr.addColorStop(0, 'rgba(150,95,250,0)'); gr.addColorStop(.62, 'rgba(150,95,250,.34)'); gr.addColorStop(.8, 'rgba(150,95,250,.12)'); gr.addColorStop(1, 'rgba(150,95,250,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return c;
  }
  const area = () => Math.min(1.8, Math.max(.8, W * H / 330000));

  const FX = {
    snow: {
      fps: 12,
      make() { list = Array.from({ length: Math.round(26 * area()) }, () => ({ x: R(0, W), y: R(0, H), r: R(.8, 2.1), v: R(7, 17), w: R(4, 12), p: R(0, 6), a: R(.2, .5) })); },
      step(dt) {
        for (const f of list) {
          f.y += f.v * dt; if (f.y > H + 4) { f.y = -4; f.x = R(0, W); }
          const X = f.x + Math.sin(t * .35 + f.p) * f.w;
          x.globalAlpha = f.a; x.beginPath(); x.arc(X, f.y, f.r, 0, 7); x.fill(); mark(X, f.y, f.r + 1.5);
        }
      }
    },
    stars: {
      fps: 5,
      make() { list = Array.from({ length: Math.round(34 * area()) }, () => ({ x: R(0, W), y: R(0, H), r: R(.6, 1.5), p: R(0, 6.3), v: R(.25, .7), a: R(.2, .55) })); },
      step() {
        for (const s of list) { x.globalAlpha = s.a * (.55 + .45 * Math.sin(t * s.v + s.p)); x.beginPath(); x.arc(s.x, s.y, s.r, 0, 7); x.fill(); mark(s.x, s.y, s.r + 1.5); }
      }
    },
    blossom: {
      fps: 12,
      make() {
        sprite = [petalSprite(0), petalSprite(1)];
        const n = Math.round(9 * area());
        list = Array.from({ length: n }, (_, i) => ({ x: R(0, W), y: (i + R(.1, .9)) / n * H, s: R(.42, .72), v: R(9, 17), w: R(10, 26), p: R(0, 6), r: R(0, 6), q: R(-.22, .22), a: R(.2, .36), k: i % 2 }));
      },
      step(dt) {
        for (const f of list) {
          f.y += f.v * dt; f.r += f.q * dt; if (f.y > H + 30) { f.y = -30; f.x = R(0, W); }
          const X = f.x + Math.sin(t * .3 + f.p) * f.w, z = 72 * f.s;
          x.save(); x.translate(X, f.y); x.rotate(f.r); x.scale(.72 + .28 * Math.sin(t * .4 + f.p), 1); x.globalAlpha = f.a; x.drawImage(sprite[f.k], -z / 2, -z / 2, z, z); x.restore();
          mark(X, f.y, z * .72);
        }
      }
    },
    breathing: {
      fps: 12,
      make() { sprite = breathSprite(); list = []; t = 0; },
      step() { /* 4 seconds in, 6 seconds out */
        const c = t % 10, u = c < 4 ? c / 4 : 1 - (c - 4) / 6, e = u * u * (3 - 2 * u), r = Math.min(W, H, 700) * (.3 + .17 * e);
        x.globalAlpha = .4 + .6 * e; x.drawImage(sprite, W / 2 - r, H / 2 - r, 2 * r, 2 * r); mark(W / 2, H / 2, r + 1);
      }
    }
  };
  const mark = (X, Y, r) => dirty.push(X - r, Y - r, 2 * r);

  function frame() {
    const now = performance.now(), dt = Math.min(.3, (now - last) / 1000); last = now; t += dt;
    x.globalAlpha = 1;
    for (let i = 0; i < dirty.length; i += 3) x.clearRect(dirty[i] - 1, dirty[i + 1] - 1, dirty[i + 2] + 2, dirty[i + 2] + 2);
    dirty = []; x.fillStyle = '#fff'; FX[kind].step(dt);
    timer = setTimeout(frame, 1000 / FX[kind].fps);
  }
  function start(canvas, name) {
    stop(); if (!FX[name]) return;
    cv = canvas; kind = name; W = cv.clientWidth; H = cv.clientHeight; if (!W || !H) return;
    /* half resolution on very sharp screens is plenty for soft dim shapes */
    const d = Math.min(1.5, window.devicePixelRatio || 1);
    cv.width = Math.round(W * d); cv.height = Math.round(H * d); x = cv.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0);
    dirty = []; t = R(0, 60); FX[kind].make(); last = performance.now(); frame();
  }
  function stop() { clearTimeout(timer); timer = 0; if (x) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); } x = null; list = []; sprite = null; }
  window.Effects = { start, stop, running: () => !!timer };
})();
