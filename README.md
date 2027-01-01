# bPod

Minimalist, iPhone-first offline music player PWA inspired by the classic iPod and Apple's Liquid Glass design language. Built for distraction-free offline listening to locally owned audio files—including Quranic recitations and nasheeds—with zero accounts, subscriptions, or cloud dependencies.

**Version:** `1.0.5` · Built by **BiletLabs**

---

## Features

- **Pure Click Wheel Control**: Non-touch upper glass display paired with a persistent rotary Click Wheel that drives the entire app:
  - **Rotate Clockwise / Anticlockwise**: Next / Previous track on Player; scroll lists on Menu, Library, Playlists, and Settings with elastic boundary feedback.
  - **Center Button**: Play / Pause on Player; Select / Open / Import / Toggle on list screens.
  - **Top (12 o'clock)**: Menu / Back.
  - **Left / Right (9 & 3 o'clock)**: Previous / Next track (hold to rewind / fast-forward `10s`).
  - **Bottom (6 o'clock, list mode)**: Global Play / Pause.
- **Tactile & Mechanical Feedback**: Synthesized Web Audio classic iPod wheel clicker sound + native iOS switch / Android vibration haptics (toggleable in Settings).
- **Offline Audio Library (IndexedDB)**:
  - Multi-file import supporting `MP3`, `M4A`, `AAC`, `WAV`, and `FLAC` stored as raw binary `Blob`s (never Base64).
  - Zero-dependency metadata & embedded cover art extraction (ID3v2, MP4/M4A atoms, FLAC Vorbis comments) with filename fallbacks and content-fingerprint duplicate detection.
  - Persistent storage requests (`navigator.storage.persist()`) and quota tracking.
- **iPhone PWA Optimizations**:
  - Single persistent `<audio>` element with synchronous next-track preloading for smooth lock-screen playback.
  - Media Session API integration with preloaded Retina artwork for Dynamic Island & Lock Screen controls.
  - Apple Music–style headphone / audio output pill indicator.
  - Dark `apple-touch-startup-image` launch screens across iPhone SE through iPhone 16 Pro Max.
  - Automatic PWA updates via Angular Service Worker (`PwaUpdateService`) without interrupting active playback.

---

## Tech Stack

- **Angular 20** (standalone components, Signals, `OnPush`) + **TypeScript**
- **Tailwind CSS v4** + custom Dark Liquid Glass CSS tokens
- **GSAP** (rotary dial tracking, edge-safe list scrolling, splash & track transitions)
- **Lucide Icons** + self-hosted **Manrope** & **Inter** WOFF2 fonts (with native Apple SF Pro first on iPhone)
- **Native Browser APIs**: HTML Audio, Media Session, Web Audio, IndexedDB, Pointer Events, Storage API, Angular Service Worker

---

## Project Structure

```text
src/
  app/
    core/
      services/
        audio.service.ts
        audio-output.service.ts
        database.service.ts
        haptic.service.ts
        library.service.ts
        media-session.service.ts
        metadata.service.ts
        playlist.service.ts
        pwa-update.service.ts
        settings.service.ts
        storage.service.ts
        wheel-navigation.service.ts
      utils/
        format.util.ts
        wheel-list.util.ts
    models/
      playlist.model.ts
      settings.model.ts
      track.model.ts
    ui/
      index.ts
      layout/
        click-wheel.component.ts
        splash-screen.component.ts
        top-bar.component.ts
      components/
        album-artwork.component.ts
        audio-output-pill.component.ts
        empty-state.component.ts
        list-row.component.ts
        page-header.component.ts
        progress-bar.component.ts
        scroll-rail.component.ts
        track-row.component.ts
      pages/
        player/player.page.ts
        menu/menu.page.ts
        library/library.page.ts
        playlists/playlists.page.ts
        settings/settings.page.ts
  styles/
    fonts.css
    glass.css
    tokens.css
```

---

## Development

```bash
npm install
npm start        # Local dev server (http://localhost:4200)
npm run build    # Production PWA build -> dist/bpod/browser
```

---

## Deploy to Vercel

`vercel.json` is preconfigured for Angular 20 (`dist/bpod/browser`), SPA rewrites, and `no-cache` headers for Service Worker updates:

```bash
vercel --prod
```

To install on iPhone: open the deployed HTTPS URL in **Safari → Share → Add to Home Screen**.
