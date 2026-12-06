// VJ SAMPLER — global configuration constants.
// Single source of truth for constants and default values.
'use strict';

export const CONFIG = {
    PAD_COUNT: 64,
    GRID_COLS: 8,
    GRID_ROWS: 8,
    MAX_CHANNELS: 64,

    PAD_COLORS: [
        '#e6b25b', // amber
        '#e08a6d', // coral
        '#8ab4ff', // blue
        '#b39df0', // violet
        '#79c9a3'  // mint
    ],

    PAD_STATES: {
        EMPTY: 'empty',
        LOADED: 'loaded',
        PLAYING: 'playing',
        LOOPING: 'looping'
    },

    GLITCH_TYPES: {
        NONE: 'none',
        SHIFT: 'shift',
        RGB: 'rgb',
        NOISE: 'noise',
        SCANLINE: 'scanline',
        WAVE: 'wave',
        PIXELATE: 'pixelate'
    },

    // Master colour/filter/geometry parameters shown in the EFFECTS tab.
    EFFECT_IDS: ['brightness', 'contrast', 'saturation', 'hue', 'blur', 'grayscale', 'zoom', 'rotate'],

    KEYBOARD_MAP: {
        // Row 1
        '1': 0, '2': 1, '3': 2, '4': 3, '5': 4, '6': 5, '7': 6, '8': 7,
        // Row 2
        'q': 8, 'w': 9, 'e': 10, 'r': 11, 't': 12, 'y': 13, 'u': 14, 'i': 15,
        // Row 3
        'a': 16, 's': 17, 'd': 18, 'f': 19, 'g': 20, 'h': 21, 'j': 22, 'k': 23,
        // Row 4
        'z': 24, 'x': 25, 'c': 26, 'v': 27, 'b': 28, 'n': 29, 'm': 30, ',': 31
    }
};

// Default master-effect state, reused by the operator and the projector
// so both windows start from an identical configuration.
export const DEFAULT_MASTER_EFFECTS = {
    brightness: 0,
    contrast: 0,
    saturation: 0,
    hue: 0,
    blur: 0,
    grayscale: 0,
    zoom: 100,
    rotate: 0,
    glitch: {
        enabled: false,
        type: 'none',
        intensity: 50,
        speed: 1,
        rgbOffset: 10,
        noiseAmount: 0.1,
        scanlineSize: 2,
        waveAmount: 5,
        pixelSize: 5
    }
};

// Ordered list of usable glitch types (everything except "none"). Kept as a
// derived constant so the operator UI, the benchmark and the projector gating
// all iterate the exact same list.
export const GLITCH_TYPE_LIST = Object.values(CONFIG.GLITCH_TYPES).filter(type => type !== 'none');

export const DEFAULT_TRANSITION = {
    type: 'crossfade',
    duration: 500,
    easing: 'ease-out'
};

// Deep clone a plain JSON-serialisable value (defaults are plain data).
export function clone(value) {
    return JSON.parse(JSON.stringify(value));
}
