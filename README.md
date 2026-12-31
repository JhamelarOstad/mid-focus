# Just a Mid Focus App

A free, simple study timer. Works offline, no sign-in, no ads.

**Open it:** https://jhamelarostad.github.io/mid-focus/

Your history stays on your own device. Export a backup from Settings now and then.

Sync (your own Google Drive) and Friends are optional. See [privacy](https://jhamelarostad.github.io/mid-focus/privacy.html).

## Zimi
Zimi, the companion in `companions/zimi.js`, is not covered by any permission to reuse this code.

Character design, name, personality set by:
Zannatun Nayeem Zeem

Zimi is an original character and can't be used without Zannatun Nayeem Zeem's permission. Don't change Zimi or the room without asking Zeem first.

## Working on it
Plain HTML, CSS and JavaScript, no framework. Run `bash tools/build.sh` before committing a change, so installed copies get the update. `node tools/core.test.js` checks the time and streak logic.

Companions live in `companions/`. Only Zimi comes with the app; the animals are downloaded one by one from the Style page. `tools/pals.ui.js` tests them.

Themes: `themes.css` holds dark glass and Holo. All the others are downloads; edit them in `tools/themes/`, and `tools/build.sh` packs them into `themes/`. `tools/themes.test.js` tests them. They are drawn from scratch, with no Microsoft, Apple or Google logos, icons, pictures or sounds, and Microsoft has no part in them.

Fonts and the Hassium ring have their own licenses, in `licenses/`.

`server/` is the small Cloudflare Worker behind Friends and notifications (D1 and Durable Objects). Friends and Study together run on a copy of it named `mid-focus-beta` (see `config.js`), so apps before 3.0.0 keep the server they know. Deploy it with `npx wrangler deploy` from that folder.
