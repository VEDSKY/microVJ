// VJ SAMPLER — projector runtime state shared by the split modules.
// A single mutable object keeps the renderer, layers and operator commands in
// sync without passing a dozen values through every call.
'use strict';

import { DEFAULT_MASTER_EFFECTS, DEFAULT_TRANSITION, clone } from '../../core/config.js';

export const STATE = {
    channels: [],            // live layers, indexed by mixer channel index
    outgoing: [],            // layers kept alive while a transition fades them out
    masterEffects: clone(DEFAULT_MASTER_EFFECTS),
    transition: { ...DEFAULT_TRANSITION },
    activeTransition: null,  // { type, easing, duration, start, createdAt }
    glitchSignature: '',
    time: 0,
    lastPreviewAt: 0,
    lastRetryAt: 0,
    fps: 60,
    lastFrameAt: 0,
    lastStatsAt: 0,
    hasSignal: false,
    operatorConnected: false,
    // Render loop bookkeeping
    idle: false,             // nothing on screen: compositing is skipped
    glitchReady: false,      // a glitched frame exists in the glitch buffer
    lastGlitchAt: 0,
    quality: 1,              // dynamic resolution factor
    frameMs: 16,             // smoothed composite time
    qualityTimer: 0,
    sceneWidth: 0,           // current internal scene resolution
    sceneHeight: 0
};
