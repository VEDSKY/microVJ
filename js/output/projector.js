// VJ SAMPLER — projector output window.
// Receives commands from the operator via BroadcastChannel and renders the
// composited output (master effects + glitch + transitions) to a full-screen
// canvas.
//
// The rendering pipeline lives in ./projector/ modules; this file only wires
// the window up (DOM listeners, operator link, render loop).
'use strict';

import { MSG } from '../core/protocol.js';
import { resizeCanvas } from './projector/dom.js';
import { bus, post } from './projector/link.js';
import { STATE } from './projector/state.js';
import { handleMessage } from './projector/commands.js';
import { resumeAudio, disposeAll } from './projector/layers.js';
import { startRenderer } from './projector/renderer.js';

resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// All incoming operator commands are routed through one dispatcher.
bus.onmessage = (e) => handleMessage(e.data);

// The projector window is often opened without a gesture on the video itself:
// a click re-enables audio for everything that is on screen.
document.addEventListener('click', resumeAudio);

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
        STATE.lastRetryAt = 0;
        resumeAudio();
    }
});

document.addEventListener('dblclick', () => {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
        document.exitFullscreen?.();
    }
});

document.addEventListener('contextmenu', (e) => e.preventDefault());

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.fullscreenElement) {
        document.exitFullscreen?.();
    }
});

window.addEventListener('beforeunload', () => {
    disposeAll();
    bus.close();
});

startRenderer();

post(MSG.PROJECTOR_READY);
