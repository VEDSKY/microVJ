// VJ SAMPLER — device capability benchmark ("workspace preparation").
// Measures the real rendering paths the app uses (compositing, canvas filters,
// every CPU glitch pass) plus the frame rate, then derives a profile. The
// operator uses the profile to gate heavy features and the projector uses it to
// cap its internal resolution / preview rate. A profile is cached per device so
// the console only benchmarks once per machine (or after 12 hours / a display
// change).
'use strict';

import { DEFAULT_MASTER_EFFECTS, GLITCH_TYPE_LIST, clone } from '../core/config.js';
import { applyGlitch } from '../media/glitch.js';
import { clamp } from '../core/utils.js';
import { StateModule } from '../core/state.js';
import { EventBus } from '../core/event-bus.js';
import { ProjectorModule } from '../output/bridge.js';

const STORAGE_KEY = 'vj-sampler-capabilities';
const PROFILE_VERSION = 1;
const PROFILE_TTL = 12 * 60 * 60 * 1000;

// The projector runs its CPU glitch pass on this buffer; measure the same size.
const GLITCH_W = 640;
const GLITCH_H = 360;

export const GLITCH_LABELS = {
    shift: 'Channel shift',
    rgb: 'RGB split',
    noise: 'Noise',
    scanline: 'Scanlines',
    wave: 'Wave',
    pixelate: 'Pixelate'
};

// Budgets per quality tier. The scene size is the internal compositing cap,
// not the display size: the projector always blits to the full screen.
const TIER_CAPS = {
    high:   { sceneWidth: 1920, sceneHeight: 1080, minQuality: 0.5,  glitchInterval: 33, previewInterval: 120, maxBlur: 20 },
    medium: { sceneWidth: 1600, sceneHeight: 900,  minQuality: 0.45, glitchInterval: 40, previewInterval: 160, maxBlur: 14 },
    low:    { sceneWidth: 1280, sceneHeight: 720,  minQuality: 0.4,  glitchInterval: 50, previewInterval: 220, maxBlur: 8 }
};

function patternCanvas(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { alpha: false });

    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, '#ff2a2a');
    gradient.addColorStop(0.5, '#1f6cff');
    gradient.addColorStop(1, '#b2ff9e');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (let i = 0; i < 24; i++) {
        ctx.fillRect((i * 53) % width, (i * 31) % height, 18, 18);
    }

    return canvas;
}

function storageAvailable() {
    try {
        const key = '__vj_probe__';
        localStorage.setItem(key, '1');
        localStorage.removeItem(key);
        return true;
    } catch (err) {
        return false;
    }
}

export const BenchmarkModule = {
    profile: null,
    running: false,
    gpu: { renderer: '', software: false, webgl: false },

    async init() {
        // Frames/iframes (e.g. the self-test) would distort the measurements
        // and gating; the operator running standalone always prepares itself.
        if (window.top !== window.self) return;

        const stored = this.loadStored();
        const fresh = stored && stored.device &&
            stored.device.signature === this.deviceSignature() &&
            Date.now() - stored.ranAt < PROFILE_TTL;

        if (fresh) {
            this.applyProfile(stored, { persist: false });
            return;
        }

        setTimeout(() => {
            EventBus.emit('workspace:open');
            this.run().catch(err => console.error('Workspace benchmark failed:', err));
        }, 700);
    },

    deviceSignature() {
        const dpr = Math.round((window.devicePixelRatio || 1) * 100) / 100;
        return [window.screen.width, window.screen.height, dpr,
            navigator.hardwareConcurrency || 0, navigator.deviceMemory || 0].join('|');
    },

    detectGpu() {
        const info = { renderer: '', software: false, webgl: false };
        try {
            const canvas = document.createElement('canvas');
            const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
            if (!gl) return info;

            info.webgl = true;
            const ext = gl.getExtension('WEBGL_debug_renderer_info');
            info.renderer = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
            info.software = /swiftshader|llvmpipe|software|basic|mesa offscreen/i.test(info.renderer);

            const lose = gl.getExtension('WEBGL_lose_context');
            if (lose) lose.loseContext();
        } catch (err) {
            // No WebGL: the canvas 2D fallback still works.
        }
        return info;
    },

    systemChecks() {
        this.gpu = this.detectGpu();
        const video = document.createElement('video');
        return [
            { id: 'sync', label: 'BroadcastChannel', detail: 'projector sync', ok: typeof BroadcastChannel !== 'undefined' },
            { id: 'canvas', label: 'Canvas 2D', detail: 'compositing', ok: !!document.createElement('canvas').getContext('2d') },
            { id: 'webgl', label: 'WebGL', detail: this.gpu.renderer || 'GPU acceleration', ok: this.gpu.webgl },
            { id: 'midi', label: 'Web MIDI', detail: 'controller support', ok: !!navigator.requestMIDIAccess },
            { id: 'storage', label: 'Local storage', detail: 'session save', ok: storageAvailable() },
            { id: 'video', label: 'H.264 video', detail: 'MP4 playback', ok: !!video.canPlayType('video/mp4; codecs="avc1.42E01E"') }
        ];
    },

    benchDraw() {
        try {
            const canvas = document.createElement('canvas');
            canvas.width = 1280;
            canvas.height = 720;
            const ctx = canvas.getContext('2d', { alpha: false });
            const source = patternCanvas(320, 180);

            for (let i = 0; i < 3; i++) ctx.drawImage(source, 0, 0, canvas.width, canvas.height);

            const iterations = 24;
            const start = performance.now();
            for (let i = 0; i < iterations; i++) {
                ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
            }
            return (performance.now() - start) / iterations;
        } catch (err) {
            return 16;
        }
    },

    benchFilter() {
        const base = this.benchDraw();
        try {
            const canvas = document.createElement('canvas');
            canvas.width = 960;
            canvas.height = 540;
            const ctx = canvas.getContext('2d', { alpha: false });
            const source = patternCanvas(320, 180);
            ctx.filter = 'blur(4px) brightness(115%) contrast(110%) saturate(125%)';

            for (let i = 0; i < 2; i++) ctx.drawImage(source, 0, 0, canvas.width, canvas.height);

            const iterations = 10;
            const start = performance.now();
            for (let i = 0; i < iterations; i++) {
                ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
            }
            const total = (performance.now() - start) / iterations;
            ctx.filter = 'none';
            return Math.max(base, total);
        } catch (err) {
            return base;
        }
    },

    benchGlitch(type) {
        try {
            const canvas = document.createElement('canvas');
            canvas.width = GLITCH_W;
            canvas.height = GLITCH_H;
            const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
            ctx.drawImage(patternCanvas(320, 180), 0, 0, GLITCH_W, GLITCH_H);
            const imageData = ctx.getImageData(0, 0, GLITCH_W, GLITCH_H);

            const glitch = { ...clone(DEFAULT_MASTER_EFFECTS.glitch), enabled: true, type, intensity: 70, speed: 1 };
            applyGlitch(imageData, glitch, 0.1); // warm-up pass

            const passes = 4;
            const start = performance.now();
            for (let i = 0; i < passes; i++) {
                applyGlitch(imageData, glitch, 0.12 + i * 0.07);
            }
            return (performance.now() - start) / passes;
        } catch (err) {
            return 999;
        }
    },

    sampleFps(duration = 500) {
        return new Promise(resolve => {
            let frames = 0;
            let done = false;
            const start = performance.now();

            const finish = () => {
                if (done) return;
                done = true;
                const elapsed = Math.max(1, performance.now() - start);
                resolve(frames / (elapsed / 1000));
            };

            const tick = () => {
                if (done) return;
                frames++;
                const elapsed = performance.now() - start;
                if (elapsed >= duration) finish();
                else requestAnimationFrame(tick);
            };

            requestAnimationFrame(tick);
            // Background tabs pause rAF; never let preparation hang forever.
            setTimeout(finish, duration + 1500);
        });
    },

    nextFrame() {
        return new Promise(resolve => {
            if (document.hidden) {
                setTimeout(resolve, 0);
                return;
            }
            requestAnimationFrame(() => setTimeout(resolve, 0));
        });
    },

    composeProfile(checks, metrics) {
        const fpsScore = clamp(metrics.fps / 60, 0, 1);
        const drawScore = clamp(1 - Math.max(0, metrics.drawMs - 3) / 14, 0, 1);
        const filterScore = clamp(1 - Math.max(0, metrics.filterMs - 5) / 20, 0, 1);
        const worstGlitch = Math.max(...GLITCH_TYPE_LIST.map(type => metrics.glitch[type] || 0));
        const glitchScore = clamp(1 - Math.max(0, worstGlitch - 4) / 25, 0, 1);

        let score = Math.round((fpsScore * 0.35 + drawScore * 0.25 + filterScore * 0.2 + glitchScore * 0.2) * 100);
        if (this.gpu.software) score = Math.min(score, 30);

        const tier = score >= 75 ? 'high' : score >= 45 ? 'medium' : 'low';
        const base = TIER_CAPS[tier];
        const glitchBudget = base.glitchInterval * 0.85;
        const glitchTypes = GLITCH_TYPE_LIST.filter(type => (metrics.glitch[type] || 0) <= glitchBudget);

        return {
            version: PROFILE_VERSION,
            ranAt: Date.now(),
            score,
            tier,
            device: {
                signature: this.deviceSignature(),
                cores: navigator.hardwareConcurrency || 0,
                memory: navigator.deviceMemory || 0,
                dpr: Math.round((window.devicePixelRatio || 1) * 100) / 100,
                screen: `${window.screen.width}x${window.screen.height}`,
                gpu: this.gpu.renderer || 'unknown',
                software: this.gpu.software
            },
            checks,
            metrics,
            caps: {
                ...base,
                tier,
                glitchTypes,
                glitchEnabled: glitchTypes.length > 0
            }
        };
    },

    async run() {
        if (this.running) return this.profile;
        this.running = true;
        EventBus.emit('benchmark:start');

        try {
            const checks = this.systemChecks();
            this.report(0.08, 'System checks complete');

            const drawMs = this.benchDraw();
            this.report(0.22, `Compositing ${drawMs.toFixed(2)} ms/frame`);
            await this.nextFrame();

            const filterMs = this.benchFilter();
            this.report(0.36, `Canvas filters ${filterMs.toFixed(2)} ms/frame`);
            await this.nextFrame();

            const glitch = {};
            for (let i = 0; i < GLITCH_TYPE_LIST.length; i++) {
                const type = GLITCH_TYPE_LIST[i];
                glitch[type] = this.benchGlitch(type);
                const progress = 0.36 + 0.46 * ((i + 1) / GLITCH_TYPE_LIST.length);
                this.report(progress, `Glitch ${GLITCH_LABELS[type]} ${glitch[type].toFixed(2)} ms/pass`);
                await this.nextFrame();
            }

            const fps = await this.sampleFps(500);
            this.report(0.92, `Frame rate ${Math.round(fps)} fps`);

            const profile = this.composeProfile(checks, { drawMs, filterMs, glitch, fps });
            this.applyProfile(profile);
            this.report(1, `Profile ready: ${profile.tier.toUpperCase()} (${profile.score}/100)`);
            EventBus.emit('benchmark:done', profile);
            return profile;
        } catch (err) {
            console.error('Workspace benchmark failed:', err);
            EventBus.emit('benchmark:error', err);
            return null;
        } finally {
            this.running = false;
        }
    },

    report(progress, message) {
        EventBus.emit('benchmark:progress', { progress, message });
    },

    applyProfile(profile, options = {}) {
        if (!profile) return;
        this.profile = profile;
        StateModule.state.capabilities = profile;

        if (options.persist !== false) {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
            } catch (err) {
                // Storage disabled: the profile still applies for this session.
            }
        }

        ProjectorModule.setCapabilities(profile.caps);
        EventBus.emit('capabilities:changed', profile);
    },

    loadStored() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return null;
            const profile = JSON.parse(raw);
            return profile && profile.version === PROFILE_VERSION && profile.caps ? profile : null;
        } catch (err) {
            return null;
        }
    }
};

