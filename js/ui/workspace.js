// VJ SAMPLER — workspace preparation UI.
// Renders the benchmark progress/results and applies the resulting profile to
// the operator controls: unsupported glitch types are disabled, the blur range
// is clamped and the glitch toggle is locked when the CPU pass is too slow.
'use strict';

import { BenchmarkModule, GLITCH_LABELS } from './benchmark.js';
import { StateModule } from '../core/state.js';
import { EventBus } from '../core/event-bus.js';
import { EffectsModule } from '../live/effects.js';

const TIER_LABEL = { high: 'High', medium: 'Medium', low: 'Low' };

function clamp01(value) {
    return Math.min(1, Math.max(0, Number(value) || 0));
}

export const WorkspaceModule = {
    els: {},

    init() {
        this.els = {
            overlay: document.getElementById('workspace-overlay'),
            close: document.getElementById('workspace-close'),
            run: document.getElementById('btn-bench-run'),
            apply: document.getElementById('btn-bench-apply'),
            progress: document.getElementById('bench-progress'),
            status: document.getElementById('bench-status'),
            checks: document.getElementById('bench-checks'),
            results: document.getElementById('bench-results'),
            profile: document.getElementById('bench-profile')
        };

        document.getElementById('btn-workspace')?.addEventListener('click', () => this.open());
        this.els.close?.addEventListener('click', () => this.close());
        this.els.overlay?.addEventListener('click', (e) => {
            if (e.target === this.els.overlay && !BenchmarkModule.running) this.close();
        });
        this.els.run?.addEventListener('click', () => this.run());
        this.els.apply?.addEventListener('click', () => this.apply());

        EventBus.on('workspace:open', () => this.open());
        EventBus.on('benchmark:start', () => this.onStart());
        EventBus.on('benchmark:progress', (data) => this.onProgress(data));
        EventBus.on('benchmark:done', (profile) => this.onDone(profile));
        EventBus.on('benchmark:error', (err) => this.onError(err));
        EventBus.on('capabilities:changed', (profile) => this.applyGates(profile));

        // Restoring a project/scene may bring an unsupported glitch type back;
        // re-apply the gates so the renderer stays inside the measured budget.
        EventBus.on('state:restored', () => {
            const profile = StateModule.state.capabilities;
            if (profile) this.applyGates(profile);
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') this.close();
        });

        const existing = StateModule.state.capabilities;
        if (existing) {
            this.renderDone(existing);
            this.applyGates(existing);
        }
    },

    open() {
        this.els.overlay?.classList.remove('hidden');
    },

    close() {
        // The benchmark keeps running in the background if the user dismisses
        // the modal; results are applied when it finishes.
        this.els.overlay?.classList.add('hidden');
    },

    run() {
        if (BenchmarkModule.running) return;
        BenchmarkModule.run().catch(err => console.error('Benchmark failed:', err));
    },

    apply() {
        if (!BenchmarkModule.profile) {
            this.setStatus('Run the benchmark first');
            return;
        }
        BenchmarkModule.applyProfile(BenchmarkModule.profile);
        this.setStatus('Recommended settings applied');
        EventBus.emit('notify', { message: 'Workspace profile applied' });
    },

    setStatus(text) {
        if (this.els.status) this.els.status.textContent = text;
    },

    setProgress(value) {
        if (this.els.progress) this.els.progress.style.width = `${Math.round(clamp01(value) * 100)}%`;
    },

    onStart() {
        if (this.els.run) {
            this.els.run.disabled = true;
            this.els.run.textContent = 'Benchmarking…';
        }
        this.setProgress(0);
        this.setStatus('Measuring device…');
    },

    onProgress(data) {
        if (!data) return;
        this.setProgress(data.progress || 0);
        if (data.message) this.setStatus(data.message);
    },

    onDone(profile) {
        if (this.els.run) {
            this.els.run.disabled = false;
            this.els.run.textContent = 'Run benchmark';
        }
        this.setProgress(1);
        this.renderDone(profile);
        this.applyGates(profile);
    },

    onError(err) {
        if (this.els.run) {
            this.els.run.disabled = false;
            this.els.run.textContent = 'Run benchmark';
        }
        this.setStatus(`Benchmark failed: ${err && err.message ? err.message : 'unknown error'}`);
    },

    renderDone(profile) {
        if (!profile) return;
        this.renderChecks(profile.checks || []);
        this.renderResults(profile);
        this.renderProfile(profile);
        if (this.els.apply) this.els.apply.disabled = false;
    },

    renderChecks(checks) {
        const box = this.els.checks;
        if (!box) return;
        box.innerHTML = '';

        checks.forEach(check => {
            const row = document.createElement('div');
            row.className = `workspace-row ${check.ok ? 'ok' : 'bad'}`;

            const label = document.createElement('span');
            label.className = 'ws-label';
            label.textContent = check.label;

            const value = document.createElement('span');
            value.className = 'ws-value';
            value.textContent = `${check.ok ? 'Ready' : 'Missing'} · ${check.detail}`;

            row.append(label, value);
            box.appendChild(row);
        });
    },

    renderResults(profile) {
        const box = this.els.results;
        if (!box || !profile.metrics) return;
        box.innerHTML = '';

        const allowed = new Set((profile.caps && profile.caps.glitchTypes) || []);
        const metrics = profile.metrics;
        const rows = [
            { label: 'Frame rate', value: `${Math.round(metrics.fps)} fps`, ok: metrics.fps >= 45 },
            { label: 'Compositing', value: `${metrics.drawMs.toFixed(2)} ms`, ok: metrics.drawMs <= 8 },
            { label: 'Canvas filters', value: `${metrics.filterMs.toFixed(2)} ms`, ok: metrics.filterMs <= 12 }
        ];

        Object.keys(GLITCH_LABELS).forEach(type => {
            const ms = (metrics.glitch && metrics.glitch[type]) || 0;
            const ok = allowed.has(type);
            rows.push({
                label: `Glitch ${GLITCH_LABELS[type]}`,
                value: `${ms.toFixed(2)} ms ${ok ? '✓' : '—'}`,
                ok,
                muted: !ok
            });
        });

        rows.forEach(item => box.appendChild(this.makeRow(item)));
    },

    makeRow({ label, value, ok, muted }) {
        const row = document.createElement('div');
        row.className = 'workspace-row' + (ok ? ' ok' : '') + (muted ? ' muted' : '');

        const name = document.createElement('span');
        name.className = 'ws-label';
        name.textContent = label;

        const val = document.createElement('span');
        val.className = 'ws-value';
        val.textContent = value;

        row.append(name, val);
        return row;
    },

    renderProfile(profile) {
        const box = this.els.profile;
        if (!box || !profile) return;

        const caps = profile.caps || {};
        const device = profile.device || {};
        const allowed = (caps.glitchTypes || []).length;
        const totalGlitchTypes = Object.keys(GLITCH_LABELS).length;
        const tier = TIER_LABEL[profile.tier] || String(profile.tier || '').toUpperCase();
        const gpu = device.software ? `${device.gpu} (SOFTWARE)` : (device.gpu || 'unknown');

        box.textContent =
            `Profile: ${tier} · Score ${profile.score}/100 · ` +
            `Scene ${caps.sceneWidth || '?'}×${caps.sceneHeight || '?'} · ` +
            `Preview ${Math.round(1000 / (caps.previewInterval || 120))} fps · ` +
            `Glitch ${allowed}/${totalGlitchTypes} types · ` +
            `${device.cores || '?'} cores · ${device.memory ? device.memory + ' GB' : 'Memory ?'} · ` +
            `DPR ${device.dpr || 1} · ${gpu}`;
    },

    applyGates(profile) {
        if (!profile || !profile.caps) return;
        const caps = profile.caps;
        const allowed = Array.isArray(caps.glitchTypes) ? caps.glitchTypes : [];

        // Glitch type select: disable options the benchmark ruled out.
        const select = document.getElementById('glitch-type');
        if (select) {
            Array.from(select.options).forEach(option => {
                if (!option.dataset.baseLabel) option.dataset.baseLabel = option.textContent.trim();
                const enabled = option.value === 'none' || (caps.glitchEnabled && allowed.includes(option.value));
                option.disabled = !enabled;
                option.textContent = enabled ? option.dataset.baseLabel : `${option.dataset.baseLabel} (slow)`;
                option.title = enabled ? '' : 'Disabled by the workspace benchmark on this device';
            });
        }

        // Glitch master toggle.
        const toggle = document.getElementById('btn-glitch-toggle');
        if (toggle) {
            toggle.disabled = !caps.glitchEnabled;
            toggle.title = caps.glitchEnabled ? '' : 'Glitch is too slow on this device';
        }

        // Blur range is clamped to what the device handles well.
        const blur = document.getElementById('fx-blur');
        if (blur && Number.isFinite(caps.maxBlur)) {
            blur.max = String(caps.maxBlur);
            if (StateModule.state.masterEffects.blur > caps.maxBlur) {
                StateModule.setMasterEffect('blur', caps.maxBlur);
            }
        }

        // Sanitize the current glitch selection.
        const glitch = StateModule.state.masterEffects.glitch;
        if (!caps.glitchEnabled) {
            if (glitch.enabled) EffectsModule.setGlitchEnabled(false);
            if (glitch.type !== 'none') EffectsModule.setGlitchType('none');
        } else if (glitch.type !== 'none' && !allowed.includes(glitch.type)) {
            EffectsModule.setGlitchType(allowed[0] || 'none');
        }

        EffectsModule.syncFromState();
        document.getElementById('glitch-type')?._refreshCustom?.();
    }
};
