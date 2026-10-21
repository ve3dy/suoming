<p align="center"><img src="docs/logo.png" alt="鎖暝 SUOMING" width="300"></p>

# Suoming · 鎖暝

An unofficial fan-made introduction site for Suoming from Wuthering Waves. It is a single page built with Vite and plain HTML, CSS and JavaScript, with no framework.

![Hero on desktop](docs/screenshots/desktop-hero.jpg)

| Signature weapon | Videos |
|---|---|
| ![Signature weapon](docs/screenshots/desktop-weapon.jpg) | ![Videos](docs/screenshots/desktop-videos.jpg) |

![Fan art](docs/screenshots/desktop-fan-art.jpg)

<p align="center">
  <img src="docs/screenshots/phone-hero.jpg" alt="Hero on a phone" width="250">
  <img src="docs/screenshots/phone-voices.jpg" alt="Voices on a phone" width="250">
  <img src="docs/screenshots/phone-videos.jpg" alt="Videos on a phone" width="250">
</p>

## Tech stack

| Part | Used |
|---|---|
| Markup, styles, scripts | Plain HTML, CSS (custom properties, grid, `color-mix`) and ES modules |
| Hero animation | [Spine WebGL runtime](https://esotericsoftware.com/spine-runtimes) 4.2 (`@esotericsoftware/spine-webgl`), playing the official idle animation |
| Motion | [GSAP](https://gsap.com) for the entrance and ring turns, a canvas rain layer (`src/rain.js`) |
| Smooth scroll | [Lenis](https://lenis.darkroom.engineering), desktop pointers only |
| Latin fonts | Imbue, Spectral and Spectral SC via [Fontsource](https://fontsource.org), self-hosted |
| CJK fonts | Noto Serif TC, SC and JP, subset to the exact characters on the page (`tools/cjk_fonts.py`) |
| Icons | [Lucide](https://lucide.dev) and [Simple Icons](https://simpleicons.org), inlined as SVG at build time by a Vite plugin, so no icon runtime ships |
| Video | YouTube embeds through `youtube-nocookie.com`, loaded only on click |

## Project layout

```
index.html          the whole page
src/
  main.js           ring, entries, tabs, video player, fan-art strip, menu, scroll
  live.js           Spine hero animation (loaded after first paint)
  rain.js           canvas rain
  styles.css        all styles
  cjk-fonts.css     @font-face for the subset CJK fonts
  fonts/            subset CJK fonts (woff2)
public/
  assets/           art, fan art, video thumbnails, Spine files, UI marks
  assets/provenance.json   source and changes for every shipped image
tools/              asset scripts (font subsetting, Spine atlas upscaling)
vite.config.js      icon inlining and absolute share URLs
docs/               logo and README screenshots
```

## Develop locally

Requires Node.js 20.19+ (or 22.12+).

```sh
npm install
npm run dev
```

Open http://localhost:5173.

## Build

```sh
SITE_URL=https://your.site npm run build
npm run preview
```

The build goes to `dist/`. `SITE_URL` turns `og:image` and `og:url` into absolute URLs, which Discord and X need for link previews. Without it the build still works and prints a warning.

## Asset tools (optional)

These are only needed to regenerate assets; the generated files are already committed.

```sh
python -m venv .venv
.venv/bin/pip install fonttools brotli pillow numpy opencv-python
.venv/bin/python tools/cjk_fonts.py
```

`tools/cjk_fonts.py` rebuilds `src/fonts/` from the Noto Serif CJK variable fonts placed in `.work/fonts/`. Rerun it after changing any Chinese or Japanese text in `index.html`. The Spine atlas tools (`upscale_atlas.py`, `face_map.mjs`, `register_spine.py`) need the original source art, which is not in this repo.

## Credits

Wuthering Waves, Suoming and all official art, animation and video are © Kuro Games. Fan art belongs to the artists named on the page; each piece links to its original post. This site is not affiliated with Kuro Games.
