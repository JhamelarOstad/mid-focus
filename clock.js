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
  const wheelCell = () => { const e = tag('span', 'tr'); e.append(tag('i'), tag('b'), tag('i')); return e; };
  const drawn = {};
  function drawCell() { const s = document.createElementNS(NS, 'svg'), p = () => document.createElementNS(NS, 'path'); s.append(p(), p()); return s; }
  function redraw(svg, font, ch) { const d = drawn[font + ch] || (drawn[font + ch] = DRAW[font](ch)); svg.setAttribute('viewBox', d[0]); svg.children[0].setAttribute('d', d[2]); svg.children[1].setAttribute('d', d[1]); }
  const typed = ch => ch === ':' ? ' \n:\n \n:\n ' : TYPED[ch].replace(/ /g, '\n').replace(/#/g, ch).replace(/\./g, ' ');
  /* the wheel: tens of minutes and seconds go up to 5, everything else to 9 */
  const top = (text, i) => { const c = text.indexOf(':'); return c >= 0 && i > c && text[i - 1] === ':' ? 6 : 10; };
  const tag = (n, c, t) => { const e = document.createElement(n); if (c) e.className = c; if (t != null) e.textContent = t; return e; };
  /* the flip: the old top half falls, then the new bottom half lands on the old one */
  function flip(cell, old, now, jobs) {
    cell.querySelectorAll('.cd').forEach(e => e.remove());
    cell.append(...[['lo', old], ['up', old], ['dn', now]].map(([c, t]) => { const e = tag('i', 'cd ' + c); e.append(tag('b', '', t)); return e; }));
    jobs.push(setTimeout(() => cell.querySelectorAll('.cd').forEach(e => e.remove()), 380));
  }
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
    set(text, font, anim) {
      const build = font !== this.font || text.length !== this.text.length;
      if (!build && text === this.text) return;
      if (build) {
        if (this.font) this.el.classList.remove('f-' + this.font);
        this.el.classList.add('f-' + font); this.font = font;
        const n = text.replace(/:/g, '').length, f = FONTS[font], heavy = font === 'holo' ? text.indexOf(':') < 0 ? n : text.indexOf(':') : 0;
        this.el.style.setProperty('--w', (n * f[0] + (text.length - n) * f[1] + 2 * (f[2] || 0) + heavy * (BOLD - f[0])).toFixed(3));
        this.el.style.setProperty('--d', f[0] + 'em'); this.el.style.setProperty('--c', f[1] + 'em');
        this.cells = [...text].map((ch, i) => { const c = document.createElement('span'); c.className = (ch === ':' ? 'cl' : 'dg') + (i < heavy ? ' hv' : ''); c.append(font === 'dots' ? dotCell(ch) : DRAW[font] ? drawCell() : font === 'wheel' && ch !== ':' ? wheelCell() : tag('b')); return c; });
        this.el.replaceChildren(...this.cells);
      }
      this.jobs.forEach(clearTimeout); this.jobs = [];
      if (font === 'flip') this.el.querySelectorAll('.cd').forEach(e => e.remove());
      const was = this.text, many = !build && [...text].filter((ch, i) => ch !== was[i]).length > 1;
      [...text].forEach((ch, i) => {
        const k = this.cells[i].firstChild;
        if (font === 'dots') {
          if (ch === ':') return;
          /* paint unchanged digits too: a cut-short flicker may have left them half drawn */
          if (build || !anim || still.matches || was[i] === ch) return paint(k, lit(ch));
          for (const [ms, px] of (many ? blink : stutter)(lit(was[i]), lit(ch))) ms ? this.jobs.push(setTimeout(paint, ms, k, px)) : paint(k, px);
        }
        else if (DRAW[font]) { if (build || was[i] !== ch) redraw(k, font, ch); }
        else if (build || was[i] !== ch) {
          const move = !build && anim && !still.matches;
          if (font === 'wheel' && ch !== ':') { const m = top(text, i); k.children[0].textContent = (+ch + 1) % m; k.children[1].textContent = ch; k.children[2].textContent = (+ch + m - 1) % m; k.classList.toggle('back', +ch === (+was[i] + 1) % m); }
          else k.textContent = font === 'ascii' ? typed(ch) : ch;
          if (font === 'flip' && ch !== ':') { if (move) flip(this.cells[i], was[i], ch, this.jobs); }
          else if (!build && anim && font !== 'led') { k.classList.remove('chg'); void k.offsetWidth; k.classList.add('chg'); }
        }
      });
      this.text = text; this.el.setAttribute('aria-label', text);
    }
  }
  window.Clock = Clock;
})();
