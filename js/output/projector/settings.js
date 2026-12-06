// VJ SAMPLER — projector constants and default output profile.
// Values that used to be scattered through the render loop live here so the
// compositor, the glitch pass and the preview stream share one budget.
'use strict';

export const MAX_SCENE_WIDTH = 1920;
export const MAX_SCENE_HEIGHT = 1080;

// The CPU glitch pass works on this small software-backed buffer — never on the
// full-resolution scene. 640×360 keeps the per-pixel loops cheap enough for
// 30 fps even on modest hardware.
export const GLITCH_SCENE_WIDTH = 640;
export const GLITCH_SCENE_HEIGHT = 360;
export const GLITCH_INTERVAL = 33; // ms between CPU glitch passes (≈30 fps)

// Adaptive quality: the scene resolution is scaled down automatically when the
// compositor cannot keep up (weak GPU / big display) and restored when it can.
export const MIN_QUALITY = 0.5;
export const QUALITY_SAMPLE_MS = 700;   // how often the quality is re-evaluated
export const QUALITY_SLOW_MS = 24;      // composite time that triggers a downscale
export const QUALITY_FAST_MS = 11;      // composite time with enough headroom to upscale
export const QUALITY_STEP_DOWN = 0.15;
export const QUALITY_STEP_UP = 0.1;

// At most this many outgoing layers are kept alive during transitions. Rapid
// pad triggering used to pile up decoders and stall the projector.
export const MAX_OUTGOING = 2;

// How long a freshly triggered video may take to produce a frame before the
// transition clock starts anyway (slow disk / network sources).
export const INCOMING_WAIT_MS = 4000;

// Frames pushed to the operator's MASTER OUT preview canvas.
export const PREVIEW_INTERVAL = 120; // ms (≈8 fps)
export const PREVIEW_WIDTH = 320;
export const PREVIEW_HEIGHT = 180;

// Runtime output profile supplied by the operator's workspace benchmark.
// Defaults match the previous fixed behaviour, so a projector opened without a
// profile still renders exactly as before.
export const DEFAULT_CAPS = Object.freeze({
    sceneWidth: MAX_SCENE_WIDTH,
    sceneHeight: MAX_SCENE_HEIGHT,
    minQuality: MIN_QUALITY,
    glitchInterval: GLITCH_INTERVAL,
    previewInterval: PREVIEW_INTERVAL,
    glitchEnabled: true,
    glitchTypes: null,
    tier: 'auto'
});
