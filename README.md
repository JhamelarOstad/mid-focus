# Just a Mid Focus App

A free, simple study timer. Works offline, no sign-in, no ads.

**Open it:** https://jhamelarostad.github.io/mid-focus/

Your history stays on your own device. Export a backup from Settings now and then.

Sync (your own Google Drive) and Friends are optional. See [privacy](https://jhamelarostad.github.io/mid-focus/privacy.html).

## Working on it
Plain HTML, CSS and JavaScript, no framework. Run `bash tools/build.sh` before committing a change, so installed copies get the update. `node tools/core.test.js` checks the time and streak logic.

Fonts and the Hassium ring have their own licenses, in `licenses/`.

`server/` is the small Cloudflare Worker behind Friends and notifications (D1 and one Durable Object class). Deploy it with `npx wrangler deploy` from that folder.
