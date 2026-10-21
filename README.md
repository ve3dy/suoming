<p align="center"><img src="docs/avatar.png" alt="Suoming" width="128"></p>

<h1 align="center">Suoming · 鎖暝</h1>

<p align="center">An unofficial fan-made introduction site for Suoming from Wuthering Waves.<br>A single page built with Vite and plain HTML, CSS and JavaScript, with no framework.</p>

<p align="center"><a href="https://suoming.pages.dev"><b>suoming.pages.dev</b></a></p>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/desktop-hero.jpg" alt="Hero on desktop" width="100%"></td>
    <td width="50%"><img src="docs/screenshots/desktop-weapon.jpg" alt="Signature weapon on desktop" width="100%"></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/desktop-videos.jpg" alt="Videos on desktop" width="100%"></td>
    <td width="50%"><img src="docs/screenshots/desktop-fan-art.jpg" alt="Fan art on desktop" width="100%"></td>
  </tr>
</table>

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/phone-hero.jpg" alt="Hero on a phone" width="100%"></td>
    <td width="33%"><img src="docs/screenshots/phone-voices.jpg" alt="Voices on a phone" width="100%"></td>
    <td width="33%"><img src="docs/screenshots/phone-videos.jpg" alt="Videos on a phone" width="100%"></td>
  </tr>
</table>

## Tech stack

No framework and no CSS or UI library: one `index.html`, one stylesheet and a few ES modules, bundled by Vite.

### Build

| Tool | Version | Role |
|---|---|---|
| [Vite](https://vite.dev) | 8.3 | Dev server with hot reload, production bundling to `dist/` |
| `inline-icons` plugin (`vite.config.js`) | | Replaces `<i data-lucide>` and `<i data-si>` placeholders with inline SVG at build time, so no icon runtime ships |
| `share-urls` plugin (`vite.config.js`) | | Rewrites `og:image` and adds `og:url` as absolute URLs from `SITE_URL` for link previews |
| Node.js | 20.19+ / 22.12+ | Required by Vite 8 |

### Runtime libraries

| Package | Version | Used for |
|---|---|---|
| [`@esotericsoftware/spine-webgl`](https://esotericsoftware.com/spine-runtimes) | 4.2.120 | Plays the official Spine idle animation over the hero splash in WebGL. Loaded lazily after first paint, skipped on reduced motion and Save-Data |
| [`gsap`](https://gsap.com) | 3.15 | Hero entrance timeline and the armillary ring turning to each entry |
| [`lenis`](https://lenis.darkroom.engineering) | 1.3 | Smooth wheel scrolling, desktop pointers only (touch keeps native scrolling) |
| [`lucide`](https://lucide.dev) | 1.57 | Interface icons, inlined at build time |
| [`simple-icons`](https://simpleicons.org) | 16.35 | Brand icons (YouTube, X, TikTok, Instagram), inlined at build time |

### Fonts

| Font | Source | Used for |
|---|---|---|
| Imbue (variable, optical size) | [`@fontsource-variable/imbue`](https://fontsource.org/fonts/imbue) 5.3 | Condensed display headings |
| Spectral 300 / 400 / 500, italic | [`@fontsource/spectral`](https://fontsource.org/fonts/spectral) 5.3 | Body text and quotes |
| Spectral SC 500 | [`@fontsource/spectral-sc`](https://fontsource.org/fonts/spectral-sc) 5.3 | Small-caps labels and numerals |
| Noto Serif TC, SC and JP | Subset by `tools/cjk_fonts.py` into `src/fonts/*.woff2` | Chinese and Japanese text. Each file holds only the characters on the page, a few KB each |

All fonts are self-hosted, nothing is loaded from a font CDN.

### Hand-written modules

| File | What it does |
|---|---|
| `src/main.js` | The armillary ring (SVG geometry), entry tracking with `IntersectionObserver`, tick navigation, accessible tabs, the video player and deck with the EN / JP voice switch, the phone fan-art strip, the phone index panel (focus trap, Escape), viewport pinning on touch devices |
| `src/rain.js` | Canvas 2D rain that eases off when the last line is in view and comes back on scroll up |
| `src/live.js` | Spine scene setup. Downloads the atlas, skeleton and texture in parallel, decodes the texture off the main thread with `createImageBitmap` and uploads it to the GPU in strips across frames, so nothing stalls. The animation starts on the 4096px texture, and on large or dense screens whose GPU supports it (`MAX_TEXTURE_SIZE`) the 8192px one is swapped in once it arrives. Until the animation runs at full sharpness the hero sits under a copy of the splash with a Gaussian blur baked in (32 KB, preloaded, so it is also the first paint), which dissolves away while the animation plays. It pauses when the hero is off screen or the tab is hidden |

### Platform features

| Area | Used |
|---|---|
| CSS | Custom properties, Grid, `clamp()` fluid sizing, `color-mix()`, `aspect-ratio`, `writing-mode` for vertical CJK, `text-wrap`, scroll snap, `svh`/`lvh` units, `prefers-reduced-motion` |
| HTML | `<dialog>` for the video viewer, ARIA tabs (`role="tablist"`, `aria-selected`), `aria-pressed` toggles, `inert`, responsive images with `srcset`/`sizes` and `media`-scoped preloads |
| Video | YouTube embeds through `youtube-nocookie.com`. Nothing from YouTube loads until a video is clicked, and thumbnails are self-hosted |
| Images | WebP throughout. The hero splash ships at 2560px, 3840px and a portrait crop, chosen by screen size and density |

### Asset tooling (offline, optional)

| Tool | Used for |
|---|---|
| Python with [fontTools](https://github.com/fonttools/fonttools) + Brotli | Instancing the Noto Serif CJK variable fonts and subsetting them to WOFF2 |
| [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) (ncnn-vulkan, `realesrgan-x4plus-anime`) | 4x upscaling the official Spine atlas part by part |
| Node.js with `@esotericsoftware/spine-core` | Mapping the face parts of the skeleton onto the splash (`face_map.mjs`) |
| OpenCV, NumPy | Registering the Spine scene on the splash and repainting the face parts from it |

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
docs/               avatar and README screenshots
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

These are only needed to regenerate assets. The generated files are already committed.

```sh
python -m venv .venv
.venv/bin/pip install fonttools brotli numpy opencv-python
.venv/bin/python tools/cjk_fonts.py
```

`tools/cjk_fonts.py` rebuilds `src/fonts/` from the Noto Serif CJK variable fonts placed in `.work/fonts/`. Rerun it after changing any Chinese or Japanese text in `index.html`. The Spine atlas tools (`upscale_atlas.py`, `face_map.mjs`, `register_spine.py`) need the original source art, which is not in this repo.

## Credits

Wuthering Waves, Suoming and all official art, animation and video are © Kuro Games. Fan art belongs to the artists named on the page, and each piece links to its original post. This site is not affiliated with Kuro Games.
