/* Weekly share card, drawn on the device. */
(function () {
  'use strict';
  function draw(d) { /* {range,total,streak,goalDays,bars:[{l,ms,now}],subs:[{name,color,ms}]} */
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
    const x = c.getContext('2d'), F = (w, s) => { x.font = `${w} ${s}px Inter,system-ui,"Noto Sans Bengali",sans-serif`; };
    const blob = (X, Y, r, col) => { const g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, col + 'A8'); g.addColorStop(.45, col + '60'); g.addColorStop(1, col + '00'); x.fillStyle = g; x.fillRect(0, 0, 1080, 1350); };
    const glass = (X, Y, w, h, r) => {
      x.save(); x.shadowColor = 'rgba(76,40,130,.22)'; x.shadowBlur = 50; x.shadowOffsetY = 26;
      const g = x.createLinearGradient(X, Y, X + w, Y + h); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(.45, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,.4)');
      x.beginPath(); x.roundRect(X, Y, w, h, r); x.fillStyle = g; x.fill(); x.restore();
      x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,.85)'; x.stroke();
    };
    const fit = (s, w) => { if (x.measureText(s).width <= w) return s; const a = [...s]; while (a.length && x.measureText(a.join('') + '…').width > w) a.pop(); return a.join('') + '…'; };
    x.fillStyle = '#E5DED4'; x.fillRect(0, 0, 1080, 1350);
    blob(180, 420, 520, '#A050F5'); blob(960, 560, 500, '#7C3AED'); blob(520, 1130, 520, '#B98CFF');
    const ink = '#1D1D1F', mute = '#57514A';
    x.fillStyle = ink; F(700, 58); x.letterSpacing = '-2px'; x.fillText('My week of focus', 80, 142); x.letterSpacing = '0px';
    x.fillStyle = mute; F(500, 34); x.fillText(d.range, 80, 196);
    glass(70, 250, 940, 540, 80);
    x.fillStyle = mute; F(500, 36); x.fillText('Total', 130, 332);
    x.fillStyle = ink; F(700, 110); x.letterSpacing = '-4px'; x.fillText(d.total, 126, 442); x.letterSpacing = '0px';
    const max = Math.max(1, ...d.bars.map(b => b.ms));
    d.bars.forEach((b, i) => {
      const X = 130 + i * 126, h = Math.max(6, b.ms / max * 210);
      x.fillStyle = b.ms === max && b.ms > 1 ? '#7C3AED' : 'rgba(124,58,237,.4)'; x.beginPath(); x.roundRect(X, 706 - h, 64, h, Math.min(20, h / 2)); x.fill();
      x.fillStyle = mute; F(600, 28); x.textAlign = 'center'; x.fillText(b.l, X + 32, 752); x.textAlign = 'left';
    });
    const small = (X, l, v) => { glass(X, 830, 455, 170, 56); x.fillStyle = mute; F(500, 32); x.fillText(l, X + 46, 892); x.fillStyle = ink; F(700, 54); x.fillText(v, X + 46, 958); };
    small(70, 'Streak', d.streak); small(555, 'Best day', d.best);
    if (d.subs.length) {
      glass(70, 1040, 940, 200, 60);
      d.subs.slice(0, 3).forEach((s, i) => {
        const X = 116 + i * 296; x.fillStyle = s.color; x.beginPath(); x.arc(X + 10, 1112, 11, 0, 7); x.fill();
        x.fillStyle = mute; F(500, 30); x.fillText(fit(s.name, 220), X + 34, 1123); x.fillStyle = ink; F(700, 46); x.fillText(s.t, X, 1192);
      });
    }
    x.fillStyle = mute; F(600, 30); x.textAlign = 'center'; x.fillText('Just a Mid Focus App', 540, 1302);
    return c;
  }
  window.ShareCard = draw;
})();
