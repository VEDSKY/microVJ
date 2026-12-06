// VJ SAMPLER — Web MIDI integration (note triggering + CC mapping).
'use strict';

import { StateModule } from '../core/state.js';
import { PadModule } from './pads.js';
import { EffectsModule } from './effects.js';
import { EventBus } from '../core/event-bus.js';
import { midiNoteName } from '../core/utils.js';

export const MIDIModule = {
    midiAccess: null,

    async init() {
        if (!navigator.requestMIDIAccess) {
            this.updateStatus(false);
            return;
        }

        try {
            this.midiAccess = await navigator.requestMIDIAccess();
            this.wireInputs();
            // Re-wire whenever devices are connected/disconnected.
            this.midiAccess.onstatechange = () => this.wireInputs();
            this.updateStatus(this.midiAccess.inputs.size > 0);
        } catch (err) {
            console.warn('MIDI not available:', err);
            this.updateStatus(false);
        }
    },

    wireInputs() {
        if (!this.midiAccess) return;
        for (const input of this.midiAccess.inputs.values()) {
            input.onmidimessage = (e) => this.handleMIDIMessage(e);
        }
        this.updateStatus(this.midiAccess.inputs.size > 0);
    },

    handleMIDIMessage(event) {
        const [status, note, velocity] = event.data;
        const messageType = status & 0xf0;

        if (messageType === 0x90 && velocity > 0) {
            this.handleNoteOn(note, velocity);
        } else if (messageType === 0xB0) {
            this.handleCC(note, velocity);
        }
        // NOTE: 0x80 / note-off is intentionally ignored (pads latch/stop on click).
    },

    handleNoteOn(note) {
        const state = StateModule.state;

        // Note-learn: bind the next played note to the selected pad.
        if (state.midiNoteLearn) {
            const padIndex = state.selectedPad;
            if (padIndex === null || padIndex === undefined) return;

            // A note drives exactly one pad.
            state.pads.forEach((pad, index) => {
                if (index !== padIndex && pad.midiNote === note) {
                    StateModule.setPad(index, { midiNote: null });
                }
            });

            StateModule.setPad(padIndex, { midiNote: note });
            state.midiNoteLearn = false;
            EventBus.emit('notify', {
                message: `Pad ${padIndex + 1} mapped to MIDI note ${note} (${midiNoteName(note)})`
            });
            return;
        }

        const padIndex = state.pads.findIndex(p => p.midiNote === note);
        if (padIndex !== -1) {
            PadModule.playPad(padIndex);
        }
    },

    handleCC(cc, value) {
        const state = StateModule.state;

        // MIDI learn: capture the next CC and bind it to the armed parameter.
        if (state.midiLearnMode && state.midiLearnParam) {
            const param = state.midiLearnParam;
            state.midiMappings[cc] = param;
            state.midiLearnMode = false;
            state.midiLearnParam = null;

            const indicator = document.querySelector(`.midi-indicator[data-param="${param}"]`);
            if (indicator) indicator.classList.add('mapped');
            document.querySelectorAll('.midi-indicator').forEach(ind => ind.classList.remove('armed'));

            const btn = document.getElementById('btn-midi-learn');
            if (btn) {
                btn.classList.remove('learning');
                btn.setAttribute('aria-pressed', 'false');
                const label = btn.querySelector('.btn-midi-label');
                if (label) label.textContent = 'MIDI learn';
            }

            EventBus.emit('notify', { message: `Mapped ${param} to MIDI CC ${cc}` });
            return;
        }

        const param = state.midiMappings[cc];
        if (param) {
            this.applyMIDIToParam(param, value / 127);
        }
    },

    applyMIDIToParam(param, normalizedValue) {
        if (param === 'glitch') {
            // Use a threshold instead of toggling on every CC message.
            EffectsModule.setGlitchEnabled(normalizedValue > 0.5);
            return;
        }

        const slider = document.getElementById(`fx-${param}`);
        if (!slider) return;

        const min = parseFloat(slider.min);
        const max = parseFloat(slider.max);
        slider.value = min + (max - min) * normalizedValue;
        // Dispatch so the EffectsModule handler applies the value.
        slider.dispatchEvent(new Event('input'));
    },

    updateStatus(connected) {
        const status = document.getElementById('midi-status');
        if (!status) return;
        status.classList.toggle('connected', connected);
    }
};
