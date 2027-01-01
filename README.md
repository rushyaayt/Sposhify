# Sposhify — VYBEX Music Platform

<p align="center">
  <img src="build/icon.png" alt="Sposhify Icon" width="96" height="96" />
</p>

<p align="center">
  <strong>A modern, dark glassmorphic Windows desktop music player combining local lossless playback, legal free music streaming, a 10-band Web Audio DSP equalizer, local AI recommendations, and an interactive Music Universe.</strong>
</p>

<p align="center">
  <img alt="Platform" src="https://img.shields.io/badge/platform-Windows%2010%20%7C%2011%20(x64)-0078D6?style=flat-square" />
  <img alt="Electron" src="https://img.shields.io/badge/Electron-35-47848F?style=flat-square&logo=electron&logoColor=white" />
  <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white" />
  <img alt="SQLite" src="https://img.shields.io/badge/SQLite-sql.js%20WASM-003B57?style=flat-square&logo=sqlite&logoColor=white" />
  <img alt="License" src="https://img.shields.io/badge/license-MIT-1db954?style=flat-square" />
</p>

---

## Features

| Category | Capabilities |
| :--- | :--- |
| **Playback Engine** | Play/pause, next/previous, shuffle, repeat (`none` / `all` / `one`), seek bar, volume & mute, playback speed (`0.5x–2.0x`), smooth crossfade (`equal-power`, `linear`, `s-curve`, `0–12s`), and codec-aware gapless playback. |
| **Local Music Library** | Scan local folders and import `.mp3`, `.flac`, `.wav`, `.ogg`, `.oga`, `.opus`, `.m4a`, `.aac`, and `.webm` files with embedded metadata & album artwork extraction via `music-metadata`. Automatic background updates via `chokidar` folder watching. |
| **Persistent SQLite Storage** | Pure-WASM SQLite (`sql.js`) with atomic disk writes across 13 tables — remembers tracks, albums, artists, playlists, favorites, active queue, last playback position, volume, listening history, search history, downloads, and lyrics cache across restarts. |
| **Online Music Discovery** | Search and stream free, legally available music from **Audius** and **Internet Archive** (trending tracks, new releases, netlabels, and genre browsing) without accounts or paid subscriptions. |
| **Authorized Offline Downloads** | Download tracks **only** when authorized by the source (`downloadable: true` / Creative Commons / public domain). Stored locally with license metadata for full offline playback. |
| **10-Band Equalizer & Booster** | Dual-deck Web Audio API DSP graph with peaking `BiquadFilterNode` bands (`32Hz–16kHz`), preamp volume booster (`-12dB` to `+12dB`), `DynamicsCompressorNode` clipping protection, live spectrum visualizer, and 8 presets (*Flat, Bass Boost, Rock, Pop, Classical, Jazz, Electronic, Vocal*). |
| **Synchronized Lyrics** | Auto-loads local sidecar `.lrc` files or fetches time-synced lyrics from **LRCLIB**, with click-to-seek highlighting, manual `.lrc` import, and a pop-out floating **Desktop Lyrics** window. |
| **Mini Player & System Tray** | Compact always-on-top draggable Mini Player (`390×152`), transparent always-on-top Desktop Lyrics window, Windows System Tray menu, `MediaSession` metadata, and global media key shortcuts. |
| **Mood Selector & AI Mixes** | 9 moods (*Happy, Sad, Chill, Energetic, Romantic, Focus, Workout, Sleep, Party*) paired with a 100% local TF-IDF / cosine-similarity recommendation engine — no paid AI APIs required. |
| **Interactive Music Universe** | Canvas 2D constellation explorer where **genres are galaxies**, **artists are planets**, and **glowing paths connect similar artists**. Supports pan, zoom, artist profiles, and instant playback. |
| **Playlists & Spotify Metadata Import** | Unlimited playlists with custom artwork, track reordering, favorites/liked songs, M3U & JSON import/export, clipboard sharing, and **metadata-only** Spotify playlist import (URL, CSV, JSON, or text — matched against local files and legal free streams without bypassing DRM). |
| **Smart Search, Queue & Stats** | Search across titles, artists, albums, genres, and cached lyrics with filters and history; reorderable Smart Queue with AI suggestions; Radio mode; Sleep Timer; and local Listening Statistics (plays, time, top tracks, artists, and genres). |
| **Customization & Backup** | Dark and light themes, custom accent colors, dynamic album-art color extraction, glassmorphism, close-to-tray option, and local JSON Backup & Restore for playlists, favorites, watched folders, and settings. |

---

## Architecture

Sposhify follows a strict Electron security model (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`) with typed IPC validation via Zod and a custom media protocol for safe local audio/artwork streaming.

```text
Main Process (src/main/)
├── db/
│   ├── database.ts           # sql.js WASM adapter with debounced atomic flushes
│   ├── schema.ts             # 13-table relational SQLite schema
│   └── repositories/         # Tracks, folders, playlists, favorites, queue, settings, stats, search, downloads, lyrics
├── services/
│   ├── media-protocol.ts     # sposhify-media:// with path allowlist & HTTP 206 Range streaming
│   ├── scanner.ts            # music-metadata indexer & artwork extractor
│   ├── watcher.ts            # chokidar live folder watcher
│   ├── online-discovery.ts   # Audius & Internet Archive APIs + authorized-only downloads
│   ├── lyrics.ts             # Local .lrc + LRCLIB client + SQLite cache
│   └── backup.ts             # M3U/JSON playlists, metadata-only Spotify import, full backup/restore
├── windows/
│   └── window-manager.ts     # Main, Mini Player, Desktop Lyrics, Tray & global media keys
└── ipc/
    └── register-handlers.ts  # Zod-validated IPC handlers

Preload Bridge (src/preload/)
└── index.ts                  # Typed window.sposhify API via contextBridge

Renderer Process (src/renderer/src/)
├── audio/
│   ├── AudioEngine.ts        # Dual-deck Web Audio DSP graph & crossfade/gapless scheduler
│   └── dsp-math.ts           # Crossfade curves, gapless padding, shuffle & dB math
├── engine/
│   └── recommendations.ts    # Local TF-IDF / cosine-similarity recommender & Radio generator
├── store/                    # Zustand stores (player, library, settings)
├── components/
│   ├── layout/               # Custom titlebar & navigation sidebar
│   ├── player/               # Persistent bottom PlayerBar with live spectrum visualizer
│   ├── panels/               # Slide-over Smart Queue & Synchronized Lyrics drawer
│   ├── universe/             # Interactive Canvas 2D Music Universe
│   └── common/               # Reusable TrackRow with actions
└── pages/                    # Home, Discover, Search, Library, Playlist, Equalizer, Stats, Settings, Mini & Lyrics windows
```

### Web Audio DSP Signal Chain

```text
[Deck A <audio>] ─► deckGainA ┐
                              ├─► preampGain ─► 10-Band Peaking EQ (32Hz..16kHz, Q=1.41)
[Deck B <audio>] ─► deckGainB ┘        │
                                       ▼
                        DynamicsCompressorNode (limiter)
                                       │
                                       ▼
                                 AnalyserNode (visualizer)
                                       │
                                       ▼
                                  masterGain ─► AudioContext.destination
```

---

## Privacy & Local Data

- **No accounts, telemetry, or tracking.**
- All personal runtime data (SQLite database, listening history, watched folders, search history, playlists, cached artwork, and downloaded tracks) is stored locally on your machine under `%APPDATA%\sposhify\`.
- No personal data or API keys are bundled in the source repository or the Windows installer.

---

## Download & Install (Windows)

### Option 1: Direct Installer (Recommended — No Coding Needed)

1. Go to the [**GitHub Releases**](https://github.com/rushyaayt/Sposhify/releases/latest) page.
2. Download **`Sposhify Setup 1.0.0.exe`**.
3. Run the installer to set up Sposhify on Windows 10 or Windows 11 (x64) with desktop and Start Menu shortcuts.

> **Note:** Because this is an unsigned open-source build, Windows SmartScreen may show a warning on first launch — click **More info → Run anyway** to proceed.

### Option 2: Build & Run From Source

#### Prerequisites

- **Windows 10 or Windows 11** (x64)
- **Node.js 20+** and **npm**

#### Clone, Install & Run

```bash
git clone https://github.com/rushyaayt/Sposhify.git
cd Sposhify
npm install
npm run dev
```

#### Build & Package the Windows `.exe` Installer

```bash
npm run typecheck    # Verify TypeScript types (main, preload, renderer)
npm test             # Run Vitest unit & integration tests
npm run build        # Compile production bundles into out/
npm run package:win  # Build Windows NSIS installer into dist-release/
```

The generated installer and unpacked executable will be placed in:
- `dist-release/Sposhify Setup 1.0.0.exe` (NSIS installer)
- `dist-release/win-unpacked/Sposhify.exe` (portable unpacked app)

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Electron + Vite in development mode with hot reload |
| `npm run typecheck` | Type-check main/preload (`tsconfig.node.json`) and renderer (`tsconfig.web.json`) |
| `npm test` | Run the Vitest unit and integration test suite |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run build` | Build production bundles into `out/` via `electron-vite` |
| `npm run package:win` | Build and package the Windows NSIS installer into `dist-release/` |

---

## Testing

The test suite in `tests/` covers:
- **SQLite Repositories** (`database-repos.test.ts`): In-memory `sql.js` persistence for tracks, playlists, reordering, favorites, queue state, settings, and listening stats.
- **Media Protocol Security** (`media-protocol.test.ts`): URL encoding/decoding and strict path-traversal rejection.
- **Web Audio DSP Math** (`dsp-math.test.ts`): Equal-power/linear/S-curve crossfade gains, codec-specific gapless padding, shuffle index preservation, dB conversion, and 10-band EQ presets.
- **Local AI Recommendations** (`recommendations.test.ts`): Mood weighting, favorites ranking, Radio queue exclusion, and Smart Queue suggestions.
- **LRC & Formatting** (`lrc-and-format.test.ts`): Timestamped `.lrc` parsing, active-line lookup, and duration formatting.

Run all checks with:

```bash
npm run typecheck && npm test
```

---

## Legal & Open-Source Notice

Sposhify is designed to work exclusively with your own local music files and legally permitted streaming/metadata sources (**Audius**, **Internet Archive**, and **LRCLIB**). It does **not** bypass DRM, paid subscriptions, or licensing restrictions, and only enables offline downloads for tracks explicitly marked as downloadable by their source.

---

## License

MIT
