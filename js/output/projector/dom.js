// VJ SAMPLER — projector DOM elements.
// The module is evaluated after the document is parsed (deferred module
// script), so the elements always exist.
'use strict';

export const canvas = document.getElementById('projector-canvas');
export const ctx = canvas.getContext('2d', { alpha: false });

export const statusIndicator = document.getElementById('status-indicator');
export const loadingMessage = document.getElementById('loading-message');
export const signalHint = document.getElementById('signal-hint');
export const videoLayers = document.getElementById('video-layers');

export function resizeCanvas() {
    canvas.width = Math.max(2, window.innerWidth);
    canvas.height = Math.max(2, window.innerHeight);
    ctx.imageSmoothingEnabled = true;
}
