// VJ SAMPLER — CPU glitch pass for the projector output.
// Owns the small, software-backed buffer: the pass never runs on the
// full-resolution scene, so a live show stays responsive while glitching.
'use strict';

import { applyGlitch } from '../../media/glitch.js';
import { STATE } from './state.js';
import { caps } from './capabilities.js';
import { GLITCH_SCENE_WIDTH, GLITCH_SCENE_HEIGHT } from './settings.js';

const canvas = document.createElement('canvas');
canvas.width = GLITCH_SCENE_WIDTH;
canvas.height = GLITCH_SCENE_HEIGHT;

// `willReadFrequently` keeps the pixels in RAM, so getImageData/putImageData
// no longer force a GPU→CPU→GPU round trip on every frame.
const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });

export const GlitchPass = {
    canvas,

    isActive() {
        const glitch = STATE.masterEffects.glitch;
        if (!caps.glitchEnabled || !glitch || !glitch.enabled || glitch.type === 'none') return false;
        // The benchmark may have ruled this type out after the effect was selected.
        return !caps.glitchTypes || caps.glitchTypes.includes(glitch.type);
    },

    // Keep the glitch buffer at the scene resolution. A resize invalidates the
    // last glitched frame, so the composer re-renders it before presenting.
    resize(width, height) {
        if (canvas.width === width && canvas.height === height) return;
        canvas.width = width;
        canvas.height = height;
        STATE.glitchReady = false;
    },

    // Run one pixel pass over the scene. Returns true when a fresh frame was
    // produced; on failure the caller keeps presenting the scene.
    render(scene, timestamp) {
        try {
            const width = canvas.width;
            const height = canvas.height;
            ctx.drawImage(scene, 0, 0, width, height);
            const imageData = ctx.getImageData(0, 0, width, height);
            ctx.putImageData(applyGlitch(imageData, STATE.masterEffects.glitch, STATE.time), 0, 0);
            STATE.lastGlitchAt = timestamp;
            STATE.glitchReady = true;
            return true;
        } catch (err) {
            console.error('Glitch error:', err);
            return false;
        }
    },

    reset() {
        STATE.glitchReady = false;
    }
};
