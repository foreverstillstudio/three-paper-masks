# Three Paper Masks

A serialized mood-mystery video series. Static site — no build step, no framework.

---

## Local preview

**Option A — Python (built-in, no install):**
```bash
python -m http.server 8080
```
Open `http://localhost:8080`

**Option B — Node `serve`:**
```bash
npm install -g serve
serve .
```

**Option C — VS Code Live Server extension:**
Right-click `index.html` → Open with Live Server.

> The WebGL tune-in intro fires once per browser (tracked via `localStorage` key `tpm-tuned-in`).  
> Clear localStorage or open an incognito window to replay it during development.

---

## File structure

```
threepapermasks/
├── index.html                     — Main site
├── broadcast-notes.html           — Press / EPK page
├── chapters/
│   ├── 01.html – 05.html          — Chapter detail pages
├── styles/main.css                — All styles
├── scripts/
│   ├── main.js                    — Audio, cursor, drift, lazy-load, form
│   └── tune-in.js                 — WebGL scroll intro (Three.js)
├── assets/
│   ├── images/
│   │   ├── rabbit-mask.png        — Easter egg icon
│   │   ├── hero-poster.jpg        — Hero section bg
│   │   ├── tune-target.jpg        — WebGL intro end-frame (16:9) ← YOU SUPPLY
│   │   ├── og-image.jpg           — Social share image (1200×630), rendered from brand/og.html
│   │   └── grain.png              — Film grain texture (seamless 200×200)
│   ├── icons/                     — favicon PNGs + manifest icons (192, 512, maskable 512)
│   ├── audio/
│   │   └── transmission.mp3       — Ambient audio loop (compress to <300KB)
│   └── videos/
│       ├── hero.mp4               — Hero background video ← YOU SUPPLY
│       ├── chapter-01.mp4         — ← YOU SUPPLY
│       ├── chapter-02.mp4
│       ├── chapter-03.mp4
│       ├── chapter-04.mp4
│       └── chapter-05.mp4
├── favicon.ico, favicon.svg, apple-touch-icon.png, site.webmanifest
├── brand/                         — share-image + icon sources (in .vercelignore, never uploaded)
├── robots.txt
├── sitemap.xml
└── README.md
```

**Share image and icons (2026-12):** `brand/og.html` composes the share image from
`tune-target.jpg` in the site's Cormorant Garamond with the rust accent; the favicon is the paper
rabbit mask (`brand/mark.svg`, simpler `brand/mark-16.svg` for 16 px). Regenerate from
`C:\WebsiteAudits\_tools`:
`node brand-kit.mjs og <repo>/brand/og.html <repo>/assets/images/og-image.jpg --quality 86` and
`node brand-kit.mjs icons <repo>/brand/mark.svg <out> --bg "#0F0F0F" --small <repo>/brand/mark-16.svg`
(then put favicon.ico/.svg and apple-touch-icon.png at the root, the PNGs in `assets/icons/`).
Every page's `og:image`/`twitter:image` is the absolute `https://www.threepapermasks.com/...` URL.

---

## Assets you still need to supply

| File | Spec |
|------|------|
| `assets/images/tune-target.jpg` | 16:9, high-contrast still of trio in masks, under 250KB |
| `assets/images/og-image.jpg` | Done 2026-12: 1200×630 from `brand/og.html` (see above) |
| `assets/images/grain.png` | Done 2026-12-01: seamless 200×200 greyscale noise, centred dark (mean ~60, sd ~47) so the 6% overlay keeps the #0F0F0F black instead of washing it grey. Gaussian noise, wrap-around 0.7 px blur for clumping, seed 20261201. Holds still under reduced motion |
| `assets/videos/hero.mp4` | 540p H.264, loopable, no audio, under 500KB |
| `assets/videos/chapter1thru4.mp4` / `.webm` | Chapters 1–4 film, 720p landscape (H.264 + VP9); source in `assets/videos/originals/` |
| `assets/videos/chapters5thru8.mp4` / `.webm` | Chapters 5–8 film, 828×1120 portrait (H.264 CRF 23 + VP9 CRF 33, 30 fps). Source (76 MB HEVC): `C:\FSB\0Pictures\beauty-empire\threepapermasks\chapters5thru8\`. Its pages use `.chapter-video-wrap--portrait`; each chapter starts at its `data-start` second |
| `assets/audio/transmission.mp3` | Compress current 8.8MB file to under 300KB |

---

## GitHub setup (first time)

Run these commands from the `threepapermasks/` folder:

```bash
git init
git add .
git commit -m "Initial commit — Three Paper Masks"
```

Then create a new repo on GitHub (go to github.com → New repository → name it `threepapermasks` → **do not** initialize with README). Copy the remote URL it gives you, then:

```bash
git remote add origin https://github.com/YOUR_USERNAME/threepapermasks.git
git branch -M main
git push -u origin main
```

After that, every future update is just:
```bash
git add .
git commit -m "your message"
git push
```

---

## Vercel deployment

1. Go to [vercel.com](https://vercel.com) → **Add New → Project**
2. Import your `threepapermasks` GitHub repository
3. Build settings:
   - **Framework Preset:** Other
   - **Build Command:** *(leave blank)*
   - **Output Directory:** `./`
4. Click **Deploy**

Vercel deploys automatically on every push to `main`.

**Analytics:** Go to your Vercel project → **Analytics tab** → Enable. No code changes needed — the comment in every HTML file is already there as a reminder.

**Custom domain:** Project → **Settings → Domains** → add `threepapermasks.com` → follow the DNS instructions (usually a CNAME or A record at your registrar).

---

## Third-party services

### MailerLite newsletter
Already wired up. Account `2173538`, form `woyX7H`. The universal script and embedded form are in `index.html`. Log in to MailerLite to manage subscribers and customize the form.

### Transmissions form (`/api/transmit`)
The contact form POSTs JSON to `/api/transmit` — this route returns 404 until you add a backend. Options:
- **Vercel Serverless Function:** add `api/transmit.js` (Node.js) to forward submissions to email
- **Third-party:** swap the fetch URL in `main.js` for a Formspree or Basin endpoint

---

## Intercepted Signals (live Instagram + Facebook)

The `#signals` section on the home page shows the newest Instagram and Facebook posts as
"recovered fragments" — photographs, sequences (carousels), video fragments and text
transmissions, each with a stable `SIG-####` reference, its date, the original caption,
its source, and links to the original posts.

- **Where the data comes from:** The Herald (`C:\foreverstill\herald`, gettheherald.app),
  business `three-paper-masks`, endpoint
  `/api/public/businesses/three-paper-masks/signals`. Herald merges both platforms
  newest-first and folds a cross-post (same caption within 72 h) into one fragment with both
  links. **All Meta tokens stay in Herald** — this site never sees one.
- **How accounts get connected:** sign in at https://gettownsquare.app as
  `three-paper-masks` (PIN in `C:\foreverstill\townsquare-logins.md`) → The Herald →
  Connect Instagram / Connect Facebook. New posts appear within ~15 minutes; no site
  deploy needed.
- **It never blocks the page:** the section is `hidden` in the HTML and only appears once
  real fragments arrive (`scripts/signals.js`, loaded `defer`). No fragments, no section —
  nothing is ever invented.
- **Failure handling:** Herald keeps the last good feed for 30 days and serves it if Meta
  fails; the browser also keeps its last good copy. Either way the page says
  "Signal temporarily unavailable. Previous fragments retained." Images whose Meta link
  has expired show "Fragment degraded" with a link to the original.
- **Local testing:** on `localhost` only, `?signals-src=<url>` points the section at
  another feed, e.g. a Herald preview deploy:
  `http://localhost:8080/?signals-src=https://<preview>.theherald.pages.dev/api/public/businesses/<slug>/signals`.

## Design notes

- **WebGL tune-in:** scroll-driven Three.js intro — static resolves to a masked trio image as user scrolls. Fires once per browser. Mobile/no-WebGL gets plain fade-in.
- **Ambient audio:** muted by default, session-persisted. Waveform toggle button bottom-right. Audio CTA appears in hero on first visit.
- **Drifting rabbit:** CSS/JS drift animation. One drift every 45–90 seconds, random target position, fades in and out.
- **Custom cursor:** dot with `mix-blend-mode: difference`, RAF lerp at factor 0.12. Desktop only (`hover: hover`).
- **CRT transitions:** View Transitions API, cross-document. Chapter nav triggers the effect.
- **Chapter captions on 02 and 03:** still placeholder — replace before those chapters go live.
- **`sitemap.xml` and `canonical` URLs:** hardcoded to `https://threepapermasks.com` — update if the domain differs.
