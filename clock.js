/* Draws the time in one of seven styles. Only digits that changed are touched. */
(function () {
  'use strict';
  const DOTS = ['.###. #...# #...# #...# #...# #...# .###.', '..#.. .##.. #.#.. ..#.. ..#.. ..#.. #####', '.###. #...# ....# ..##. .#... #.... #####', '##### ....# ...#. ..##. ....# #...# .###.', '...#. ..##. .#.#. #..#. ##### ...#. ...#.', '##### #.... #.##. ##..# ....# #...# .###.', '..##. .#... #.... #.##. ##..# #...# .###.', '##### ....# ...#. ...#. ..#.. .#... .#...', '.###. #...# #...# .###. #...# #...# .###.', '.###. #...# #..## .##.# ....# ...#. .##..']
    .map(s => s.replace(/ /g, ''));
  /* width of a digit and of the colon, in em */
  const FONTS = { dots: [.62, .34], clean: [.66, .32], thin: [.64, .3], round: [.61, .3], serif: [.6, .32], led: [.84, .26], holo: [.547, .23] };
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
        this.el.style.setProperty('--w', (n * f[0] + (text.length - n) * f[1] + heavy * (BOLD - f[0])).toFixed(3));
        this.el.style.setProperty('--d', f[0] + 'em'); this.el.style.setProperty('--c', f[1] + 'em');
        this.cells = [...text].map((ch, i) => { const c = document.createElement('span'); c.className = (ch === ':' ? 'cl' : 'dg') + (i < heavy ? ' hv' : ''); c.append(font === 'dots' ? dotCell(ch) : document.createElement('b')); return c; });
        this.el.replaceChildren(...this.cells);
      }
      this.jobs.forEach(clearTimeout); this.jobs = [];
      const was = this.text, many = !build && [...text].filter((ch, i) => ch !== was[i]).length > 1;
      [...text].forEach((ch, i) => {
        const k = this.cells[i].firstChild;
        if (font === 'dots') {
          if (ch === ':') return;
          /* paint unchanged digits too: a cut-short flicker may have left them half drawn */
          if (build || !anim || still.matches || was[i] === ch) return paint(k, lit(ch));
          for (const [ms, px] of (many ? blink : stutter)(lit(was[i]), lit(ch))) ms ? this.jobs.push(setTimeout(paint, ms, k, px)) : paint(k, px);
        }
        else if (build || was[i] !== ch) { k.textContent = ch; if (!build && anim && font !== 'led') { k.classList.remove('chg'); void k.offsetWidth; k.classList.add('chg'); } }
      });
      this.text = text; this.el.setAttribute('aria-label', text);
    }
  }
  window.Clock = Clock;
})();
