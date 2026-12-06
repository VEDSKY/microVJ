// VJ SAMPLER — projector frame-rate sampling and operator stats.
// Stream lightweight stats to the operator twice a second. The operator's
// top-bar monitor renders these (fps, quality, layers, glitch, live signal).
'use strict';

import { STATE } from './state.js';
import { canvas } from './dom.js';
import { liveChannels, isDrawable } from './layers.js';
import { GlitchPass } from './glitch-pass.js';
import { post } from './link.js';
import { MSG } from '../../core/protocol.js';

export function sampleFrameRate(timestamp) {
    const last = STATE.lastFrameAt;
    STATE.lastFrameAt = timestamp;
    if (!last) return;

    const delta = timestamp - last;
    if (delta > 0 && delta < 500) {
        STATE.fps = STATE.fps * 0.88 + (1000 / delta) * 0.12;
    }
}

export function maybeSendStats(timestamp) {
    if (timestamp - STATE.lastStatsAt < 500) return;
    STATE.lastStatsAt = timestamp;

    post(MSG.PROJECTOR_STATS, {
        fps: Math.round(STATE.fps),
        quality: Math.round(STATE.quality * 100),
        sceneWidth: STATE.sceneWidth || canvas.width,
        sceneHeight: STATE.sceneHeight || canvas.height,
        layers: liveChannels().filter(isDrawable).length,
        outgoing: STATE.outgoing.filter(isDrawable).length,
        glitch: GlitchPass.isActive() ? STATE.masterEffects.glitch.type : null,
        signal: STATE.hasSignal,
        connected: STATE.operatorConnected,
        width: canvas.width,
        height: canvas.height
    });
}
