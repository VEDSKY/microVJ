// VJ SAMPLER — central application state and mutation helpers.
'use strict';

import { CONFIG, DEFAULT_MASTER_EFFECTS, DEFAULT_TRANSITION, clone } from './config.js';
import { EventBus } from './event-bus.js';

function createPads() {
    return Array.from({ length: CONFIG.PAD_COUNT }, (_, i) => ({
        index: i,
        state: CONFIG.PAD_STATES.EMPTY,
        videoFile: null,
        videoUrl: null,
        fileName: '',
        duration: 0,
        inPoint: 0,
        outPoint: 0,
        loop: false,
        speed: 1.0,
        opacity: 100,
        volume: 100,
        colorGroup: Math.floor(i / 8) % 5,
        midiNote: null,
        thumbnail: null
    }));
}

export const StateModule = {
    state: {
        pads: createPads(),
        channels: [],
        selectedPad: null,
        masterEffects: clone(DEFAULT_MASTER_EFFECTS),
        transition: { ...DEFAULT_TRANSITION },
        midiLearnMode: false,
        midiLearnParam: null,
        midiNoteLearn: false,
        midiMappings: {},
        bpm: 120,
        projectName: 'Untitled Project',
        videoLibrary: [],
        capabilities: null
    },

    getPad(index) {
        return this.state.pads[index];
    },

    setPad(index, data) {
        Object.assign(this.state.pads[index], data);
        EventBus.emit('pad:updated', { index, pad: this.state.pads[index] });
    },

    // Reset a pad to its empty defaults and return the clip URL it used, so the
    // caller can drop the corresponding reference (see VideoModule.release).
    clearPad(index) {
        const pad = this.state.pads[index];
        const previousUrl = pad.videoUrl;
        const colorGroup = pad.colorGroup;

        Object.assign(pad, {
            state: CONFIG.PAD_STATES.EMPTY,
            videoFile: null,
            videoUrl: null,
            fileName: '',
            duration: 0,
            inPoint: 0,
            outPoint: 0,
            loop: false,
            speed: 1.0,
            opacity: 100,
            volume: 100,
            colorGroup,
            midiNote: null,
            thumbnail: null
        });

        EventBus.emit('pad:updated', { index, pad });
        return previousUrl;
    },

    selectPad(index) {
        this.state.selectedPad = index;
        EventBus.emit('pad:selected', { index });
    },

    setMasterEffect(effect, value) {
        if (effect === 'glitch') {
            Object.assign(this.state.masterEffects.glitch, value);
        } else {
            this.state.masterEffects[effect] = value;
        }
    },

    toggleGlitch() {
        const glitch = this.state.masterEffects.glitch;
        glitch.enabled = !glitch.enabled;
        return glitch.enabled;
    },

    setGlitchEnabled(enabled) {
        this.state.masterEffects.glitch.enabled = enabled;
    },

    setGlitchType(type) {
        this.state.masterEffects.glitch.type = type;
    },

    setGlitchParam(param, value) {
        this.state.masterEffects.glitch[param] = value;
    },

    // Full deep copy: callers may hold on to the snapshot without mutating the
    // live effect state through the nested glitch object.
    getMasterEffects() {
        return clone(this.state.masterEffects);
    },

    // Replace the master-effects state, merging over defaults so a partially
    // saved project never loses the nested glitch configuration.
    restoreMasterEffects(saved) {
        if (!saved) return;
        const defaults = clone(DEFAULT_MASTER_EFFECTS);
        this.state.masterEffects = {
            ...defaults,
            ...saved,
            glitch: { ...defaults.glitch, ...(saved.glitch || {}) }
        };
    }
};
