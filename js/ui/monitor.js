// VJ SAMPLER — live performance monitor for the operator top bar.
// The projector streams PROJECTOR_STATS over BroadcastChannel; this module
// renders them and falls back to the operator's own frame rate when no
// projector is open. Updates are text-only (no layout churn) so the strip is
// cheap to keep running for the whole show.
'use strict';

import { StateModule } from '../core/state.js';
import { EventBus } from '../core/event-bus.js';

const STALE_MS = 3000;

export const MonitorModule = {
    els: {},
    stats: null,
    lastStatsAt: 0,
    online: false,
    uiFps: 0,
    frames: 0,
    fpsStart: 0,
    timer: null,

    init() {
        this.els = {
            linkDot: document.getElementById('mon-link-dot'),
            proj: document.getElementById('mon-proj'),
            signal: document.getElementById('mon-signal'),
            fps: document.getElementById('mon-fps'),
            quality: document.getElementById('mon-quality'),
            layers: document.getElementById('mon-layers'),
            fx: document.getElementById('mon-fx'),
            perf: document.getElementById('mon-perf-value')
        };

        document.getElementById('mon-perf')?.addEventListener('click', () => {
            EventBus.emit('workspace:open');
        });

        this.startUiFps();
        this.timer = setInterval(() => this.refresh(), 1000);

        EventBus.on('capabilities:changed', (profile) => this.renderProfile(profile));

        const profile = StateModule.state.capabilities;
        if (profile) this.renderProfile(profile);

        this.render();
    },

    onProjectorStats(stats) {
        if (!stats) return;
        this.stats = stats;
        this.lastStatsAt = performance.now();
        this.online = true;
        this.render();
    },

    startUiFps() {
        this.fpsStart = performance.now();
        this.frames = 0;

        const tick = (now) => {
            this.frames++;
            const elapsed = now - this.fpsStart;
            if (elapsed >= 1000) {
                this.uiFps = Math.round((this.frames * 1000) / elapsed);
                this.frames = 0;
                this.fpsStart = now;
            }
            requestAnimationFrame(tick);
        };

        requestAnimationFrame(tick);
    },

    refresh() {
        if (this.online && performance.now() - this.lastStatsAt > STALE_MS) {
            this.online = false;
            this.stats = null;
        }
        // Re-render once a second so the local UI frame rate stays live even
        // when no projector is open (all updates are text-only).
        this.render();
    },

    setText(el, text) {
        if (el && el.textContent !== text) el.textContent = text;
    },

    render() {
        const e = this.els;
        const online = this.online && performance.now() - this.lastStatsAt <= STALE_MS;
        const stats = (online && this.stats) || {};

        this.setText(e.proj, online ? 'On' : 'Off');
        if (e.linkDot) e.linkDot.classList.toggle('online', online);

        const signal = online && !!stats.signal;
        this.setText(e.signal, signal ? 'Live' : 'Waiting');
        if (e.signal) {
            e.signal.classList.toggle('ok', signal);
            e.signal.classList.toggle('warn', !signal);
        }

        const fps = online ? (stats.fps || 0) : this.uiFps;
        this.setText(e.fps, fps ? String(Math.round(fps)) : '—');
        if (e.fps) {
            e.fps.classList.toggle('ok', fps >= 40);
            e.fps.classList.toggle('warn', fps > 0 && fps < 40);
        }

        this.setText(e.quality, online ? `${stats.quality || 100}%` : '—');
        this.setText(e.layers, String(online ? (stats.layers || 0) : 0));
        this.setText(e.fx, stats.glitch ? String(stats.glitch) : 'Off');
        if (e.fx) e.fx.classList.toggle('ok', !!stats.glitch);
    },

    renderProfile(profile) {
        if (!profile || !this.els.perf) return;

        const label = { high: 'HQ', medium: 'MQ', low: 'LQ' }[profile.tier] || '--';
        const text = `${label} ${profile.score}`;

        if (this.els.perf.textContent !== text) {
            this.els.perf.textContent = text;
            this.els.perf.classList.toggle('ok', profile.tier === 'high');
            this.els.perf.classList.toggle('warn', profile.tier !== 'high');
        }
    }
};
