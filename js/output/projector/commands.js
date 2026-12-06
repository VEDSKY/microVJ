// VJ SAMPLER — operator → projector command handlers.
// One dispatcher keeps the BroadcastChannel wiring out of the bootstrap and
// groups everything the operator can change in the output window.
'use strict';

import { MSG } from '../../core/protocol.js';
import { STATE } from './state.js';
import { post } from './link.js';
import { showStatus, updateSignalHint } from './status.js';
import { applyCapabilities } from './capabilities.js';
import { updateTransition } from './transitions.js';
import { playVideo, stopVideo, stopAllVideos, updateChannel } from './layers.js';

export function handleMessage(message) {
    if (!message) return;
    const { type, data } = message;

    switch (type) {
        case MSG.PROJECTOR_QUERY:
            // The operator (re)loaded and wants to know we are alive.
            post(MSG.PROJECTOR_READY);
            break;
        case MSG.INIT:
            STATE.operatorConnected = true;
            updateSignalHint();
            showStatus('Connected to Operator');
            // The overlay is not hidden here on purpose: it clears only once a
            // real frame is on the canvas (see renderer.js).
            break;
        case MSG.SET_CAPABILITIES:
            applyCapabilities(data);
            break;
        case MSG.PLAY_VIDEO:
            playVideo(data);
            break;
        case MSG.STOP_VIDEO:
            stopVideo(data.padIndex);
            break;
        case MSG.STOP_ALL:
            stopAllVideos();
            break;
        case MSG.UPDATE_CHANNEL:
            updateChannel(data);
            break;
        case MSG.UPDATE_EFFECTS:
            updateMasterEffects(data);
            break;
        case MSG.UPDATE_TRANSITION:
            updateTransition(data);
            break;
    }
}

function updateMasterEffects(effects) {
    if (!effects) return;

    Object.assign(STATE.masterEffects, effects);
    if (effects.glitch) {
        STATE.masterEffects.glitch = { ...STATE.masterEffects.glitch, ...effects.glitch };
    }

    const glitch = STATE.masterEffects.glitch;
    const signature = `${glitch.enabled}:${glitch.type}`;
    if (signature !== STATE.glitchSignature) {
        STATE.glitchSignature = signature;
        if (glitch.enabled && glitch.type !== 'none') {
            showStatus(`GLITCH: ${String(glitch.type).toUpperCase()}`);
        } else if (glitch.enabled) {
            showStatus('GLITCH ON (no type selected)');
        } else {
            showStatus('GLITCH OFF');
        }
    }
}
