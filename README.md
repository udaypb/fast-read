<div align="center">

<a href="https://www.readfast.live">
  <img src="docs/images/banner.svg" alt="ReadFast — one word at a time" width="100%" />
</a>

<br />

**Read faster without your eyes ever leaving the center of the screen.**

[![Live](https://img.shields.io/badge/▶_Try_it-readfast.live-e9cf9b?style=for-the-badge&labelColor=1a1722)](https://www.readfast.live)
&nbsp;
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)

[✨ Features](#-features) · [🎬 Demo](#-demo) · [⌨️ Shortcuts](#️-keyboard-shortcuts) · [🚀 Quick start](#-quick-start) · [🧱 Architecture](#-architecture)

</div>

---

## 📖 What is ReadFast?

ReadFast is a free, minimalist **RSVP speed reader** (Rapid Serial Visual Presentation). Instead of moving your eyes across lines of text, words are flashed one at a time between two calm guide bars, with the **focus letter highlighted in red** so your gaze stays locked in one spot.

Paste an article or drop in a PDF, and ReadFast splits it into bite‑sized **reels** you can swipe through like short videos, set over animated backgrounds that keep you engaged.

<div align="center">
  <img src="docs/images/showcase.png" alt="ReadFast screens: import dialog, reading view, settings panel" width="100%" />
  <sub>📥 Import text or PDFs &nbsp;·&nbsp; 👁️ Read with a fixed focus point &nbsp;·&nbsp; 🎛️ Tune chunking, reel length and backgrounds</sub>
</div>

## ✨ Features

| | |
|---|---|
| 🎯 **Fixed focus point** | Words appear in the same spot with an optimal‑recognition letter in red, so your eyes stop jumping around. |
| 📄 **PDF & text import** | Paste text or upload a PDF (up to 10 MB). Extraction runs in the browser with `pdf.js`. |
| 🎞️ **Reels** | Long documents are split into short, swipeable reels. Choose **Short / Medium / Long** reel length. |
| 🔢 **Word chunking** | Show **1, 2 or 3 words** per flash depending on how you like to read. |
| ⚡ **Adjustable pace** | Start at 250 WPM and speed up or slow down as you go. |
| 🌌 **Animated backgrounds** | Calming WebGL scenes (Net, Fog, Waves, Birds, Halo, Globe…) plus cartoon, satisfying and gameplay‑style video loops. |
| 💾 **Picks up where you left off** | Uploaded documents and your current reel are saved locally in your browser. |
| 📱 **Mobile first** | Portrait reel layout, touch controls and a slide‑up settings sheet. |
| 🔒 **Private by default** | Text processing happens in a Web Worker on your device. No account needed. |

## 🎬 Demo

<div align="center">
  <img src="docs/images/demo.gif" alt="ReadFast reading a passage one word at a time" width="320" />
</div>

## ⌨️ Keyboard shortcuts

| Key | Action |
|:---:|---|
| <kbd>Space</kbd> | ▶️ Play / ⏸️ pause |
| <kbd>←</kbd> / <kbd>→</kbd> | ⏪ Step back / ⏩ forward a word |
| <kbd>↑</kbd> / <kbd>PgUp</kbd> | ⬆️ Previous reel |
| <kbd>↓</kbd> / <kbd>PgDn</kbd> | ⬇️ Next reel |

## 🚀 Quick start

> **Requires** Node.js 18+ and npm.

```bash
git clone https://github.com/udaypb/fast-read.git
cd fast-read
npm install
npm run dev          # → http://localhost:5173
```

Build for production:

```bash
npm run build        # type-check + bundle into dist/
npm run preview      # serve the production build locally
```

<details>
<summary>⚙️ <b>Optional configuration</b></summary>

<br />

| Variable | Purpose |
|---|---|
| `VITE_BACKGROUND_ASSET_BASE_URL` | Base URL for the video background files (served from S3 in production). |
| `READFAST_BACKGROUND_BUCKET` / `AWS_REGION` | Used by `npm run backgrounds:sync` and `npm run backgrounds:check`. |

Background videos aren't committed to git. Put them in `assets/backgrounds/` and sync them with `npm run backgrounds:sync`. See [`assets/backgrounds/README.md`](assets/backgrounds/README.md) for the file names.

</details>

<details>
<summary>🖥️ <b>Optional API server</b></summary>

<br />

`server/` holds an Express + TypeScript service that can condense text into reels with an OpenAI‑compatible LLM (for example a local Ollama model, configured in `server/config/llm.yaml`) and pick backgrounds that suit the content.

```bash
npm --prefix server install
npm run server:dev     # watch mode
npm run server:build && npm run server:start
```

It ships as a Docker image to Cloud Run through `cloudbuild.yaml`.

</details>

## 🧱 Architecture

```text
fast-read/
├── 🧠 src/
│   ├── reader/        # Tokenizer → Grouper → Reader (timing & playback engine)
│   ├── processing/    # PDF extraction, Web Worker text processing, reel render model
│   ├── ui/            # ReelsPlayer, SettingsPanel, ImportDialog, Backgrounds…
│   ├── storage/       # Local session persistence
│   └── main.ts        # App wiring + keyboard controls
├── 🌐 public/         # SEO landing pages, favicons, sitemap
├── 🖥️ server/         # Optional Express API (LLM condense, backgrounds, TTS experiments)
├── ☁️ infra/cdktf/    # Terraform (CDKTF) for GCP infrastructure
└── 🎬 scripts/        # Background S3 sync + social ad generators
```

```mermaid
flowchart LR
    A[📋 Paste text / 📄 PDF] --> B[pdf.js extract]
    B --> C[🧵 Web Worker<br/>tokenize + group]
    A --> C
    C --> D[🎞️ Reels]
    D --> E[👁️ RSVP Reader<br/>focus letter + WPM timing]
    E --> F[🌌 Animated background]
```

**Built with:** TypeScript · Vite · Tailwind CSS · pdf.js · GSAP · Three.js + Vanta.js · p5.js · Vercel Analytics

---

<div align="center">

Made with ☕ and ⚡ by [@udaypb](https://github.com/udaypb) · **[readfast.live](https://www.readfast.live)**

If ReadFast helps you read more, consider leaving a ⭐

</div>
