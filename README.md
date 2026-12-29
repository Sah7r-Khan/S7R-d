<div align="center">

# S7R-d [Built Different] — Portfolio

**Saghir Ahmad** · Software Developer · Peshawar, Pakistan

[**🌐 Live site →**](https://sah7r-khan.github.io/S7R-d/)

</div>

---

A single-page portfolio for everything built under the **S7R-d [Built Different]** name:
Android & ADB tooling, telecom analytics, Windows automation and document workflows.

## Features

- Filterable, searchable grid of projects
- **6 colour themes** (Luxe Dark, Cyber, Ember, Ocean, Matrix, Light)
- Transparent, theme-matched logo
- Real-time: live Peshawar clock, rotating headline, live GitHub stats
- Contact cards (WhatsApp, call, Gmail, Microsoft, GitHub) with copy buttons
- Fully responsive, reduced-motion aware

## Run locally

Open `index.html` in any browser — no build step.

```
index.html      page
css/style.css   styles + themes
js/app.js       projects, themes, clock, contacts
assets/         logo, banners, favicon
```

## Deploy (GitHub Pages)

Already wired up. In **Settings → Pages → Build and deployment**, set **Source** to either:

- **GitHub Actions** — the included workflow (`.github/workflows/pages.yml`) deploys on every push, or
- **Deploy from a branch** → `main` / `root` — serves the files directly.

The site then goes live at **https://sah7r-khan.github.io/S7R-d/**.

## Contact

- 🌐 Portfolio: https://sah7r-khan.github.io/S7R-d/
- 💬 WhatsApp: [+92 311 9270763](https://wa.me/923119270763)
- ✉️ Email: [sgramdkhn@gmail.com](mailto:sgramdkhn@gmail.com)
- 🐙 GitHub: [@Sah7r-Khan](https://github.com/Sah7r-Khan)

<div align="center">
<sub>S7R-d [Built Different]</sub>
</div>

## Extra pages (`app.html`)

Services, Tools, Code Studio, Terminal, YouTube Videos, Media and Guides. English by default, with a Roman Urdu switch.

- YouTube: set your channel ID in `js/config.js`. Search uses the browser key in `js/config.js`; keep it restricted to this website and to YouTube Data API v3. Visitors may enter their own key instead.
- C, C++, Java, Go, Rust and other compiled languages are sent to wandbox.org (the visitor is asked first).
