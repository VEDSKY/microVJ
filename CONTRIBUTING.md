# Contributing to MicroVJ

Thanks for taking the time to improve MicroVJ. Bug reports, feature ideas,
documentation fixes and pull requests are all welcome.

## Ground rules

1. **License.** The project is released under the
   [PolyForm Noncommercial License 1.0.0](LICENSE). By opening a pull request
   you confirm that you wrote the code you are submitting (or have the right to
   submit it) and you agree to license it to the project under the same terms.
   The **software itself** may not be commercialized (sold, paid hosted
   services, bundled into commercial products); using it for **paid live
   shows, installations and client work is explicitly allowed** — see the
   "Additional Permission" in [LICENSE](LICENSE).
2. **No commercial / paid dependencies.** MicroVJ is a dependency-free, vanilla
   ES-module app. Do not add npm runtime packages, CDN `<script>` tags, hosted
   services, analytics or telemetry. `node` is only used by the build scripts
   (`build.mjs`, `verify-dist.mjs`).
3. **Keep the two-window architecture.** The operator console and the projector
   communicate only through the message protocol in `js/core/protocol.js`
   (BroadcastChannel). Do not add ad-hoc channels or `localStorage` polling for
   live state.
4. **Respect the performance gates.** Features that cost frames must be enabled
   through the device profile produced by `js/ui/benchmark.js` /
   `js/ui/workspace.js`, the same way glitch types and the scene resolution cap
   are. A pull request that makes the projector slower on MEDIUM/LOW devices
   will not be merged.

## Getting started

You need a modern browser (Chrome or Edge recommended; Web MIDI needs HTTPS or
`localhost`) and Node 18+ for the build scripts only.

```bash
git clone https://github.com/<your-account>/<repo>.git
cd <repo>
npm start          # python3 -m http.server 8080 -> http://localhost:8080
```

There is no bundler and no dev server: edit files in `js/`, `styles.css` or
`index.html` and reload the page. `npm run build` is only needed to produce the
deployable `dist/`.

### Project layout

| Path | Contents |
|------|----------|
| `js/core/` | config, state, event bus, cross-window protocol, storage, utils |
| `js/live/` | pads, mixer, effects and MIDI handling |
| `js/media/` | video loading/playback and the glitch pipeline |
| `js/output/` | projector bridge, projector renderer, operator preview |
| `js/ui/` | operator UI, monitor strip, benchmark, workspace preparation |
| `js/app.js` | bootstrap that wires the modules together |

## Workflow

1. Fork the repository and clone your fork.
2. Create a topic branch from `main`:

   ```bash
   git switch -c fix/pad-editor-opacity
   ```

   Use a prefix: `feat/`, `fix/`, `perf/`, `docs/`, `refactor/`, `chore/`.
3. Make your change. Keep it focused on one topic; unrelated cleanups belong in
   a separate pull request.
4. Run the checks below.
5. Commit with a short, imperative message that names the area:

   ```
   projector: keep last frame after the out point
   ui: fix pad editor opacity slider on narrow screens
   docs: document the transition easing options
   ```

   Scopes mirror the layout: `core`, `live`, `media`, `output`, `ui`, `build`,
   `docs`.
6. Push to your fork and open a pull request against `main`. The PR template
   lists the checks; CI (`.github/workflows/ci.yml`) builds `dist/` and verifies
   every module import and asset reference on your branch.
7. Address review comments by pushing more commits — no need to force-push
   (maintainers squash on merge unless asked otherwise).

`main` is protected by a repository ruleset: direct pushes — for maintainers
too — are rejected, a pull request needs an approving review, a green `build`
check and resolved conversations, and the approval must be renewed if you push
after receiving it.

## Checks before opening a pull request

```bash
npm run build      # build.mjs + verify-dist.mjs: imports and asset refs resolve
npm run preview    # optional: serve the built dist/ and click through it
```

Manual pass in the browser:

- `http://localhost:8080/smoke.html` — fast, media-free UI check.
- `http://localhost:8080/selftest.html` — records two short clips and drives
  the real operator + projector (effects, glitch, transitions, MASTER OUT,
  the WAITING FOR SIGNAL overlay). It needs the browser to allow synthetic
  media; read the PASS/FAIL list it prints.
- Load a couple of MP4/WebM clips, trigger pads, open the projector (`P`),
  switch a few transitions and toggle glitch.

## Style

- Vanilla ES modules only. Every module starts with a comment and `'use strict';`.
- 4 spaces, single quotes, semicolons — match the surrounding file.
  `.editorconfig` and `.gitattributes` keep LF and UTF-8.
- Do not commit `dist/`, `*.zip`, `node_modules/` or OS junk (`._*`, `.DS_Store`);
  `.gitignore` already covers them.
- Update `README.md` (and `DEPLOY.md` / the pages in `docs/`, `tech-docs/`) when
  user-visible behaviour changes.
- New source files may carry the license header:

  ```js
  // MicroVJ — PolyForm Noncommercial 1.0.0 + live-use permission (see LICENSE).
  'use strict';
  ```

## What makes a good pull request

- A short description of the problem and the fix, plus screenshots or a GIF for
  UI changes.
- A note on performance if you touched the render loop, effects or the glitch
  pipeline (measured FPS on the projector before/after helps).
- Tests: at minimum the checks above; if you fixed a bug, explain how you
  reproduced it without the fix.
- Small, reviewable commits and no unrelated formatting noise.

## Code of Conduct

Participation is covered by [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Maintainer checklist — publishing and enabling contributions

These are one-time steps performed on GitHub after the first push
(the GitLab equivalents are given in brackets):

1. Create an **empty** repository (no README, no license) and push:

   ```bash
   git remote add origin git@github.com:<owner>/<repo>.git
   git push -u origin main
   ```

2. **Settings → General → Features**: keep *Issues* and *Pull requests* on
   (enable *Discussions* if you want a place for ideas). [GitLab: *Merge
   requests* enabled.]
3. **Settings → Branches → Add branch protection rule** for `main`:
   *Require a pull request before merging*, *Require approvals: 1*, *Require
   status checks to pass* with the `CI / build` check — so nobody (including
   you) can push broken code to `main`. [GitLab: *Protected branches* →
   `main`, *Allowed to merge: Maintainers*, *Pipelines must succeed*.]
4. **Settings → Actions → General**: allow Actions to run workflows (CI needs
   it). Pull requests from forks then get an automatic build check.
5. **Settings → About**: add a description and topics
   (`vj`, `video`, `midi`, `canvas`, `live-performance`, `vanilla-javascript`).
   Optionally enable **private vulnerability reporting** under *Code security*.
6. `.github/ISSUE_TEMPLATE/` and `.github/PULL_REQUEST_TEMPLATE.md` are already
   in the repo and are picked up automatically; edit them freely.

