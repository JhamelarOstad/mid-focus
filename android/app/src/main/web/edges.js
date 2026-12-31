'use strict';
/* In the page's head, before anything is drawn: the room for the status bar and the bottom bar, so the header never sits under them.
   Known from last time, or on the very first opening from the phone's own measure. Native.insets() corrects it later. */
{ const e = (MidNative.get('edges') || '').split(','), s = document.documentElement.style, known = e.length === 2; s.setProperty('--sat', (known ? e[0] : MidNative.bar()) + 'px'); if (known) s.setProperty('--sab', e[1] + 'px'); }
