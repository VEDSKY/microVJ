// VJ SAMPLER — runtime output profile supplied by the operator benchmark.
// Only render-loop variables are touched; the operator stays the source of
// truth for the effect values.
'use strict';

import { clamp } from '../../core/utils.js';
import { STATE } from './state.js';
import { showStatus } from './status.js';
import { DEFAULT_CAPS, MAX_SCENE_WIDTH, MAX_SCENE_HEIGHT } from './settings.js';

export const caps = { ...DEFAULT_CAPS };

export function applyCapabilities(data) {
    if (!data) return;

    const next = { ...caps };
    if (Number.isFinite(data.sceneWidth)) next.sceneWidth = clamp(data.sceneWidth, 640, MAX_SCENE_WIDTH);
    if (Number.isFinite(data.sceneHeight)) next.sceneHeight = clamp(data.sceneHeight, 360, MAX_SCENE_HEIGHT);
    if (Number.isFinite(data.minQuality)) next.minQuality = clamp(data.minQuality, 0.25, 1);
    if (Number.isFinite(data.glitchInterval)) next.glitchInterval = clamp(data.glitchInterval, 16, 200);
    if (Number.isFinite(data.previewInterval)) next.previewInterval = clamp(data.previewInterval, 80, 1000);
    if (typeof data.glitchEnabled === 'boolean') next.glitchEnabled = data.glitchEnabled;
    if (Array.isArray(data.glitchTypes)) next.glitchTypes = data.glitchTypes.slice();
    if (data.tier) next.tier = data.tier;

    Object.assign(caps, next);

    const glitch = STATE.masterEffects.glitch;
    if (caps.glitchTypes && glitch.type !== 'none' && !caps.glitchTypes.includes(glitch.type)) {
        glitch.type = caps.glitchTypes[0] || 'none';
    }
    if (!caps.glitchEnabled && glitch.enabled) {
        glitch.enabled = false;
        showStatus('GLITCH OFF (DEVICE LIMIT)');
    }
}
