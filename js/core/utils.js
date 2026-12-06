// VJ SAMPLER — small shared utilities.
'use strict';

// Format milliseconds as MM:SS (padded). Single canonical formatter used everywhere.
export function formatTime(ms) {
    if (!ms || ms < 0) return '00:00';
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

// Human-readable MIDI note name (60 → "C4"). Used by the pad note mapping UI.
export function midiNoteName(note) {
    if (!Number.isInteger(note) || note < 0 || note > 127) return '';
    return `${NOTE_NAMES[note % 12]}${Math.floor(note / 12) - 1}`;
}

// Leading-edge throttle with a trailing call, used for high-frequency handlers.
export function throttle(fn, wait) {
    let last = 0;
    let timer = null;
    let lastArgs = null;

    return function throttled(...args) {
        const now = Date.now();
        const remaining = wait - (now - last);
        lastArgs = args;

        if (remaining <= 0) {
            if (timer) {
                clearTimeout(timer);
                timer = null;
            }
            last = now;
            fn.apply(this, args);
        } else if (!timer) {
            timer = setTimeout(() => {
                timer = null;
                last = Date.now();
                fn.apply(this, lastArgs);
            }, remaining);
        }
    };
}
