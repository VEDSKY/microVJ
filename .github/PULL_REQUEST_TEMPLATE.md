## What does this change?

<!-- One paragraph: the problem, the fix and anything reviewers should know. -->

## Related issue

<!-- e.g. Closes #12 -->

## Type of change

- [ ] Bug fix
- [ ] New feature / effect / transition
- [ ] Performance improvement
- [ ] Refactor (no behaviour change)
- [ ] Documentation / build

## How was it tested?

- [ ] `npm run build` passes (build + import/asset verification)
- [ ] `smoke.html` passes
- [ ] `selftest.html` passes
- [ ] Manual check: pads, mixer, projector, transitions, glitch
- [ ] MIDI tested (controller / note names)

Browser and version:
OS:
Projector open during testing:
Measured FPS before / after (if the render path changed):

## Checklist

- [ ] I wrote this code (or have the right to submit it) and license it under
      the project's [PolyForm Noncommercial 1.0.0](../LICENSE) terms
- [ ] No new runtime dependencies, CDNs, analytics or paid services
- [ ] Cross-window state still goes through `js/core/protocol.js`
- [ ] Expensive features are gated by the device benchmark where needed
- [ ] `dist/`, `*.zip` and `node_modules/` are not included
- [ ] README / docs updated for user-visible changes
