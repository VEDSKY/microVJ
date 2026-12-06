// VJ SAMPLER — projector status line and "waiting for signal" overlay.
// The overlay is purely visual: it appears whenever the canvas has no image
// (nothing playing, no transition running) and disappears with the first
// presented frame.
'use strict';

import { STATE } from './state.js';
import { statusIndicator, loadingMessage, signalHint } from './dom.js';

let statusTimer = null;
let signalOverlayVisible = true;

export function showStatus(message) {
    statusIndicator.textContent = message;
    statusIndicator.classList.add('visible');
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => statusIndicator.classList.remove('visible'), 2000);
}

export function setSignalOverlay(visible) {
    if (!loadingMessage || visible === signalOverlayVisible) return;
    signalOverlayVisible = visible;
    loadingMessage.classList.toggle('hidden', !visible);
}

export function updateSignalHint() {
    if (!signalHint) return;
    signalHint.textContent = STATE.operatorConnected ? 'Awaiting playback' : 'Connecting to operator';
}
