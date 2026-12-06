// VJ SAMPLER — projector transition configuration and timing helpers.
// The compositor owns the actual drawing; this module only answers "is a
// transition configured?" and eases the progress value.
'use strict';

import { DEFAULT_TRANSITION } from '../../core/config.js';
import { STATE } from './state.js';

export function transitionEnabled() {
    const t = STATE.transition;
    return !!t && t.type !== 'cut' && (parseInt(t.duration, 10) || 0) > 0;
}

export function updateTransition(transition) {
    if (!transition) return;
    STATE.transition = { ...DEFAULT_TRANSITION, ...transition };
}

export function easeProgress(progress, easing) {
    switch (easing) {
        case 'ease-in':
            return progress * progress;
        case 'ease-out':
            return 1 - (1 - progress) * (1 - progress);
        case 'ease-in-out':
            return progress < 0.5
                ? 2 * progress * progress
                : 1 - Math.pow(-2 * progress + 2, 2) / 2;
        default:
            return progress;
    }
}
