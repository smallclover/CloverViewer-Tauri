<div align="center">
  <img src="public/logo.png" width="120" alt="CloverViewer — open-source Windows image viewer and screenshot tool">
  <h1>CloverViewer-Tauri — Open-Source Windows Image Viewer &amp; Screenshot Tool (Tauri 2)</h1>
  <p>
    <a href="README.md">中文</a> · <b>English</b> · <a href="README.ja.md">日本語</a>
  </p>
  <p>
    A free, lightweight Windows app for browsing images and capturing/annotating screenshots — rebuilt with <a href="https://tauri.app">Tauri 2</a> from the original <a href="https://github.com/smallclover/CloverViewer">CloverViewer</a> (Rust + egui).<br>
    Rust backend + Web frontend (Vite + TypeScript), with a built-in <a href="https://modelcontextprotocol.io">MCP Server</a>.
  </p>
  <p>
    <img src="https://img.shields.io/github/v/release/smallclover/CloverViewer-Tauri?display_name=tag&sort=semver&color=2E7D32" alt="Latest release">
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="License: MIT"></a>
    <img src="https://img.shields.io/badge/platform-Windows-blue" alt="Platform: Windows">
    <img src="https://img.shields.io/badge/Tauri-2-FFC131" alt="Built with Tauri 2">
    <img src="https://img.shields.io/badge/MCP-Server-9C29AC" alt="MCP Server">
  </p>
  <p>
    <a href="https://github.com/smallclover"><img src="https://img.shields.io/badge/Author-smallclover-green" alt="Author: smallclover"></a>
    <a href="https://smallclover.github.io/CloverViewer-Tauri/"><img src="https://img.shields.io/badge/Landing%20page-view%20online-2E7D32" alt="CloverViewer landing page"></a>
  </p>
</div>

---

## 📖 Introduction

CloverViewer-Tauri is a **free, open-source Windows image viewer and screenshot tool** built with **Tauri 2**. It is the next-generation reimplementation of the original [CloverViewer](https://github.com/smallclover/CloverViewer) (egui/eframe version) — **with a complete UI overhaul**: the Rust-native egui interface is replaced by a modern, custom, frameless interface built on the Web (Vite + TypeScript + Canvas). It looks and feels brand new. On top of feature parity, it adds a **built-in MCP Server**, letting AI clients such as Claude Desktop call the screenshot capability directly. Lightweight and fast, it packs image browsing, multi-monitor screenshot capture, annotation, and OCR into one portable Windows app.

## 🎯 Who It Is For

*   **Anyone replacing the built-in viewer**: free, open source, no ads, no bundled extras, no account or sign-in.
*   **Anyone documenting bugs or writing guides**: multi-monitor capture with one-click rectangle, arrow, text and mosaic annotations; press Enter to copy. More annotations are available in image editing.
*   **Anyone who needs long screenshots**: stitch chat logs, full web pages, long lists, logs or code diffs into one tall image.
*   **Anyone extracting text from the screen**: use Windows OCR or the optional local high-accuracy engine for Chinese, English and Japanese; select blocks, edit and copy text without uploading images.
*   **Anyone letting AI see the screen**: the built-in MCP Server lets Claude Desktop and other MCP clients list monitors, take screenshots and read text.

## ✨ Features

### 🖼️ Image Viewer

*   **Dual view modes**: grid view (thumbnails) and single-image view (large image)
*   **Large folders stay smooth**: virtualized grid scrolling with bounded thumbnail concurrency, request deduplication, and caching; queued work that leaves the visible range is skipped
*   **Folder browsing**: opening a folder loads all images automatically; sorting and thumbnail-size controls appear only when images are available; F5 / Ctrl+R refreshes the folder while preserving the current image and grid position, and saving a copy in the same folder updates the list
*   **Quick navigation**: ←/→ to switch; the current image takes priority over bounded adjacent-image preloading. Images transition smoothly after decoding, and rapid switching cannot display an obsolete selection
*   **Nearby image previews**: a floating strip at the bottom of single-image view shows the current image and up to two neighbors on each side; click to switch images. The current item is larger, and narrow windows allow horizontal scrolling. The button before the filename in the status bar shows or hides the strip, remembers your choice and stays in sync with Settings → View without reserving separate canvas space
*   **Smooth zoom**: wheel zoom, actual size and fit-to-window use smooth transitions; continuous scrolling stays centered on the cursor and dragging takes over immediately. Sensitivity is adjustable and reduced-motion preferences are respected. Fit-to-window uses an arrow cursor, and draggable views use a hand cursor
*   **Drag & drop open**: drag images or a folder directly into the window
*   **Image properties**: name / path / dimensions / size / modified time + EXIF (camera, ISO, aperture, shutter speed, focal length, lens), with an option to open the containing folder
*   **Right-click menu**: copy image, copy path, view, edit image
*   **LAN sharing**: right-click an image to create a temporary link and QR code for devices on the same network to preview or download; configure its lifetime and one-download expiry in Settings
*   **Rotate & flip**: R to rotate, H/V to flip
*   **Image editing**: enter from the right-click menu or Ctrl+E; crop, rotate, annotate (rectangle, ellipse, arrow, pen, mosaic, text), select/delete and undo/redo. Cropping offers a rule-of-thirds grid, edge and corner handles and selection movement; the exterior is dimmed while retaining its colors. Releasing the mouse smoothly centers and fits the retained area, with a stable scale during dragging. The bottom toolbar shows active-tool parameters; Save options provides format, output scale, save a copy and overwrite. Overwriting and discarding unsaved edits use an in-app confirmation. Small previews enlarge automatically up to 2×; wheel and button zoom, fit, 100%, and Space/middle-button panning are supported. Zoom controls share the bottom dock; in crop mode the frame stays fixed while zooming or panning the image to adjust the composition. Edits made while saving still require confirmation before exit. Exports are static and omit original EXIF/ICC data; JPEG uses 90% quality with white behind transparent pixels. Crop changes remain a draft until Enter applies or Esc cancels; image rotation has its own button. Reselect shapes and text to move or rotate them with corner handles; pen and mosaic strokes stay fixed. Text is adjustable immediately after entry. Reset all edits can be undone; contextual controls align above the drawing tools and hide when nothing is selected. New stroke, text, arrow and mosaic sizes are converted using the current preview scale; tool changes retain size choices.

*   **Frames and watermarks**: Open a screenshot in the viewer to beautify it in the image editor. Pick Clean Share, light/dark Mac windows, a minimal browser, black gallery, natural wood or instant photo, then choose background colors and small/medium/large padding. Presets determine corners, shadows and frame details. Text and PNG logo watermarks offer size, opacity, nine-position placement and dragging. Live previews share annotation zoom and bottom save controls; each beautification round is one undo step, with revert, hold-to-compare and personal presets. Optionally apply a preset to new screenshots. Open a scrolling capture in the viewer before editing it. Decoration is limited to 24 million pixels and 32767 px per side.

### 📸 Screenshot & Annotation

*   **Selection appearance**: classic black-and-white dashes by default; Settings → Screenshot offers custom colors with dashed or solid lines, and a darker exterior mask makes the selection clearer
*   **Multi-monitor support**: stitches a virtual-desktop screenshot across screens; prepares the capture window in the background, transfers raw pixels directly, and aligns the window and content area before showing the capture to reduce delay and occasional image compression. The background stays static while dragging the selection; masks, borders and the magnifier update independently to reduce full-image redraws. Exports retain the original pixels. When displays, their arrangement or DPI change, the overlay is rebuilt and checked before showing; frames from an obsolete layout are discarded. The toolbar stays on the selection’s monitor, wrapping on narrow screens; moving the pointer across monitors does not move the toolbar. Capture accepts input immediately after opening, including when the main window was active before the Alt shortcut.
*   **Scrolling capture (long screenshot)**: select a scrollable region and scroll at your own pace; each frame is registered by overlapping pixels and only verified new content is appended. Detected fixed headers are kept from the first frame and footers from the last accepted frame. Fixed sidebar texture is ignored during registration, but sidebars are not automatically cropped out; selecting just the article body is recommended. The result can be copied, saved to Desktop, or opened in the viewer. Experimental auto-scroll can be enabled in settings, where the app probes which scroll method the target accepts (wheel message / synthetic wheel / PageDown / scrollbar) and scrolls for you. Enter finishes capture and opens the preview; Esc cancels and discards the capture, including while mouse input passes through to the target
*   **Annotation tools**: rectangle, ellipse, arrow, pen, mosaic, text. Regular captures offer rectangle, arrow, text and mosaic with the default color and sizes; other tools and settings are available in image editing. stroke, font and block sizes are set independently in original image pixels (px), retaining each size when switching tools during a session. Image editing adapts initial sizes and presets to the preview scale so annotations stay clear on large images shown smaller; resizing the window preserves chosen sizes and existing annotations. Screenshots and image editing share a transparent text box with visible circular corner markers that resizes to fit its content. Mosaic uses a brush-size ring and continuous strokes over fixed blocks sampled from the original image, keeping the preview consistent after releasing the mouse. Mosaic blocks on transparent images use an opaque backing to cover original details; unpainted areas retain transparency
*   **Explanation annotations**: Image editing supports consecutive number badges, rectangle highlights (30% opacity), and solid covers. Badge size is independent; undo allows reusing a number, while deleting a badge keeps other labels stable. Highlights and covers can be drawn over existing annotations and support undo, deletion and export. Solid covers fill opaque pixels in the exported result; editing retains the source image
*   **Capture toolbar**: after selecting, a single row shows rectangle, arrow, text, mosaic, text recognition, Quick Save and Copy. Annotations use the default color and sizes; colors, sizes and other annotation tools are available in image editing
*   **Magnifier color picker**: shown before and during region selection, then hidden once selected; hold **Alt** over the canvas to temporarily show coordinates and pixel colors. **Alt+C** (customizable) copies the color
*   **Undo/Redo**: Ctrl+Z / Ctrl+Y
*   **Capture modes**: Start a countdown from Capture → Delayed capture, the tray, or **Alt+Shift+D**. The default is 5 seconds. Choose 3, 5, or 10 seconds in Settings → Screenshot. A new capture request replaces the previous countdown, and the main window and tray let you check the remaining time and cancel. Capture last region takes fresh pixels and selects the regular screenshot region last successfully copied, saved or opened during this run, with editing and cancellation still available. Changed monitor identity, layout, resolution or DPI requires a new selection; restarting clears the remembered region
*   **Export**: Enter copies to the clipboard; Ctrl+S quickly saves and Ctrl+Shift+S saves as PNG for regular captures, with Quick Save and Copy buttons on the toolbar. Settings → Screenshot selects a shared save folder for regular and scrolling captures (Desktop by default). Quick Save avoids existing filenames; cancelling Save As keeps the selection. Regular captures close immediately after a successful copy or save; on failure the selection and annotations remain for a retry
*   **OCR text recognition**: Windows OCR by default, with automatic or explicit Chinese/English/Japanese selection, original detail preservation and gentle enhancement for empty results. Settings → Text recognition offers an optional PP-OCRv5 download and manual engine switching or removal (about 154 MiB to download, 98 MiB installed; models and runtime are not bundled). Both engines run locally; copy or temporarily edit results in the viewer. After downloading, a Downloaded indicator distinguishes ready components from the active engine. Right-click a local image to recognize its text. Screenshot OCR preserves solid masks and mosaics and opens those same pixels in the viewer.
*   **Block selection linked to the image**: read OCR by paragraph or line; click, Ctrl+click or drag a rectangle on the image to select recognized lines. Select individual characters in the sidebar, edit one paragraph, and copy selected blocks or all text with joined paragraphs or original line breaks. Blocks and full text share edits; highlights follow zoom, rotation and flips, and narrow windows use a stacked layout. Edits and selection stay in the current session; line mode provides a fallback for complex layouts.

### 🤖 MCP Server (New)

A built-in [Model Context Protocol](https://modelcontextprotocol.io) server that exposes the screenshot capability to AI clients:

*   **stdio mode**: `CloverViewer.exe --mcp` (independent single-instance process)
*   **HTTP mode**: `CloverViewer.exe --mcp-http --token <secret> [--port 3000]` (streamable HTTP at `/mcp`, local-only; requests must include `Authorization: Bearer <secret>`)
*   **Tools**: `list_monitors`, `take_screenshot`, `get_screenshot`, `ocr_screenshot`, and `delete_screenshot`. Screenshots can target the active window, a monitor, all monitors, or a region. By default they return image content and structured metadata for vision-capable clients; request `delivery: "path"` or `"both"` only when the client can access the MCP server's local filesystem.

Wire it up in Claude Desktop's `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "clover-viewer": {
      "command": "C:\\Path\\To\\CloverViewer.exe",
      "args": ["--mcp"]
    }
  }
}
```

### ⚙️ System Features

*   **Trilingual UI**: 简体中文 / English / 日本語, switchable on the fly; synchronizes the page language and adapts settings descriptions and editing controls to narrow windows
*   **Light/dark theme**: follow system / dark / light; settings and image editing share rounded dropdown menus with mouse and keyboard selection; system-theme changes apply immediately
*   **Interface scale**: defaults to 100%; choose 110% / 125% / 150% in Settings → Appearance & pet. The viewer and screenshot interface update immediately and remember your choice; screenshots keep their original pixel dimensions
*   **Title-bar menus**: File (open image, open folder, settings) / Capture (screenshot, scrolling screenshot, capture settings) / Help (shortcuts, check for updates, about). F1 opens a two-column shortcut guide; click elsewhere or press Esc to close a menu
*   **Global hotkey**: default **Alt+S** to summon the screenshot (available from tray; customizable)
*   **System tray**: optionally minimize to tray on close; the right-click menu provides the main window, screenshot, scrolling screenshot, settings and quit. Menu language and capture-hotkey hints follow your settings
*   **Launch on startup**: writes `HKCU\...\Run` registry; `--startup` argument silently starts into tray
*   **Single instance**: named mutex prevents repeated launches
*   **Config compatibility**: shares `%APPDATA%\CloverViewer\config.json` with the egui version (falls back next to the exe for portable mode)
*   **Desktop pet**: Displays a Live2D character with idle, blink, periodic nod, and mouse-follow behavior; it can be dragged, scaled from 60% to 200% in Settings, and automatically hides during screenshots. Right-click for screenshot, scrolling capture, main window, or quit.
*   **Window character decorations**: Settings → Appearance & pet offers Off, A “Bottom-right companion”, or B “Top-right peek”, with a 60%–140% size slider. Transparent characters follow the main window and let clicks pass through; they hide when maximized, full screen, or capturing screenshots, and are controlled separately from the desktop pet.
*   **Settings panel**: Full-page settings with eight searchable categories: General, Appearance & pet, Image viewing, Capture, Text recognition, Hotkeys, LAN sharing, and Updates & cache. Search category names, group names or individual options; OCR downloads, engine selection, window decoration and sharing rules have dedicated sections
*   **Temporary cache management**: Settings → Updates & cache shows the count and size of temporary PNGs created when opening ordinary screenshots, long screenshots or OCR results in the viewer under `%TEMP%\CloverViewer`, lets you set a retention period (7 days by default, cleaned on startup) or clear by age on demand; this does not clear thumbnails or MCP screenshot storage. Read and deletion failures include diagnostics; partial failure is not reported as a successful cleanup.
*   **Software updates**: checked manually; persistent download progress and errors identify each stage, network downloads get up to three attempts, and installation starts only after signature verification

## 🖼️ Supported Formats

PNG · JPEG · GIF · BMP · WebP · TIFF (.tif / .tiff) · AVIF

## 🔧 Tech Stack

| Layer | Technology |
|---|---|
| Framework | [Tauri 2](https://tauri.app) |
| Frontend | Vite · TypeScript · Canvas |
| Screenshot | xcap |
| OCR | Windows.Media.Ocr (default); optional PP-OCRv5 + ONNX Runtime download |
| MCP | rmcp + axum (streamable HTTP) |
| Images | image · imageproc · kamadak-exif |
| System integration | global-shortcut · single-instance · tray · winreg |

## 📦 Installation

Download `CloverViewer_x.y.z_x64-setup.exe` from [Releases](https://github.com/smallclover/CloverViewer-Tauri/releases) (NSIS installer, per-user install requires no admin rights). You can also use the portable `CloverViewer.exe` directly.

## 🛠️ Build from Source

Prerequisites: [Rust](https://www.rust-lang.org/tools/install) + Node.js 24.x (compatible with the currently locked dependencies) + an installed WebView2 Runtime.

```shell
npm install

# Dev mode
npm run tauri dev

# Debug build
cd src-tauri && cargo build

# Release + NSIS installer
npm run tauri build
# Output: src-tauri/target/release/cloverviewer-tauri.exe
#         src-tauri/target/release/bundle/nsis/CloverViewer_x.y.z_x64-setup.exe
```

> **Note for users in China:** the first `tauri build` downloads the NSIS archive and `nsis_tauri_utils.dll` from GitHub and caches them under `%LOCALAPPDATA%\tauri\NSIS`. Check the current Tauri CLI output for the exact filenames. If the download stalls, set up a mirror:
>
> ```shell
> # PowerShell (current session)
> $env:TAURI_BUNDLER_TOOLS_GITHUB_MIRROR = "https://gh-proxy.com/https://github.com"
> npm run tauri build
> ```
>
> If the mirror is unavailable, manually download the two files above, unzip the zip, put the contents into `%LOCALAPPDATA%\tauri\NSIS\`, and place the DLL under its `Plugins\x86-unicode\` folder to skip the download.

## ⌨️ Shortcuts

### Image Viewer

| Shortcut | Function |
|--------|------|
| ← / → | Previous / Next |
| Mouse-wheel | Zoom (single-image view) |
| Ctrl+O | Open folder |
| Ctrl+Shift+O | Open image |
| Ctrl+E | Edit current image |
| F5 / Ctrl+R | Refresh the current folder and preserve position; prevent page reload while editing |
| Space + Drag / Middle Drag | Pan the editing preview or OCR image |
| F1 | Open shortcut guide |
| Tab | Switch grid / single-image view; move focus inside preview controls |
| Esc | Return to grid; cancel a crop draft; otherwise leave editing, asking first if changes are unsaved |
| Enter | Apply a crop draft; commit text and adjust it |
| 0 / 1 | Fit to window / actual size |
| R / H / V | Rotate / flip horizontally / flip vertically |

### OCR result panel

| Action | Function |
|--------|----------|
| Click image text / Ctrl+click | Select a block / add or remove blocks |
| Drag a rectangle on the image | Select intersecting recognized lines |
| Check sidebar blocks / drag across text | Select entire blocks / individual characters |
| Ctrl+C | Copy highlighted characters first; otherwise copy selected blocks |
| Space+drag / middle-button drag | Pan the image in OCR text-selection mode |
| Esc | Cancel dragging or editing → clear selection → close the result panel |

Image selection uses recognized lines or blocks; sidebar text supports character selection. Edited paragraphs copy as complete blocks so old lines cannot leak into the output. Switch to Lines when paragraph grouping is unsuitable.

### Screenshot Tool

| Shortcut | Function |
|--------|------|
| **Alt+S** (customizable) | Global screenshot |
| **Alt+Shift+S** (customizable) | Enter scrolling capture: select a region or click a window, then click Start or press Enter; manual scrolling is the default, with experimental auto-scroll available in Settings |
| **Alt+Shift+D** (customizable under Settings → Hotkeys) | Start the configured countdown, then enter regular capture |
| Esc | Cancel screenshot / cancel scrolling capture and discard its content / close result preview |
| Enter | Copy a regular screenshot; start scrolling capture / finish and preview; copy from result preview |
| Ctrl+S / Ctrl+Shift+S | Quick Save / Save As PNG for regular captures |
| Delete | Delete selected annotation |
| Ctrl+Z / Ctrl+Y | Undo / Redo |
| **Alt** (hold) | Temporarily show the screenshot magnifier |
| **Alt+C** (customizable) | Copy magnifier center color |

## 🔄 Relation to the Original

*   Original egui version: [CloverViewer](https://github.com/smallclover/CloverViewer) (eframe + full-Rust UI)
*   This repo: Tauri 2 reimplementation; **a complete UI generation overhaul** — a custom frameless window built with the Web stack (HTML/CSS/TS) instead of the original egui native controls
*   Configuration files are interchangeable

## ❓ FAQ

### Is CloverViewer free? Can I use it commercially?

The code owned by this repository is free and open source under the [MIT license](LICENSE): personal use, internal company use and derivative work are all fine as long as the copyright notice is kept. The Live2D components and character assets bundled with the desktop pet have separate terms; see the [third-party notices](THIRD_PARTY_NOTICES.md) before public distribution.

### Which Windows versions are supported?

Windows 10 and 11 with WebView2 Runtime installed. The installer is a per-user NSIS package that needs no administrator rights, and the portable `CloverViewer.exe` works as well.

### Does it upload my images or screenshots?

There is no automatic upload to third-party services. Image browsing, capture, annotation, long-screenshot stitching and OCR all happen locally; there is no account system and no usage data collection. A LAN share you create temporarily lets devices on the same network access the image using its link. When you enable MCP, screenshots can be delivered to your connected AI client. Software updates contact GitHub Releases only when you press “Check for updates” under Settings → Updates & cache → Software updates, then download an installer after confirmation; there is no background auto-check. High-accuracy OCR components contact ModelScope and GitHub only when you request a download in Settings; recognition images are not uploaded.

### Does scrolling capture work in every app?

Not guaranteed. The default flow is **manual-scroll-first**: you scroll at your own pace and the app registers each frame, appending only verified new content. Auto-injected scrolling is an experimental setting that is off by default. Sticky headers, animated or dynamic content lower the success rate, and anything already captured is kept when it stops or fails.

### How is it different from other screenshot tools?

It combines an image viewer and a screenshot annotator in one free, open-source app, and ships an MCP Server so AI clients can call capture and OCR directly. Scrolling capture follows a "real frames + overlap registration" approach: every pixel in the output comes from an actual captured screen frame rather than an estimate.

### How does it relate to the original CloverViewer (egui)?

This repository is the Tauri 2 reimplementation: Rust backend plus a Web frontend (Vite + TypeScript + Canvas), replacing egui native controls with a custom frameless window. Configuration files are interchangeable and share `%APPDATA%\CloverViewer\config.json`.

### How do I let Claude Desktop take screenshots?

Configure `CloverViewer.exe --mcp` in `claude_desktop_config.json` as described in the [MCP guide](docs/mcp-guide.md); the client can then call `list_monitors`, `take_screenshot`, `get_screenshot`, `ocr_screenshot` and `delete_screenshot`.

## 📚 Documentation

| Document | Contents |
|----------|----------|
| [MCP guide](docs/mcp-guide.md) | Setup, tool parameters, typical workflows, privacy and limits |
| [Architecture and directories](docs/architecture.md) | Frontend / Rust backend responsibilities, data flow and maintenance boundaries |
| [OCR engines and optional components](docs/ocr.md) | Recognition languages, high-accuracy downloads and removal, local inference, sizes and licenses |
| [Scrolling capture V2 design](docs/scroll-capture-v2.md) | Manual-scroll-first invariants, modules and verification |
| [Software updates and release signing](docs/auto-update.md) | Manual updates, signing keys, GitHub Secrets and update verification steps |
| [Desktop pet assets](docs/desktop-pet-rigging.md) | Live2D model locations, runtime behavior and export checks |
| [Screenshot selection optimization validation](docs/screenshot-selection-smoothness-validation.md) | Recorded behavior and drawing checks, and limits of desktop validation |
| [Source file size guidelines](docs/code-size-guidelines.md) | Split thresholds, exceptions and current baseline |
| [Release process](docs/release.md) | Maintainer runbook: version prep, preflight, build, publish, post-release verification and rollback |
| [Repository SEO and metadata checklist](docs/seo.md) | Maintainer notes: keyword placement, topics/description, Pages and release checks |
| [Changelog](CHANGELOG.md) | User-visible changes per release |
| [Landing page](https://smallclover.github.io/CloverViewer-Tauri/) | Feature overview, FAQ and download entry point |

## 📝 Changelog

User-visible changes for each release live in [CHANGELOG.md](./CHANGELOG.md).

## 📄 License

Repository-owned code: [MIT License](LICENSE). See [third-party notices](THIRD_PARTY_NOTICES.md) for the terms that apply to bundled components and desktop-pet assets.
