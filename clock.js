/* Draws the time in one of sixteen styles. Only digits that changed are touched. */
(function () {
  'use strict';
  const DOTS = ['.###. #...# #...# #...# #...# #...# .###.', '..#.. .##.. #.#.. ..#.. ..#.. ..#.. #####', '.###. #...# ....# ..##. .#... #.... #####', '##### ....# ...#. ..##. ....# #...# .###.', '...#. ..##. .#.#. #..#. ##### ...#. ...#.', '##### #.... #.##. ##..# ....# #...# .###.', '..##. .#... #.... #.##. ##..# #...# .###.', '##### ....# ...#. ...#. ..#.. .#... .#...', '.###. #...# #...# .###. #...# #...# .###.', '.###. #...# #..## .##.# ....# ...#. .##..']
    .map(s => s.replace(/ /g, ''));
  /* width of a digit and of the colon, in em. A third number is the space at each end. */
  const FONTS = { dots: [.62, .34], clean: [.66, .32], thin: [.64, .3], round: [.61, .3], serif: [.6, .32], led: [.84, .26], holo: [.547, .23], glass: [.68, .32, .02], aero: [.56, .26, .03], player: [.64, .32, .02], counter: [.51, .23, .12], flip: [.71, .25], wheel: [.64, .28], outline: [.8, .44], brick: [.69, .31], ascii: [.72, .28] };
  /* our own drawings for the clocks that have no font: pixels in rows, and seven bars */
  const OUTLINE = ['.####. ##..## ##..## ##..## ##..## ##..## ##..## ##..## .####.', '..##.. .###.. ####.. ..##.. ..##.. ..##.. ..##.. ..##.. ######', '.####. ##..## ....## ....## ...##. ..##.. .##... ##.... ######', '.####. ##..## ....## ....## ..###. ....## ....## ##..## .####.', '....## ...### ..#### .##.## ##..## ###### ....## ....## ....##', '###### ##.... ##.... #####. ....## ....## ....## ##..## .####.', '..###. .##... ##.... ##.... #####. ##..## ##..## ##..## .####.', '###### ....## ....## ...##. ...##. ..##.. ..##.. .##... .##...', '.####. ##..## ##..## ##..## .####. ##..## ##..## ##..## .####.', '.####. ##..## ##..## ##..## .##### ....## ....## ...##. .###..'];
  const BRICK = ['.####. ###### ##..## ##..## ##..## ##..## ##..## ##..## ###### .####.', '..##.. .###.. ####.. ####.. ..##.. ..##.. ..##.. ..##.. ###### ######', '.####. ###### ##..## ....## ...### ..###. .###.. ###... ###### ######', '.####. ###### ##..## ....## ..###. ..###. ....## ##..## ###### .####.', '...### ..#### .##.## ##..## ##..## ###### ###### ....## ....## ....##', '###### ###### ##.... #####. ###### ....## ....## ##..## ###### .####.', '.####. ###### ##.... ##.... #####. ###### ##..## ##..## ###### .####.', '###### ###### ....## ...### ...##. ..###. ..##.. .###.. .##... .##...', '.####. ###### ##..## ##..## .####. ###### ##..## ##..## ###### .####.', '.####. ###### ##..## ##..## ###### .##### ....## ....## #####. ####..'];
  const TYPED = ['#### #..# #..# #..# ####', '..#. .##. ..#. ..#. .###', '#### ...# #### #... ####', '#### ...# .### ...# ####', '#..# #..# #### ...# ...#', '#### #... #### ...# ####', '#### #... #### #..# ####', '#### ...# ..#. .#.. .#..', '#### #..# #### #..# ####', '#### #..# #### ...# ####'];
  const BARS = { a: 'M8 5H48L39 14H17z', b: 'M50 8L41 17V42L46.5 47.5L50 44z', c: 'M50 92L41 83V58L46.5 52.5L50 56z', d: 'M8 95H48L39 86H17z', e: 'M6 92L15 83V58L9.5 52.5L6 56z', f: 'M6 8L15 17V42L9.5 47.5L6 44z', g: 'M11 50L16 45.5H40L45 50L40 54.5H16z' }, LIT = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
  const spots = (rows, on) => rows.split(' ').flatMap((r, y) => [...r].flatMap((c, x) => (c === '#') === on ? [[x, y]] : []));
  const COLON = [2, 3, 6, 7].flatMap(y => [[0, y], [1, y]]);
  const squares = (l, s) => l.map(([x, y]) => `M${x} ${y}h${s}v${s}h-${s}z`).join('');
  /* the outline: every pixel around the digit, then the same once more a step down and to the right */
  const around = l => { const o = new Set(); for (const [x, y] of l) for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) { o.add(x + dx + ' ' + (y + dy)); o.add(x + dx + 1 + ' ' + (y + dy + 1)); } return [...o].map(p => p.split(' ')); };
  /* each gives [viewBox, main path, second path]; the second one is drawn behind */
  const DRAW = {
    outline: c => { const l = c === ':' ? COLON : spots(OUTLINE[c], true); return [`-1 -1 ${c === ':' ? 5 : 9} 12`, squares(l, 1), squares(around(l), 1)]; },
    brick: c => c === ':' ? ['0 0 2 10', squares(COLON, .94), ''] : ['0 0 6 10', squares(spots(BRICK[c], true), .94), squares(spots(BRICK[c], false), .94)],
    counter: c => { if (c === ':') return ['0 0 22 100', 'M7 30h9v9H7zM7 62h9v9H7z', '']; let on = '', off = ''; for (const k in BARS) LIT[c].includes(k) ? on += BARS[k] : off += BARS[k]; return ['0 0 56 100', on, off]; }
  };
  const drawn = {};
  function drawCell() { const s = document.createElementNS(NS, 'svg'), p = () => document.createElementNS(NS, 'path'); s.append(p(), p()); return s; }
  function redraw(svg, font, ch) { const d = drawn[font + ch] || (drawn[font + ch] = DRAW[font](ch)); svg.setAttribute('viewBox', d[0]); svg.children[0].setAttribute('d', d[2]); svg.children[1].setAttribute('d', d[1]); }
  const typed = ch => ch === ':' ? ' \n:\n \n:\n ' : TYPED[ch].replace(/ /g, '\n').replace(/#/g, ch).replace(/\./g, ' ');
  /* the wheel: tens of minutes and seconds go up to 5, everything else to 9 */
  const top = (text, i) => { const c = text.indexOf(':'); return c >= 0 && i > c && text[i - 1] === ':' ? 6 : 10; };
  const tag = (n, c, t) => { const e = document.createElement(n); if (c) e.className = c; if (t != null) e.textContent = t; return e; };
  /* A drum with the digits on its rim: 0 is the one in front, higher ones are above it. by: how many digits it has to turn. */
  function drum(tr, d, m, by, ms, wait) {
    const l = []; for (let k = Math.min(-1, by - 1); k <= Math.max(1, by + 1); k++) { const e = tag(k ? 'i' : 'b', '', ((d + k) % m + m) % m); e.style.setProperty('--k', k); l.push(e); }
    tr.classList.remove('roll'); tr.replaceChildren(...l); if (!by) return;
    tr.style.setProperty('--by', by); tr.style.setProperty('--ms', ms + 'ms'); tr.style.setProperty('--wait', wait + 'ms'); void tr.offsetWidth; tr.classList.add('roll');
  }
  /* The flip: one leaf hangs on the hinges, the old top half on its front and the new bottom half on its back. The old bottom half stays under it until it lands. */
  const card = (c, t) => { const e = tag('i', 'cd ' + c); e.append(tag('b', '', t)); return e; };
  function flip(cell, old, now, wait) { const leaf = tag('i', 'leaf'), lo = card('lo', old), hi = card('hi', now); leaf.append(card('up', old), card('dn', now)); cell.style.setProperty('--wait', wait + 'ms'); cell.append(hi, lo, leaf); }

  /* The pixel clocks and the typed one change in hard steps: lists of [ms, how the digit looks]. */
  const key = (x, y) => y * 16 + x, BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  /* Outline as a map of pixels: 1 line, 2 inside. Pressed, it sits on its own shadow, like a button. */
  function pixels(d, pressed) {
    const l = spots(OUTLINE[d], true), m = new Map(), s = pressed ? 1 : 0;
    if (pressed) { for (const [x, y] of l) for (const dx of [0, 1, 2]) for (const dy of [0, 1, 2]) m.set(key(x + dx + 1, y + dy + 1), 1); } else for (const [x, y] of around(l)) m.set(key(+x + 1, +y + 1), 1);
    for (const [x, y] of l) m.set(key(x + s + 1, y + s + 1), 2); return m;
  }
  const paths = m => [2, 1].map(v => squares([...m].filter(e => e[1] === v).map(([k]) => [k % 16 - 1, (k >> 4) - 1]), 1));
  const swap = m => new Map([...m].map(([k, v]) => [k, 3 - v]));
  const mix = (a, b, t) => { const m = new Map(); for (const k of new Set([...a.keys(), ...b.keys()])) { const v = (BAYER[(k >> 4) % 4 * 4 + k % 4] < t ? b : a).get(k); if (v) m.set(k, v); } return m; };
  function pressIn(o, n, many) {
    const a = pixels(o), pa = pixels(o, true), pb = pixels(n, true), l = []; let t = 0; const add = (m, ms) => { l.push([t, paths(m)]); t += ms; };
    /* a menu blinks when you pick something from it */
    if (many) { add(swap(a), 60); add(a, 60); add(swap(a), 60); }
    add(pa, 55); for (const s of [4, 8, 12]) add(mix(pa, pb, s), 45); add(pb, 60); add(pixels(n), 0); return l;
  }
  const lights = d => [...BRICK[d].replace(/ /g, '')].map(c => c === '#');
  const wall = l => [true, false].map(on => squares(l.flatMap((v, i) => !!v === on ? [[i % 6, i / 6 | 0]] : []), .94));
  /* a snake crawls through the digit from top to bottom, eats the old one and leaves the new one behind. The rows around it stay empty, so it can be seen. */
  function snake(o, n) {
    const a = lights(o), b = lights(n), l = [];
    for (let head = 2, t = 0; head < 72; head += 4, t += 30) l.push([t, wall(a.map((v, i) => { const y = i / 6 | 0, p = y * 6 + (y % 2 ? 5 - i % 6 : i % 6), d = head - p; return d >= 0 && d < 6 || (y > (head / 6 | 0) + 1 ? v : y < Math.floor((head - 5) / 6) - 1 ? b[i] : false); }))]);
    l.push([l[l.length - 1][0] + 30, wall(b)]); return l;
  }
  /* several at once: the old digit drops out of the bottom, and the new one lands row by row */
  function stack(o, n, late) {
    const a = lights(o), b = lights(n), l = [];
    for (let t = 0; t < 13; t++) { const g = Array(60).fill(false);
      for (let y = 0; y < 10; y++) { const from = Math.round(y + t * t * .45), to = Math.min(y, Math.floor(-1 + 2.6 * (t - 1 - (9 - y) * .75))); for (let x = 0; x < 6; x++) { if (from < 10 && a[y * 6 + x]) g[from * 6 + x] = true; if (to >= 0 && b[y * 6 + x]) g[to * 6 + x] = true; } }
      l.push([late + t * 36, wall(g)]); }
    l.push([late + 13 * 36, wall(b)]); return l;
  }
  const chars = ch => [...typed(ch).replace(/\n/g, '')], lines = l => [0, 1, 2, 3, 4].map(y => l.slice(y * 4, y * 4 + 4).join('')).join('\n');
  /* a cursor types the new digit over the old one */
  function type(o, n) { const a = chars(o), b = chars(n), l = []; for (let p = 0, t = 0; p < 20; p += 2, t += 28) l.push([t, lines(a.map((c, i) => i < p ? b[i] : i < p + 2 ? '█' : c))]); l.push([280, lines(b.map((c, i) => i === 19 ? '█' : c))]); l.push([400, typed(n)]); return l; }
  /* several at once: noise first, then every character settles, left to right */
  function decode(o, n, late) {
    const a = chars(o), b = chars(n), any = '0123456789#%$&*+=<>/\\', at = b.map((c, i) => 3 + i % 4 + (Math.random() * 6 | 0)), l = [];
    for (let s = 0; s < 13; s++) l.push([(s ? late : 0) + s * 38, lines(b.map((c, i) => s >= at[i] ? c : c !== ' ' || a[i] !== ' ' ? any[Math.random() * any.length | 0] : ' '))]);
    l.push([late + 13 * 38, typed(n)]); return l;
  }
  const show = (k, font, f) => { if (font === 'ascii') k.textContent = f; else { k.children[0].setAttribute('d', f[1]); k.children[1].setAttribute('d', f[0]); } };
  const BOLD = .585; /* holo: the first part is bold and a little wider */
  const NS = 'http://www.w3.org/2000/svg';
  const rect = (x, y) => { const r = document.createElementNS(NS, 'rect'); r.setAttribute('x', x + .095); r.setAttribute('y', y + .095); r.setAttribute('width', .81); r.setAttribute('height', .81); return r; };
  function dotCell(ch) {
    const s = document.createElementNS(NS, 'svg');
    if (ch === ':') { s.setAttribute('viewBox', '0 0 2 7'); for (const y of [1, 4]) for (const p of [[0, 0], [1, 0], [0, 1], [1, 1]]) s.append(rect(p[0], y + p[1])); }
    else { s.setAttribute('viewBox', '0 0 5 7'); for (let i = 0; i < 35; i++) s.append(rect(i % 5, i / 5 | 0)); }
    return s;
  }
  /* Dot-matrix changes, as hard on/off steps of [ms, 35 pixels]. No easing, so only a handful of redraws. */
  const lit = d => [...DOTS[d]].map(c => c === '#');
  /* one digit changes: each pixel snaps at its own moment, and a few misfire first */
  function stutter(o, n) {
    const at = o.map(() => Math.random() * 4 | 0), miss = o.map(() => Math.random() < .4);
    return [0, 1, 2, 3, 4].map(k => [k * 32, o.map((v, i) => v === n[i] ? v : k > at[i] || k === 4 ? n[i] : k === at[i] - 1 && miss[i] ? n[i] : v)]);
  }
  /* several change at once: the new pixels strobe twice together, then hold */
  function blink(o, n) { const c = o.map((v, i) => v && n[i]); return [[0, n], [42, c], [84, n], [126, c], [168, n]]; }
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const paint = (svg, px) => px.forEach((v, j) => svg.children[j].classList.toggle('on', v));
  class Clock {
    constructor(el) { this.el = el; this.text = ''; this.font = ''; this.cells = []; this.jobs = []; el.classList.add('clk'); el.setAttribute('role', 'timer'); }
    clear() { this.el.querySelectorAll('.cd,.leaf').forEach(e => e.remove()); }
    set(text, font, anim) {
      const build = font !== this.font || text.length !== this.text.length;
      if (!build && text === this.text) return;
      if (build) {
        if (this.font) this.el.classList.remove('f-' + this.font);
        this.el.classList.add('f-' + font); this.font = font;
        const n = text.replace(/:/g, '').length, f = FONTS[font], heavy = font === 'holo' ? text.indexOf(':') < 0 ? n : text.indexOf(':') : 0;
        this.el.style.setProperty('--w', (n * f[0] + (text.length - n) * f[1] + 2 * (f[2] || 0) + heavy * (BOLD - f[0])).toFixed(3));
        this.el.style.setProperty('--d', f[0] + 'em'); this.el.style.setProperty('--c', f[1] + 'em');
        this.cells = [...text].map((ch, i) => { const c = document.createElement('span'); c.className = (ch === ':' ? 'cl' : 'dg') + (i < heavy ? ' hv' : ''); c.append(font === 'dots' ? dotCell(ch) : DRAW[font] ? drawCell() : font === 'wheel' && ch !== ':' ? tag('span', 'tr') : tag('b')); return c; });
        this.el.replaceChildren(...this.cells);
      }
      this.jobs.forEach(clearTimeout); this.jobs = [];
      if (font === 'flip') this.clear();
      const was = this.text, many = !build && [...text].filter((ch, i) => ch !== was[i]).length > 1;
      let left = 0, end = 0;
      [...text].forEach((ch, i) => {
        const k = this.cells[i].firstChild;
        if (font === 'dots') {
          if (ch === ':') return;
          /* paint unchanged digits too: a cut-short flicker may have left them half drawn */
          if (build || !anim || still.matches || was[i] === ch) return paint(k, lit(ch));
          for (const [ms, px] of (many ? blink : stutter)(lit(was[i]), lit(ch))) ms ? this.jobs.push(setTimeout(paint, ms, k, px)) : paint(k, px);
        }
        else if (DRAW[font] || font === 'ascii') {
          const move = !build && anim && !still.matches && ch !== ':' && was[i] !== ch && font !== 'counter';
          /* unchanged digits are drawn again too, in case a change was cut short */
          if (!move) return font === 'ascii' ? k.textContent = typed(ch) : redraw(k, font, ch);
          const late = many ? left * 45 : 0, o = was[i]; left++;
          for (const [ms, f] of font === 'outline' ? pressIn(o, ch, many) : font === 'brick' ? many ? stack(o, ch, late) : snake(o, ch) : many ? decode(o, ch, late) : type(o, ch)) ms ? this.jobs.push(setTimeout(show, ms, k, font, f)) : show(k, font, f);
        }
        else if (build || was[i] !== ch) {
          const move = !build && anim && !still.matches && ch !== ':';
          /* seconds go first and pull the rest along */
          const wait = many ? (text.length - 1 - i) * 38 : 0;
          if (font === 'wheel' && ch !== ':') { const m = top(text, i); let by = move ? (+was[i] - ch + m) % m : 0; if (by > m / 2) by -= m; by = Math.max(-5, Math.min(5, by)); drum(k, +ch, m, by, 430 + Math.abs(by) * 90, wait); }
          else k.textContent = ch;
          if (font === 'flip') { if (move) { flip(this.cells[i], was[i], ch, wait); end = Math.max(end, wait + 640); } }
          else if (font !== 'wheel' && !build && anim && font !== 'led') { k.classList.remove('chg'); void k.offsetWidth; k.classList.add('chg'); }
        }
      });
      if (end) this.jobs.push(setTimeout(() => this.clear(), end));
      this.text = text; this.el.setAttribute('aria-label', text);
    }
  }
  window.Clock = Clock;
})();
