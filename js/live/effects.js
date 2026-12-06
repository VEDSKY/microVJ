// VJ SAMPLER — master effects (color correction, filters, geometry, glitch).
// The glitch controls now live in index.html; this module only wires them up.
'use strict';

import { CONFIG } from '../core/config.js';
import { StateModule } from '../core/state.js';
import { ProjectorModule } from '../output/bridge.js';
import { EventBus } from '../core/event-bus.js';

const EFFECT_IDS = CONFIG.EFFECT_IDS;

// Maps each glitch slider to its state field and display formatting.
const GLITCH_SLIDERS = [
    { id: 'glitch-intensity', param: 'intensity', valueId: 'glitch-intensity-value', display: v => v + '%', toState: v => parseInt(v, 10), toSlider: g => g.intensity },
    { id: 'glitch-speed', param: 'speed', valueId: 'glitch-speed-value', display: v => (v / 100).toFixed(1) + 'x', toState: v => parseInt(v, 10) / 100, toSlider: g => g.speed * 100 },
    { id: 'glitch-rgb', param: 'rgbOffset', valueId: 'glitch-rgb-value', display: v => v + 'px', toState: v => parseInt(v, 10), toSlider: g => g.rgbOffset },
    { id: 'glitch-noise', param: 'noiseAmount', valueId: 'glitch-noise-value', display: v => (v / 100).toFixed(2), toState: v => parseInt(v, 10) / 100, toSlider: g => g.noiseAmount * 100 },
    { id: 'glitch-wave', param: 'waveAmount', valueId: 'glitch-wave-value', display: v => v + 'px', toState: v => parseInt(v, 10), toSlider: g => g.waveAmount },
    { id: 'glitch-pixel', param: 'pixelSize', valueId: 'glitch-pixel-value', display: v => v + 'px', toState: v => parseInt(v, 10), toSlider: g => g.pixelSize }
];

export const EffectsModule = {
    init() {
        this.setupEffectControls();
        this.setupGlitchControls();
    },

    setupEffectControls() {
        EFFECT_IDS.forEach(effect => {
            const slider = document.getElementById(`fx-${effect}`);
            if (!slider) return;
            const valueDisplay = slider.parentElement.querySelector('.value');

            slider.addEventListener('input', () => {
                const value = parseFloat(slider.value);
                StateModule.setMasterEffect(effect, value);
                if (valueDisplay) valueDisplay.textContent = this.formatEffectValue(effect, value);
                ProjectorModule.updateEffects(StateModule.getMasterEffects());
            });
        });
    },

    formatEffectValue(effect, value) {
        if (effect === 'hue' || effect === 'rotate') return value + '°';
        if (effect === 'blur') return value + 'px';
        if (effect === 'grayscale') return value + '%';
        if (effect === 'zoom') return (value / 100).toFixed(1) + 'x';
        return String(value);
    },

    setupGlitchControls() {
        const toggleBtn = document.getElementById('btn-glitch-toggle');
        if (toggleBtn) {
            toggleBtn.addEventListener('click', () => this.toggleGlitch());
        }

        const typeSelect = document.getElementById('glitch-type');
        if (typeSelect) {
            typeSelect.addEventListener('change', (e) => this.setGlitchType(e.target.value));
        }

        GLITCH_SLIDERS.forEach(control => {
            const slider = document.getElementById(control.id);
            if (!slider) return;
            slider.addEventListener('input', () => {
                const raw = parseInt(slider.value, 10);
                const span = document.getElementById(control.valueId);
                if (span) span.textContent = control.display(raw);
                this.setGlitchParam(control.param, control.toState(slider.value));
            });
        });
    },

    toggleGlitch() {
        const enabled = !StateModule.state.masterEffects.glitch.enabled;
        if (enabled && !this.glitchSupported()) {
            EventBus.emit('notify', { message: 'Glitch is disabled by the workspace benchmark on this device' });
            return false;
        }
        this.setGlitchEnabled(enabled);
        return enabled;
    },

    // Workspace benchmark gates. `null` means "not measured yet" (no limits).
    allowedGlitchTypes() {
        const caps = StateModule.state.capabilities && StateModule.state.capabilities.caps;
        return caps && Array.isArray(caps.glitchTypes) ? caps.glitchTypes : null;
    },

    glitchSupported() {
        const caps = StateModule.state.capabilities && StateModule.state.capabilities.caps;
        return !caps || caps.glitchEnabled !== false;
    },

    setGlitchEnabled(enabled) {
        if (enabled && !this.glitchSupported()) {
            EventBus.emit('notify', { message: 'Glitch is too slow on this device' });
            return;
        }

        // Enabling glitch with type "none" would silently do nothing — pick a
        // real effect so the button always produces a visible result. The pick
        // also honours the types the benchmark found affordable.
        if (enabled) {
            const allowed = this.allowedGlitchTypes();
            const glitch = StateModule.state.masterEffects.glitch;
            const current = glitch.type;
            const invalid = current === 'none' || (allowed && !allowed.includes(current));

            if (invalid) {
                const fallback = allowed && allowed.length ? allowed[0] : CONFIG.GLITCH_TYPES.SHIFT;
                StateModule.setGlitchType(fallback);
                const select = document.getElementById('glitch-type');
                if (select) { select.value = fallback; select._refreshCustom?.(); }
                this.updateGlitchParamVisibility(fallback);
                this.syncGlitchToggleButton();
            }
        }

        StateModule.setGlitchEnabled(enabled);
        this.syncGlitchToggleButton();
        ProjectorModule.updateEffects(StateModule.getMasterEffects());
    },

    syncGlitchToggleButton() {
        const btn = document.getElementById('btn-glitch-toggle');
        if (!btn) return;
        const enabled = StateModule.state.masterEffects.glitch.enabled;
        btn.textContent = enabled ? 'Disable glitch' : 'Enable glitch';
        btn.classList.toggle('active', enabled);
        btn.setAttribute('aria-pressed', String(enabled));
    },

    setGlitchType(type) {
        const allowed = this.allowedGlitchTypes();
        if (allowed && type !== 'none' && !allowed.includes(type)) {
            EventBus.emit('notify', { message: `Glitch "${type}" is too slow on this device` });
            return;
        }

        StateModule.setGlitchType(type);
        const select = document.getElementById('glitch-type');
        if (select) {
            select.value = type;
            select._refreshCustom?.();
        }
        this.updateGlitchParamVisibility(type);
        ProjectorModule.updateEffects(StateModule.getMasterEffects());
    },

    setGlitchParam(param, value) {
        StateModule.setGlitchParam(param, value);
        ProjectorModule.updateEffects(StateModule.getMasterEffects());
    },

    updateGlitchParamVisibility(type) {
        document.querySelectorAll('.glitch-param').forEach(el => {
            el.style.display = 'none';
        });

        const map = {
            rgb: '.rgb-param',
            noise: '.noise-param',
            wave: '.wave-param',
            pixelate: '.pixel-param'
        };
        const selector = map[type];
        if (selector) {
            const el = document.querySelector(selector);
            if (el) el.style.display = 'flex';
        }
    },

    // Refresh every effect control from the current state (after load/import/scene).
    syncFromState() {
        const fx = StateModule.state.masterEffects;

        EFFECT_IDS.forEach(effect => {
            const slider = document.getElementById(`fx-${effect}`);
            if (!slider) return;
            const value = fx[effect];
            slider.value = value;
            const valueDisplay = slider.parentElement.querySelector('.value');
            if (valueDisplay) valueDisplay.textContent = this.formatEffectValue(effect, value);
        });

        const glitch = fx.glitch;
        this.syncGlitchToggleButton();

        const typeSelect = document.getElementById('glitch-type');
        if (typeSelect) {
            typeSelect.value = glitch.type;
            typeSelect._refreshCustom?.();
        }

        GLITCH_SLIDERS.forEach(control => {
            const slider = document.getElementById(control.id);
            if (!slider) return;
            const sliderValue = control.toSlider(glitch);
            slider.value = sliderValue;
            const span = document.getElementById(control.valueId);
            if (span) span.textContent = control.display(sliderValue);
        });

        this.updateGlitchParamVisibility(glitch.type);
        ProjectorModule.updateEffects(StateModule.getMasterEffects());
    }
};
