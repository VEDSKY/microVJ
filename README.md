# microVJ

Live video sampler and mixer for VJ performances: 64 pads, a dual-window
operator console + clean projector output, MIDI mapping, master effects,
transitions and glitch — plain ES modules, zero runtime dependencies, and
nothing ever leaves the browser.

[![Live demo](https://img.shields.io/badge/live_demo-microvj.playnflate.net-2ea44f?style=flat-square)](https://microvj.playnflate.net/)
[![CI](https://github.com/VEDSKY/microVJ/actions/workflows/ci.yml/badge.svg)](https://github.com/VEDSKY/microVJ/actions/workflows/ci.yml)
[![License: PolyForm Noncommercial 1.0.0](https://img.shields.io/badge/license-PolyForm_Noncommercial_1.0.0-c9a227?style=flat-square)](LICENSE)

**Live demo → <https://microvj.playnflate.net/>** — open it, press
**IMPORT CLIPS** and drop in your own videos. Files are played locally from
`blob:` URLs and are never uploaded anywhere.

![microVJ operator console](docs/screenshots/operator-console.png)

*Operator console: 64-pad performance grid, clip library, mixer and a live
MASTER OUT preview of the projector.*

> **License in one line:** free for any noncommercial use — including **paid
> live shows and installations** — but the software itself may not be sold or
> hosted commercially. See [LICENSE](LICENSE).

## ✨ Features

### Core Features
- **64 Video Pads** (8x8 grid) with drag & drop loading
- **Dual Window Architecture**: Operator console + clean projector output
- **Pad Editor**: loop, in/out points, speed, opacity, volume, colour group and MIDI note
- **Video Browser**: search filter, remove clips from the library
- **Workspace Preparation**: built-in benchmark profiles the machine and gates
  heavy features so nothing harms performance
- **Live Monitoring**: FPS, render quality, active layers, glitch state and
  signal status in the top bar
- **MIDI Integration**: note mapping for pad triggering + CC mapping for effects
- **Dynamic Mixer**: Automatic channel creation with opacity, mute and solo control
- **Master Effects**: Color correction, filters, geometry transforms
- **Video Transitions**: Fade, crossfade, wipe, zoom, slide effects
- **Keyboard Shortcuts**: Full keyboard control for fast workflow
- **Project Management**: Save/load projects to localStorage

### Video Controls
- Loop mode
- In/Out points
- Playback speed (0.25x - 4x)
- Opacity control
- Volume control
- Color group assignment

### Master Effects
**Color Correction:**
- Brightness
- Contrast
- Saturation
- Hue Rotate

**Filters:**
- Blur
- Grayscale
- Sepia
- Invert

**Geometry:**
- Zoom
- Rotate
- Position
- Flip

## 🚀 Getting Started

### Installation
This app uses native ES modules, so it must be served over HTTP (opening
`index.html` directly via `file://` will not work).

1. Open a terminal in the project folder
2. Start a local server:
   ```bash
   npm start
   # or: python3 -m http.server 8080
   # or: npx serve .
   ```
3. Open `http://localhost:8080/` in a modern browser (Chrome/Edge recommended)
4. Allow MIDI access when prompted (optional)

### Deployment (virtual hosting)
The app is pure static files, so deployment is a curated copy plus an Apache
`.htaccess` (ES-module MIME types, gzip, caching):

```bash
npm run build      # produces dist/ and validates imports/references
npm run preview    # serve the built dist/ at http://localhost:8080
```

Upload the **contents** of `dist/` to the site root (`public_html`, `www`, …).
Videos are never uploaded — they are picked locally in the browser. See
[DEPLOY.md](DEPLOY.md) for details. HTTPS is required for Web MIDI.

### Basic Workflow

#### 1. Load Videos
- Click **SELECT FILES** or drag & drop video files
- Supported formats: MP4, WebM, OGG, MOV
- Videos appear in the browser panel

#### 2. Assign to Pads
- Drag video from browser to any pad
- Or double-click video to assign to selected pad
- Pad shows video thumbnail and duration

#### 3. Play Videos
- Click pad to play
- Use keyboard shortcuts (1-8, Q-I, A-K, Z-M)
- Use MIDI controller (after mapping)

#### 4. Open Projector
- Click **PROJECTOR** button in top bar
- Or press `P` key
- Projector window opens (can be fullscreened)

#### 5. Mix & Control
- Adjust channel opacity in mixer
- Apply master effects in right panel
- All changes sync to projector in real-time

## 📚 Documentation & demo

| Resource | Where |
|----------|-------|
| **Live demo** | <https://microvj.playnflate.net/> |
| **User guide** | <https://microvj.playnflate.net/docs/> — HTML sources in [`docs/`](docs/) |
| **Technical documentation** | <https://microvj.playnflate.net/tech-docs/> — HTML sources in [`tech-docs/`](tech-docs/) |
| **Deployment** | [DEPLOY.md](DEPLOY.md) |
| **Contributing** | [CONTRIBUTING.md](CONTRIBUTING.md) |

The documentation pages are plain static HTML and ship with the app:
`npm run build` copies `docs/` and `tech-docs/` into `dist/`.

## ⌨️ Keyboard Shortcuts

### Playback
| Key | Action |
|-----|--------|
| `1-8` | Play pads 1-8 |
| `Q-I` | Play pads 9-16 |
| `A-K` | Play pads 17-24 |
| `Z-M` | Play pads 25-32 |
| `Space` | Stop all videos |
| `Tab` | Select next pad |

### Navigation
| Key | Action |
|-----|--------|
| `Arrow Keys` | Select pad |
| `Enter` | Play selected pad |

### Editing
| Key | Action |
|-----|--------|
| `[` / `]` | Set In/Out points |
| `Ctrl+C` / `Ctrl+V` | Copy/Paste pad |
| `Delete` | Clear selected pad |

### Control
| Key | Action |
|-----|--------|
| `F11` | Fullscreen operator |
| `P` | Open/focus projector |
| `M` | MIDI Learn mode |
| `G` | Toggle master glitch |

## 🎹 MIDI Setup

### Connect MIDI Controller
1. Connect USB MIDI controller
2. Reload page if needed
3. "MIDI" indicator lights up when connected

### Map Notes to Pads
1. Click a pad to select it
2. Open the **PAD EDITOR** tab and click **LEARN NOTE**
3. Press a note on your MIDI controller — the pad stores the note (number and
   note name are shown)
4. **CLEAR** removes the mapping; a note can only drive one pad at a time

### Map CC to Effects
1. Click **MIDI LEARN MODE** button
2. Click any ⚡ icon next to effect parameter
3. Move a knob/fader on your MIDI controller
4. Icon changes to 🎛️ when mapped
5. Repeat for other parameters

## 🎨 Master Effects

Access effects in the right panel > **EFFECTS** tab.

All effects support MIDI CC mapping:
- Click MIDI indicator (⚡)
- Move MIDI control
- Real-time parameter control

## 🧭 Workspace Preparation

On the first launch (and whenever the display or hardware signature changes) the
console opens **WORKSPACE PREPARATION** and runs a ~2 second benchmark. It can be
re-opened at any time from the **WORKSPACE** button or by clicking the **PERF**
chip in the monitor strip.

The benchmark measures the real rendering paths used by the app:

- **system checks** — BroadcastChannel, Canvas 2D, WebGL, Web MIDI, localStorage
  and H.264 decoding
- **compositing cost** — repeated 1280×720 layer draws
- **canvas filter cost** — blurred + colour-corrected draws
- **every glitch pass** — shift, RGB split, noise, scanlines, wave, pixelate on
  the projector's 640×360 CPU buffer
- **frame rate** — a short `requestAnimationFrame` sample

The result is a device profile (`HIGH` / `MEDIUM` / `LOW`, 0–100 score) that is
cached in localStorage for 12 hours. Applying it:

- caps the projector's internal compositing resolution
  (1920×1080 / 1600×900 / 1280×720)
- sets the adaptive-quality floor and the preview frame rate
- enables only the glitch types that fit the measured frame budget — the rest
  are disabled and marked “(slow)” in the EFFECTS tab
- clamps the master blur range to a value the device handles well
- disables the glitch toggle entirely if even the cheapest pass is too slow
  (keyboard `G` and MIDI triggers respect the same gate)

## 📊 Monitoring

The top-bar monitor strip is fed by the projector over BroadcastChannel twice a
second (falls back to the operator's local frame rate when no projector is
open):

| Chip | Meaning |
|------|---------|
| `PROJ` | projector link (ON/OFF) |
| `SIGNAL` | projector has a live image (LIVE/WAIT) |
| `FPS` | projector frame rate (or operator UI FPS when offline) |
| `QUAL` | adaptive render quality in percent |
| `LAYERS` | drawable output layers |
| `FX` | active glitch type (`OFF` when disabled) |
| `PERF` | cached device tier + benchmark score (click to open preparation) |

Chips that do not fit are hidden responsively; the operator layout is grid-based
so buttons never move or overlap on resize.

## 🎬 Projector Output

The projector window shows clean video output without any UI elements.

![Projector output](docs/screenshots/projector.png)

*Projector window: the composited frame only — no controls, no overlays once a
clip is live (the WAITING FOR SIGNAL message appears only when nothing is
playing).*

**Features:**
- Full canvas compositing
- Layer-based mixing
- Real-time master effects (colour, blur, geometry)
- Transitions between clips (see below)
- Automatic aspect ratio handling
- Live MASTER OUT preview in the operator console
- **WAITING FOR SIGNAL...** overlay whenever the canvas has no image (nothing
  playing and no transition running); it disappears with the first presented
  frame and returns as soon as the output goes idle again

**Sync:**
- Uses BroadcastChannel API
- Sub-50ms latency
- Bi-directional communication

## 💾 Project Management

### Save Project
- Click **SAVE** button
- Saves to browser localStorage
- Includes all settings and mappings
- Note: Video files are NOT saved

### Load Project
- Click **LOAD** button
- Restores all settings
- Re-import videos manually

### Export / Import Project
- **EXPORT .vjproj** downloads the current session as a JSON `.vjproj` file
- **IMPORT .vjproj** restores a previously exported session
- Note: video files are never embedded — re-import them manually

## 🏗️ Architecture

### Module layout (native ES modules)
```
index.html            Operator console — loads js/app.js
projector.html        Projector output — loads js/output/projector.js
styles.css            Operator styles
projector.css         Projector styles

js/
  app.js              Operator orchestrator (bootstrap)

  core/               Shared infrastructure
    config.js         Constants + default state (single source of truth)
    protocol.js       BroadcastChannel message types shared by both windows
    utils.js          formatTime, clamp, throttle, midiNoteName
    event-bus.js      Publish/subscribe bus
    state.js          Central state + mutation helpers
    storage.js        localStorage save/load, .vjproj export/import, scenes

  media/              Media input and pixel effects
    video.js          Video loading (metadata + thumbnail) + clip URL refcounts
    glitch.js         Glitch pixel effects (used by the projector)

  live/               Performance engine
    pads.js           Pad grid, drag & drop, playback, progress ticker
    mixer.js          Mixer channels (opacity / mute / solo)
    effects.js        Master effects + glitch UI wiring
    midi.js           Web MIDI (note triggering + CC mapping)

  ui/                 Operator interface
    ui.js             Tabs, shortcuts, command line, library, scenes
    monitor.js        Live performance monitor (top-bar strip)
    benchmark.js      Workspace preparation benchmark + device profile
    workspace.js      Workspace preparation modal + feature gating

  output/             Projector link, preview and output pipeline
    bridge.js         BroadcastChannel sync with the projector window
    preview.js        MASTER OUT preview canvas (receives frames from projector)
    projector.js      Projector bootstrap (window wiring + operator link)

    projector/        Projector output pipeline (one concern per module)
      settings.js     Render constants + default output profile
      state.js        Shared projector runtime state
      dom.js          Projector DOM refs + canvas resize
      status.js       Status line + WAITING FOR SIGNAL overlay
      capabilities.js Benchmark output profile (caps) + gating
      transitions.js  Transition config + easing helpers
      layers.js       Video layer lifecycle, playback, audio, channel updates
      draw.js         fitContain + cached canvas filter string
      glitch-pass.js  CPU glitch buffer + pixel pass
      preview.js      MASTER OUT preview stream to the operator
      stats.js        Frame-rate sampling + PROJECTOR_STATS
      renderer.js     Scene compositor, render loop, adaptive quality
      commands.js     Operator → projector command dispatcher

selftest.html         Browser self-test: generates test clips and asserts that
                      drawing, effects and transitions work
smoke.html            Fast UI wiring smoke test (pads, pad editor, search,
                      shortcuts, glitch toggle); no media required
```

### Notes
- The operator does **not** decode videos for playback — output happens only in
  the projector window. This removes the previous double-decoding.
- Clip object URLs are reference-counted (library + every pad that uses the
  clip); a URL is revoked only when the last reference is removed, and all
  remaining URLs are released on unload. Long sessions no longer accumulate
  decoded blobs.
- Projector `<video>` elements are kept off-screen instead of `display: none`:
  some browsers stop producing frames for hidden media, which would blank the
  canvas.
- Pad progress is computed from elapsed time (no second `<video>` element).
- The projector composites into an internal "scene" canvas capped at 1920×1080
  and then blits it to the visible canvas, so master effects stay cheap on
  large displays. If compositing regularly exceeds the 60 fps budget the scene
  resolution is reduced automatically (down to 50 %) and restored once there is
  headroom again.
- The CPU glitch pass runs on a separate 640×360 software-backed buffer
  (`willReadFrequently`), not on the full scene, and is capped at ~30 passes per
  second — between passes the last glitched frame is shown. This removes the
  old GPU→CPU→GPU readback and per-frame allocations that made glitch mode
  freeze the projector.
- When nothing is on screen and no transition is running, the render loop skips
  compositing entirely (an idle projector costs almost no CPU).
- At most two outgoing layers are kept alive for a transition, and layers
  without a decoded frame are disposed immediately — rapid pad triggering no
  longer piles up video decoders.
- Layers are drawn as long as they have a decoded frame, so a paused video (out
  point, end of clip) keeps its last frame on screen instead of going black.
- Video playback always starts muted, which is never blocked by the browser's
  autoplay policy; the volume is restored automatically once the projector
  window has a user gesture (click anywhere in it). A periodic retry recovers
  the picture if the browser suspends background media.
- The operator's **MASTER OUT** canvas receives small raw pixel frames from the
  projector over BroadcastChannel (~8 fps) and blits them with a cached
  `ImageData` buffer — no JPEG encoding/decoding in either window.

### Transitions
Transitions are rendered by the projector between the *outgoing* layer and the
incoming one; the outgoing video element keeps playing until the transition
ends, so crossfades move on both sides.

| Type | Behaviour |
|------|-----------|
| Cut | Instant switch (outgoing is disposed immediately) |
| Fade | Outgoing fades to black, then the incoming fades in |
| Crossfade | Both layers are mixed with eased alpha |
| Wipe Left / Right | Incoming is revealed with a moving clip rectangle |
| Zoom | Incoming scales up from 1.6× while fading in |

Duration and easing (`linear`, `ease-in`, `ease-out`, `ease-in-out`) come from
the TRANSITIONS tab. The clock starts only when the incoming clip has a frame,
so a slow-loading file does not eat the transition.

### Self-test
Open `http://localhost:8080/selftest.html` in the browser after starting the
server. The page records two short test clips, drives the real operator UI and
the projector inside iframes, and prints a PASS/FAIL list covering:

- drawing on the projector canvas
- brightness / grayscale / hue effects (through the operator sliders)
- glitch (button, type selection, animation)
- crossfade, fade and wipe transitions
- autoplay/background-pause recovery
- the operator MASTER OUT preview
- the projector **WAITING FOR SIGNAL...** overlay (hidden while live, shown when
  the output goes idle)

`smoke.html` is a faster companion check that needs no media: it opens the
operator in an iframe and verifies pad rendering, the pad editor (colour /
opacity), library search, the glitch toggle, clipboard and in/out shortcuts,
CLEAR ALL, the BPM beat indicator and the workspace overlay.

### Technology Stack
- **No frameworks** - Pure vanilla JavaScript
- **HTML5 Video API** - Video playback
- **Canvas API** - Compositing & effects
- **BroadcastChannel API** - Window sync
- **Web MIDI API** - MIDI integration
- **File API** - Video loading
- **localStorage** - Project storage

## 🎯 Performance Tips

1. **Video Formats**: Use H.264 MP4 (or WebM) for best compatibility
2. **Resolution**: 1080p recommended, 4K may lag — the projector downsamples to fit
3. **Glitch mode**: runs its CPU pass at ~30 fps on purpose (stable instead of
   freezing); leave it off between drops if the machine is weak
4. **Browser**: Chrome/Edge perform best
5. **Hardware Acceleration**: Ensure it's enabled in browser settings
6. **Adaptive quality**: if compositing is slow the scene resolution is lowered
   automatically (down to 50 %); it recovers by itself once the load drops.
   The workspace benchmark sets the ceiling and the quality floor per device.
7. **Workspace profile**: the benchmark disables effects (glitch types, extreme
   blur) that measured outside the frame budget — re-run it from the WORKSPACE
   button after changing hardware or displays
8. **Idle output**: with nothing playing the projector skips compositing
   entirely, so leaving it open between sets costs almost nothing

## 🐛 Troubleshooting

### Videos Won't Play
- Check browser console for errors (the projector window shows the same status
  messages as overlays)
- Ensure video format is supported
- Try converting to H.264 MP4
- Check browser autoplay policies — the projector starts clips muted to get
  around them; click the projector window once to enable audio

### MIDI Not Working
- Ensure MIDI device is connected before opening page
- Refresh page after connecting MIDI
- Check browser MIDI permissions

### Projector Not Syncing
- Close and reopen projector window
- Ensure both windows are in same origin
- Check browser console for errors

### Performance Issues
- Close other browser tabs
- Reduce number of simultaneous videos
- Lower video resolution
- Disable hardware-intensive effects

## 🎨 UI Customization

The operator UI is built from a small token set in `styles.css`:

```css
:root {
    --accent: #e6b25b;        /* primary actions + active states */
    --selected: #8ab4ff;      /* pad selection */
    --bg: #0b0c0f;            /* app background */
    --surface: #171a20;       /* cards, pads, controls */
    --font-ui: 'Manrope', system-ui, sans-serif;
    --font-display: 'Julius Sans One', 'Manrope', sans-serif;
    --font-brand: 'Special Gothic Expanded One', 'Manrope', sans-serif;
}
```

All three fonts are loaded locally from `fonts/` (no external font CDN).
Tabs, dropdowns, combobox/autocomplete, switches, modals and toasts are
custom components defined in `styles.css` and wired in `js/ui/ui.js`.

## 📝 Command Line

Type commands in the command line at the bottom:

- `help` - Show available commands
- `clear` - Clear output
- `stop` - Stop all videos
- `bpm <value>` - Set BPM (40-240)
- `save` - Save project
- `load` - Load project
- `export` - Export current project as .vjproj

## 🔮 Future Features

- Timeline recording
- Audio-reactive effects
- Webcam input
- Screen capture
- NDI output support
- WebGL shader effects
- Real-time collaboration
- .vjproj export/import
- Scene manager
- More transition types

## 🤝 Contributing

Contributions are welcome: bug reports, feature ideas, documentation fixes and
pull requests. The repository is set up for the standard **fork → topic branch →
pull request** flow:

1. Fork the repo and clone your fork.
2. `git switch -c fix/my-change`
3. Make the change, run `npm run build` (CI runs the same checks) and the
   browser tests (`smoke.html`, `selftest.html`).
4. Push and open a pull request against `main`.

The pull request template lists the checks, and CI builds `dist/` and verifies
every module import and asset reference on your branch. See
[CONTRIBUTING.md](CONTRIBUTING.md) for code conventions, the project layout and
the maintainer checklist for enabling branch protection, and
[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for community rules.

Found a security problem? Please report it privately — see
[SECURITY.md](SECURITY.md) instead of opening a public issue.

By submitting a pull request you agree that your contribution is licensed under
the project license below (noncommercial terms plus the live-use permission).

## 📄 License

MicroVJ is released under the
[**PolyForm Noncommercial License 1.0.0**](LICENSE) plus an
**Additional Permission** for live use (see below). The full text is in
[LICENSE](LICENSE); this summary is informal and the license text governs.

- ✅ **Allowed:** use, run, copy, study, modify, extend, rebrand and redistribute
  the project for **any noncommercial purpose** — personal projects, study,
  research, experiments, hobby work, education, charities, public institutions.
- ✅ **Allowed:** **paid live work with the app** — VJ sets, concerts, festivals,
  clubs, theatre, dance, streams, video installations and exhibitions, including
  commissioned, ticketed and sponsored ones, client/agency work where MicroVJ
  is the tool — and monetizing the recordings/streams of that output. This is
  the "Additional Permission" in the license.
- ✅ **Allowed:** fork it, rewrite any part of it, add or remove features and
  publish your version — provided it stays noncommercial and keeps the license
  terms (or the license URL) and the `Required Notice:` line.
- ❌ **Not allowed:** commercializing the **software itself** — selling it or a
  modified version, paid app-store builds, paid hosted/managed services
  (SaaS, cloud rendering, paid support), selling template/preset packs that
  contain it, bundling it into a commercial product, hardware or SDK.
  This requires a separate written commercial license from the copyright holder.
- ❌ **Not allowed:** relicensing the project under other terms (MIT, GPL, …) or
  stripping the license notice.

Need a commercial license for the app itself? Contact the author to discuss
terms.

Third-party assets keep their own licenses: the fonts in `fonts/` (Manrope,
Julius Sans One, Special Gothic Expanded One) are licensed under the
[SIL Open Font License 1.1](https://openfontlicense.org) — see the `OFL.txt`
files next to each font.


## 🙏 Credits

Inspired by:
- PLAYNFLATE Media Lab
- samelectronics - metamodern gravity eaters and experimental dreamers
- VEDSKY - inventor of electronic insanity

Sample footage in the screenshots: [Blender open movies](https://www.blender.org/)
(CC BY 3.0), [MDN sample videos](https://developer.mozilla.org/) (CC0) and
[test-videos.co.uk](https://test-videos.co.uk/) / [jell.yfish.us](http://jell.yfish.us/).

---

**Built with ❤️ for the VJ community**
