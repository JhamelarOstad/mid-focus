/* Draws the time in one of six styles. Only digits that changed are touched. */
(function () {
  'use strict';
  const DOTS = ['.###. #...# #...# #...# #...# #...# .###.', '..#.. .##.. #.#.. ..#.. ..#.. ..#.. #####', '.###. #...# ....# ..##. .#... #.... #####', '##### ....# ...#. ..##. ....# #...# .###.', '...#. ..##. .#.#. #..#. ##### ...#. ...#.', '##### #.... #.##. ##..# ....# #...# .###.', '..##. .#... #.... #.##. ##..# #...# .###.', '##### ....# ...#. ...#. ..#.. .#... .#...', '.###. #...# #...# .###. #...# #...# .###.', '.###. #...# #..## .##.# ....# ...#. .##..']
    .map(s => s.replace(/ /g, ''));
  /* width of a digit and of the colon, in em */
  const FONTS = { dots: [.62, .34], clean: [.66, .32], thin: [.64, .3], round: [.61, .3], serif: [.6, .32], led: [.84, .26] };
  const NS = 'http://www.w3.org/2000/svg';
  const rect = (x, y) => { const r = document.createElementNS(NS, 'rect'); r.setAttribute('x', x + .095); r.setAttribute('y', y + .095); r.setAttribute('width', .81); r.setAttribute('height', .81); return r; };
  function dotCell(ch) {
    const s = document.createElementNS(NS, 'svg');
    if (ch === ':') { s.setAttribute('viewBox', '0 0 2 7'); for (const y of [1, 4]) for (const p of [[0, 0], [1, 0], [0, 1], [1, 1]]) s.append(rect(p[0], y + p[1])); }
    else { s.setAttribute('viewBox', '0 0 5 7'); for (let i = 0; i < 35; i++) { const r = rect(i % 5, i / 5 | 0); r.style.transitionDelay = (i / 5 | 0) * 14 + (i % 5) * 8 + 'ms'; s.append(r); } }
    return s;
  }
  class Clock {
    constructor(el) { this.el = el; this.text = ''; this.font = ''; this.cells = []; el.classList.add('clk'); el.setAttribute('role', 'timer'); }
    set(text, font, anim) {
      const build = font !== this.font || text.length !== this.text.length;
      if (!build && text === this.text) return;
      if (build) {
        if (this.font) this.el.classList.remove('f-' + this.font);
        this.el.classList.add('f-' + font); this.font = font;
        const n = text.replace(/:/g, '').length, f = FONTS[font];
        this.el.style.setProperty('--w', (n * f[0] + (text.length - n) * f[1]).toFixed(3));
        this.el.style.setProperty('--d', f[0] + 'em'); this.el.style.setProperty('--c', f[1] + 'em');
        this.cells = [...text].map(ch => { const c = document.createElement('span'); c.className = ch === ':' ? 'cl' : 'dg'; c.append(font === 'dots' ? dotCell(ch) : document.createElement('b')); return c; });
        this.el.replaceChildren(...this.cells);
      }
      [...text].forEach((ch, i) => {
        if (!build && this.text[i] === ch) return;
        const k = this.cells[i].firstChild;
        if (font === 'dots') { if (ch !== ':') { k.classList.toggle('an', !build && anim); const m = DOTS[+ch]; for (let j = 0; j < 35; j++) k.children[j].classList.toggle('on', m[j] === '#'); } }
        else { k.textContent = ch; if (!build && anim && font !== 'led') { k.classList.remove('sw'); void k.offsetWidth; k.classList.add('sw'); } }
      });
      this.text = text; this.el.setAttribute('aria-label', text);
    }
  }
  window.Clock = Clock;
})();
