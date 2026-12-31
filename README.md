# aragort.com

David Aragort's site and blog. Static [Astro](https://astro.build) site with no client framework, no analytics and no external requests at runtime. Fonts are self-hosted (SIL OFL, licences in `public/fonts/`).

## Publishing

Editing the Markdown and pushing is the whole flow.

1. Add a file to `src/content/posts/` named `YYYY-MM-DD-slug.md`.
2. Give it frontmatter:

   ```yaml
   ---
   title: "Título del texto"          # required
   description: "Una línea."          # optional: index excerpt, OG and RSS
   draft: true                        # optional: only visible in `npm run dev`
   ---
   ```

3. Write the post in Markdown and push.

- **The date comes from the filename.** Renaming the file is how a post moves to another date. The slug is the rest of the name, and the post lives at `/escritos/<slug>/`.
- **A filename that doesn't match** `YYYY-MM-DD-slug.md` (lowercase letters, digits, hyphens, and a real date) **fails the build**, and so does a slug used twice. Unknown frontmatter keys fail the build too.
- **Drafts** (`draft: true`) never reach a production build. In `npm run dev` they're labelled "borrador".
- **The raw source** of every post is served at `/escritos/<slug>.md`, as `text/markdown; charset=utf-8`: the repo file byte for byte, then a closing rule and one licence line (`David Aragort, <year>. CC BY-SA 4.0:` and the licence URL, the year taken from the post's date). The writing is licensed CC BY-SA 4.0 (`src/lib/licence.ts`); the footer says so too.

### Margin notes

Notes are standard Markdown footnotes, so the raw `.md` stays readable:

```markdown
...como propone Steph Ango[^ango], los archivos...

[^ango]: [stephango.com/file-over-app](https://stephango.com/file-over-app)
```

`src/lib/rehype-margin-notes.ts` turns each footnote into an `<aside class="note">` right after the paragraph that cites it. From 1100px wide it sits in the margin. Below that, tapping the number opens the note in a panel at the bottom (`src/scripts/note-panel.ts`), with the cited line still in sight and buttons to the previous and next note, so nothing interrupts the paragraphs. At every width a closed "Notas (n)" after the text lists them all, each number leading back to its place. Without JS the notes stay inline, under their paragraph.

### External links

Links to other sites open in a new tab and carry a ↗; nothing to write in the Markdown.

### Reading time

Minutes are the body's words at 220 per minute. Footnotes are left out: a post with fifty references is not five minutes longer to read.

### Versions

A post is **v1 when published**. Each commit to its file **after the filename date** adds one version; drafting commits on or before that date do not count. From v2 on the post ends with `Última edición: <date> (versión <n>)`, where the date is the last commit after publication. The history comes from `git log --follow`, so renaming the file to move the date keeps it.

**Dokploy must build with full git history.** In a shallow clone (depth 1, the usual CI default), or with no git at all, the history is incomplete. The site then shows **no version line at all**, never a wrong number. For the deploy step: set the Dokploy application's clone to full depth, or run `git fetch --unshallow` before `npm run build`. The Docker build keeps `.git` in its context for this reason (see `.dockerignore`) and installs `git` in the build stage.


### Sharing, quoting and paper

"Este texto", after the last line, offers "Guardar el original (.md)", which downloads the served `.md` under its repo file name: a plain link without JS, and with it the same bytes from the source text in the page, so it works offline (`offerOriginal` in `src/scripts/share.ts`). Under it, Compartir (the device's own sheet), Copiar enlace, Guardar en PDF (the browser's print dialog) and the Markdown. Each of these buttons is in the HTML, hidden, and `src/scripts/share.ts` shows the ones the browser can do. Selecting at least three words of a post offers to copy them with a link that opens on them: a [text fragment](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Fragment/Text_fragments), built in `src/lib/quote.ts`, which a browser without support simply ignores. The print styles live at the end of `global.css` (paper colours, page numbers) and `post.css`.

### A hue per post

Each post owns one of the three colours of the Venezuelan flag, in the order they appear on it: `amarillo`, `azul`, `rojo`. They are muted to the page's palette — a quiet reference, not a flag drawn on the screen. Set one with `hue:` in the frontmatter, or leave it out: it is then assigned from the slug by a hash (`src/lib/hue.ts`), stable across builds and independent of post order. The order never shuffles.

Only one hue rules a page at a time. It sits on `<html>`, and everything reads it — links, dots, rules, the reading rail, the progress line, footnote markers, the margin-note edge, and every net on the page (header mark, hero, rail, portrait, footer mark). A post wears its own; the landing takes the hue of whichever entry is under the cursor, so a post's colour stays hidden until you reach for it and then takes the whole page. The landing and Sobre mí open in the hue of the last post read on this device, applied inline before first paint (`src/lib/lasthue.ts`). `--focus` is the one mark that never changes hue: the focus ring. The favicon is fixed too: the mark's three flag nodes.

Links are set in the hue (text); dots, nodes, rails and rules use a more saturated UI variant in the light themes (3:1).

Each value is the colour used as text and UI in that theme: ratio on the page / on the note panel (needs 4.5, and 7 in alto contraste). Text on each hue's highlight band stays at 8.6 or more.

| Hue | Light | Dark | Sepia | Alto contraste |
|---|---|---|---|---|
| amarillo | `#8b6114` 5.09 / 4.66 | `#e2a638` 9.75 / 8.77 | `#805a13` 5.18 / 4.64 | `#ffd166` 14.56 / 12.78 |
| azul | `#2e5c9c` 6.21 / 5.68 | `#6298dd` 7.05 / 6.35 | `#305a94` 5.82 / 5.21 | `#88b4e6` 9.72 / 8.53 |
| rojo | `#b23a35` 5.47 / 5.01 | `#e0705e` 6.65 / 5.98 | `#a83731` 5.39 / 4.83 | `#e89a90` 9.46 / 8.3 |


## The business card

`/card/` (English) and `/tarjeta/` (Spanish) are the card a QR points to at events: their own page, without the site's header and footer, and not indexed. A tap turns the card over to show its QR. `src/lib/card.ts` is the one source for both pages and for the vCard each hands out; the QR codes are frozen in `src/assets/qr.ts` (`node scripts/generate-qr.mjs` after changing an address, needs `qrencode`).

**Addresses are kept from harvesters**, here and across the site (`src/lib/mail.ts`, `Mail.astro`). The page spells them (`ateneo[at]aragort[dot]com`), the source holds them in two pieces, and a tap puts one together, writes it out and opens the mail app. Only the `.vcf` files carry it whole, since a saved contact needs it, and no page links them: the button builds the path.

## Reading settings, motion and the preview

**Ajustes** (the "Aa Ajustes" button in the header) is a bottom sheet on phones, never taller than 58% of the screen so the text shows each change as it is made, and a popover on desktop. It offers:
- first, theme (swatches in their own colours), text size (A− / A+ over five steps) and typeface: Sans (Geist), Serif (Newsreader) or Atkinson Hyperlegible, the last two downloaded only when chosen;
- under "Más ajustes", line spacing, letter spacing and column width; highlighting the paragraph being read, underlining every link and reducing motion; and a reset for everything.

**Escuchar** (beside "Capítulos" under a post's title; beside the date on desktop) reads the post aloud with a local Spanish voice only, and opens a small player at the bottom: previous and next sentence, pause, speed, close. It reads the headings and skips note numbers, notes and link decoration. When it cannot work, the player opens and says why: an unsupported browser (`Este navegador no admite la lectura en voz alta.`) or a device without a usable local Spanish voice (`No hay una voz local en español disponible en este dispositivo.`). Pausing cancels the sentence and playing says it again from its start, because on Android `speechSynthesis.pause()` ends the utterance.

**Theme resolution:** the reader's saved choice first. With nothing saved, the OS preference applies (light or dark). With no preference, or none readable, the site is dark (OLED black). The base CSS is dark and a `prefers-color-scheme: light` rule applies only when nothing is saved, so there is no flash.

Each setting is one `data-*` attribute on `<html>`, applied before first paint by an inline script generated from `src/lib/settings.ts`, and stored in `localStorage` (`aragort-lectura`).

**Motion** is functional, 120 to 360ms, and off under `prefers-reduced-motion` or the panel's "Reducir movimiento". The large nets (landing, Sobre mí, 404) are objects: a folded sheet of wire that hangs still and moves only for a reason. It sways once on arrival, turns toward the text you are on, and gives way under the cursor or a finger, each wire pulling the ones it is joined to. `src/lib/net3d.ts` holds the geometry and the wire, `src/scripts/netlive.ts` the loop: 30fps while something moves, none at rest. The header and footer marks and a post's rail never move. All of it is off under reduced motion (OS or Ajustes):
- Moving between pages uses cross-document View Transitions with a direction: forward into a text, back out of it (`src/lib/direction.ts` sets it, `global.css` draws it). Only the small hue dot is paired by slug between the landing entry and post; the header holds still, and titles and nets do not travel. `@view-transition` is inline in `Base.astro` on purpose: from the stylesheet, Chrome lost about half of the transitions.
- On the index, hovering or focusing an entry lights its own region of the net (`regionsFor` in `src/lib/netpath.ts`: the entry's route, assigned oldest post first so sections never move, grown with the nodes one wire away from its own node). A wire lights once both of its nodes are lit, so regions knit together and the net fills as posts accumulate — about a quarter of it for one post, four fifths for six. Light is only ever added, never taken away; the lit trail recolours to the current entry's hue. On a phone, the entry in the middle of the screen does, in a sticky net band.
- On a post, the rail lights node by node as you read and gives the light back when you scroll up, so it always answers where you are, like the chapter dot and the time left. A compact bar with the time left appears on scroll-up, and footnote markers draw a wire to their margin note (on a phone, a tap opens the note at the bottom).
- At the end of a post, the net completes with one pulse and "Sigue leyendo" fades in with the next post.
- "Sigue donde quedaste" offers to jump back to the last paragraph read. It is stored on the device only and forgotten after 30 days.

**Buscar.** A box between the hero and the list (while something is typed, the introduction steps aside), hard against its right edge and clear of the net, narrows the list as you type, over the title, description, the three ideas and date the landing already shows — accent- and case-insensitive, Escape to clear (`src/scripts/filter.ts`). It is built in JS, so it never appears without something to drive it, and it ships no search index: post bodies are not searched.

**Preview.** `node scripts/preview.mjs` writes `preview/`, a small multi-page build with relative links that works from any subpath. It includes the labelled test posts in `tests/fixtures/posts` so hues and navigation can be judged; add `--real` for real content only.


## Type

Geist carries display, UI and body; Geist Mono the source view and small labels (Latin woff2, 52 KB together with the italic). Newsreader ("Serif") and Atkinson Hyperlegible stay as reader options in Ajustes, downloaded only when chosen. Italic is never synthesized (`font-synthesis: none`).

## Development

```sh
npm ci
npm run dev       # http://localhost:4321, drafts visible
npm run build     # static site in dist/
npm test          # vitest
```

Requires Node 22.12 or later. After changing a Markdown plugin (`src/lib/rehype-*.ts`), delete `node_modules/.astro`: Astro caches rendered posts and does not notice plugin changes. Markdown uses Astro's `unified()` processor (remark/rehype) rather than the default Sätteri pipeline, because the margin-note plugin is a standard rehype plugin.

## Search engines and the browser

`src/lib/schema.ts` says what each page is as JSON-LD (the site, the profile, each post with its dates, author and licence), and `Base.astro` adds the site's name for shared links. No address is in it. The browser's own bar takes the page colour of the theme in use (`THEME_BG` in `src/lib/settings.ts`).

## The local copy

After a first visit the site is kept on the reader's device by a service worker, `/sw.js`: pages open without waiting for the network and can be read with no signal. `src/lib/offline.ts` writes it at the end of the build from `src/sw/sw.js`, with the list of what to keep: the pages, the 20 newest posts, the scripts and styles they load, the default fonts and the card's contact files. The typefaces of Ajustes are kept once picked.

- **Inside the site** a page opens from the copy. **Arriving from outside**, or reloading, asks the network first and falls back to the copy after 1.5 seconds, so a new post is there on arrival.
- **Publishing** needs nothing extra. Every page asks for `/sw.js`; when its list has changed, only the files that changed are downloaded, and the next page opened is the new one.
- **Every file is checked against its SHA-256** before it is kept, so a Wi-Fi login page or a CDN challenge can never be stored as a page of the site. If the CDN ever rewrites the HTML, the copy simply never installs and the site works as if it had none.
- With the browser's data saver on, only the offline page and the shared files are downloaded ahead.
- **To turn it off**, removing the file is not enough: devices that have it keep it. Publish a `/sw.js` that deletes its caches and unregisters itself:

  ```js
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (e) => e.waitUntil((async () => {
    for (const k of await caches.keys()) await caches.delete(k);
    await self.registration.unregister();
  })()));
  ```

It does not run in `npm run dev`, nor in the preview.

## The net

The mark, the index figure and the reading rail share one frozen geometry, after Gego's *Reticulárea*: `src/assets/net/geometry.ts`. It was generated once by `scripts/generate-net.py` (standard library, fixed seeds) and is committed, so the mark is identical on every build. Rerun the script only to change the mark on purpose. The favicon and the Apple touch icon are built from the same geometry (`src/lib/favicon.ts`).

The rail keeps its own column shape (42 nodes).

On a post, the rail's nodes light up in reading order from 1000px wide, and stay lit once reached. Below that, a 3px hairline at the top shows progress. Under `prefers-reduced-motion` the rail stays fully drawn and static. The hairline keeps reporting position, with no transition.

## Container

```sh
docker build -t aragort-blog .
docker run --rm -p 8080:80 aragort-blog
curl -sI http://localhost:8080/escritos/por-que-deje-los-chatbots.md   # text/markdown; charset=utf-8
```

The Dockerfile has two stages: Node builds the site (with `git`, for versions), then Caddy serves `dist/` on port 80. Caddy was chosen for its one-file config, which covers the `.md` content type, immutable caching for hashed assets and fonts, security headers and the 404 page (`src/pages/404.astro`), served with its real status for any miss. TLS is terminated in front of it (Traefik on Dokploy).

### Security headers

`Strict-Transport-Security`, `Permissions-Policy` (every gated API denied; read aloud is speech synthesis, which is not gated), `Cross-Origin-Opener-Policy`, `X-Content-Type-Options` and `Referrer-Policy` are static, in the `Caddyfile`'s `(security)` snippet. The site and `handle_errors` both import it, because Caddy drops the site's own headers on an error response. `Cross-Origin-Resource-Policy` is deliberately **not** set: OG cards have to be fetchable cross-origin by social scrapers.

**What this file says is the origin's half of the answer.** In production a Deflect CDN edge sits in front and *appends* its own copies of some of these, so the browser receives two values and the winner depends on the header:

| Header | Origin (here) | Deflect appends | Effective |
|---|---|---|---|
| `Strict-Transport-Security` | `max-age=31536000` | `max-age=31536000; includeSubDomains; preload` | **origin** — first wins (RFC 6797 §8.1) |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | `no-referrer-when-downgrade` | **Deflect** — last valid wins |
| `X-Frame-Options` | not set | `SAMEORIGIN` | Deflect's |
| `Content-Security-Policy-Report-Only` | not set | a much looser policy | Deflect's, report-only |

So the HSTS line here omits `includeSubDomains` and `preload` on purpose, but the edge adds them anyway and only header order keeps them from applying. Turn the edge toggle off rather than relying on order. The referrer case is the opposite and the edge's weaker value is the one in force — though nothing leaks today, because every external link carries `rel="noopener noreferrer"` (`src/lib/rehype-external-links.ts`) and the CSP confines subresources to `'self'`.

**Check this table against `curl -D - https://aragort.com/`, not against memory.**

**The CSP is generated from the built pages.** The site applies reading settings and the last hue before first paint, so those scripts must be inline. Rather than open `script-src` with `'unsafe-inline'`, `scripts/csp.mjs` hashes every inline script in `dist/` and writes the whole header to `csp.caddy`, which the `Caddyfile` imports. The Dockerfile runs it right after `astro build`. Hashes are never written by hand: one of the inline scripts is bundled by Astro and its bytes change between builds.

`style-src` keeps `'unsafe-inline'` on purpose. Hashes do not cover inline `style` attributes (view-transition names, the net's per-node values) and no source expression does; style injection cannot execute script here.

```sh
npm run build && node scripts/csp.mjs dist csp.caddy && cat csp.caddy
```

## Contrast (WCAG 2.2, computed)

| Theme | Pair | Ratio | Needs |
|---|---|---|---|
| Light | Body text (`fg` on `bg`) | 16.61 | 4.5 |
| Light | Muted text (`fg-2` on `bg`) | 5.95 | 4.5 |
| Light | Muted on panel (notes, toggle) (`fg-2` on `panel`) | 5.45 | 4.5 |
| Light | Accent text (source link, note numbers) (`link` on `bg`) | 5.09 | 4.5 |
| Light | Accent text on panel (`link` on `panel`) | 4.66 | 4.5 |
| Light | Link text on highlighter band (`fg` on `band .38`) | 12.90 | 4.5 |
| Light | Link text on hover band (`fg` on `band .60`) | 11.03 | 4.5 |
| Light | Net nodes, focus ring, progress (UI) (`focus` on `bg`) | 3.16 | 3 |
| Light | Edge of a control (`ctl` on `bg` / `panel` / `up`) | 3.52 / 3.22 / 3.77 | 3 |
| Light | Pressed toggle label (`bg` on `fg`) | 16.61 | 4.5 |
| Dark | Body text (reading) (`fg-read` on `bg`) | 13.09 | 4.5 |
| Dark | Titles (`fg` on `bg`) | 17.31 | 4.5 |
| Dark | Muted text (`fg-2` on `bg`) | 8.27 | 4.5 |
| Dark | Muted on panel (`fg-2` on `panel`) | 7.44 | 4.5 |
| Dark | Accent text (`link` on `bg`) | 9.75 | 4.5 |
| Dark | Accent text on panel (`link` on `panel`) | 8.77 | 4.5 |
| Dark | Link text on highlighter band (`fg` on `band .28`) | 10.75 | 4.5 |
| Dark | Link text on hover band (`fg` on `band .45`) | 6.69 | 4.5 |
| Dark | Net nodes, focus ring, progress (UI) (`focus` on `bg`) | 9.75 | 3 |
| Dark | Edge of a control (`ctl` on `bg` / `panel` / `up`) | 3.69 / 3.32 / 3.16 | 3 |
| Sepia | Same | 3.54 / 3.17 / 3.86 | 3 |
| Alto contraste | Same | 7.46 / 6.55 / 7.46 | 3 |
| Light | Muted text at the brightest point of the wall behind a net (`fg-2` on `wall`) | 6.28 | 4.5 |
| Dark | Same | 4.69 | 4.5 |
| Sepia | Same | 6.22 | 4.5 |

Band pairs are the amarillo highlight composited over the page background before the ratio is taken.
