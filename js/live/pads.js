// VJ SAMPLER — pad grid: rendering, drag & drop, playback control and progress.
'use strict';

import { CONFIG } from '../core/config.js';
import { formatTime, clamp } from '../core/utils.js';
import { StateModule } from '../core/state.js';
import { EventBus } from '../core/event-bus.js';
import { MixerModule } from './mixer.js';
import { ProjectorModule } from '../output/bridge.js';
import { VideoModule } from '../media/video.js';

const PAD_ICON_SVG = '<svg class="icon-video" width="32" height="32" viewBox="0 0 16 16"><path fill="currentColor" d="M0 4a2 2 0 012-2h12a2 2 0 012 2v8a2 2 0 01-2 2H2a2 2 0 01-2-2V4zm2-1a1 1 0 00-1 1v8a1 1 0 001 1h12a1 1 0 001-1V4a1 1 0 00-1-1H2z"/><path fill="currentColor" d="M6.5 5a.5.5 0 01.5.5v5a.5.5 0 01-.854.354l-3-3a.5.5 0 010-.708l3-3A.5.5 0 016.5 5z"/></svg>';

export const PadModule = {
    padEls: [],
    playingPad: null,
    playStartedAt: 0,
    rafId: null,
    lastProgressAt: 0,
    progressBar: null,
    progressBarPad: null,

    init() {
        this.setupPadGrid();
        this.setupEvents();
    },

    setupPadGrid() {
        const grid = document.getElementById('pad-grid');
        if (!grid) return;

        this.padEls = [];
        for (let i = 0; i < CONFIG.PAD_COUNT; i++) {
            const pad = this.createPadElement(i);
            grid.appendChild(pad);
            this.padEls[i] = pad;
        }
    },

    createPadElement(index) {
        const pad = StateModule.getPad(index);
        const div = document.createElement('div');
        div.className = `pad state-${pad.state}`;
        div.dataset.index = index;
        div.style.setProperty('--pad-color', CONFIG.PAD_COLORS[pad.colorGroup]);

        // Static markup only — user-controlled strings (file name) are written
        // with textContent in fillPadElement().
        div.innerHTML = `
            <div class="pad-header">
                <span class="pad-number">${index + 1}</span>
                <span class="pad-flags">
                    <span class="pad-midi"></span>
                    <span class="pad-state" aria-hidden="true"></span>
                </span>
            </div>
            <div class="pad-preview"></div>
            <div class="pad-info">
                <span class="pad-name"></span>
                <span class="pad-duration"></span>
            </div>
            <div class="pad-progress"><div class="pad-progress-bar" style="width: 0%"></div></div>
        `;

        this.updatePreview(div.querySelector('.pad-preview'), pad);
        this.fillPadElement(div, pad);
        return div;
    },

    // Thumbnail or the empty-state icon, depending on the pad contents.
    updatePreview(preview, pad) {
        if (!preview) return;

        if (pad.thumbnail) {
            preview.style.backgroundImage = `url("${pad.thumbnail}")`;
            preview.replaceChildren();
            return;
        }

        preview.style.backgroundImage = '';
        if (!preview.querySelector('.icon-video')) {
            preview.innerHTML = PAD_ICON_SVG;
        }
    },

    // Write all user-controlled pad text without touching innerHTML.
    fillPadElement(el, pad) {
        el.title = pad.fileName ? `${pad.fileName} · ${formatTime(pad.duration)}` : 'Empty pad';

        const midi = el.querySelector('.pad-midi');
        if (midi) midi.textContent = pad.midiNote !== null ? 'M' + pad.midiNote : '';

        const name = el.querySelector('.pad-name');
        if (name) name.textContent = pad.fileName || 'Empty';

        const duration = el.querySelector('.pad-duration');
        if (duration) duration.textContent = formatTime(pad.duration);
    },

    setupEvents() {
        const grid = document.getElementById('pad-grid');
        if (!grid) return;

        grid.addEventListener('click', (e) => {
            const padEl = e.target.closest('.pad');
            if (!padEl) return;

            const index = parseInt(padEl.dataset.index, 10);
            const pad = StateModule.getPad(index);

            if (pad.state !== CONFIG.PAD_STATES.EMPTY) {
                this.playPad(index);
            }

            StateModule.selectPad(index);
        });

        grid.addEventListener('dblclick', (e) => {
            const padEl = e.target.closest('.pad');
            if (!padEl) return;
            this.stopPad(parseInt(padEl.dataset.index, 10));
        });

        grid.addEventListener('dragover', (e) => {
            e.preventDefault();
            const padEl = e.target.closest('.pad');
            if (padEl) padEl.classList.add('drag-over');
        });

        grid.addEventListener('dragleave', (e) => {
            const padEl = e.target.closest('.pad');
            if (padEl) padEl.classList.remove('drag-over');
        });

        grid.addEventListener('drop', async (e) => {
            e.preventDefault();
            const padEl = e.target.closest('.pad');
            if (!padEl) return;

            padEl.classList.remove('drag-over');
            const index = parseInt(padEl.dataset.index, 10);

            const raw = e.dataTransfer.getData('application/vj-video');
            if (raw) {
                try {
                    const video = JSON.parse(raw);
                    this.assignVideoToPad(index, video);
                } catch (err) {
                    console.error('Invalid drag data', err);
                }
            }
        });

        EventBus.on('pad:updated', ({ index }) => this.updatePadElement(index));
        EventBus.on('pad:selected', ({ index }) => this.updateSelectedPad(index));
    },

    assignVideoToPad(padIndex, videoData) {
        const pad = StateModule.getPad(padIndex);
        if (pad.state === CONFIG.PAD_STATES.PLAYING || pad.state === CONFIG.PAD_STATES.LOOPING) {
            this.stopPad(padIndex);
        }

        if (pad.videoUrl && pad.videoUrl !== videoData.url) {
            VideoModule.release(pad.videoUrl);
        }

        // Re-assigning the same clip must not take a second reference.
        if (pad.videoUrl !== videoData.url) {
            VideoModule.retain(videoData.url);
        }

        StateModule.setPad(padIndex, {
            state: CONFIG.PAD_STATES.LOADED,
            videoFile: videoData.file,
            videoUrl: videoData.url,
            fileName: videoData.fileName,
            duration: videoData.duration,
            inPoint: 0,
            outPoint: videoData.duration,
            thumbnail: videoData.thumbnail
        });
    },

    // Apply pad-editor edits: store them, keep the mixer in sync and forward the
    // live-renderable settings to the projector when the pad is on screen.
    updatePadSettings(index, patch) {
        const pad = StateModule.getPad(index);
        StateModule.setPad(index, patch);

        if (patch.opacity !== undefined) {
            MixerModule.updateOpacityFromPad(index, pad.opacity);
        }
        if (patch.volume !== undefined) {
            MixerModule.updateVolumeFromPad(index, pad.volume);
        }
        if (patch.loop !== undefined
            && (pad.state === CONFIG.PAD_STATES.PLAYING || pad.state === CONFIG.PAD_STATES.LOOPING)) {
            // Keep the pad state label truthful while it is playing.
            StateModule.setPad(index, { state: pad.loop ? CONFIG.PAD_STATES.LOOPING : CONFIG.PAD_STATES.PLAYING });
        }

        if (patch.speed !== undefined || patch.loop !== undefined
            || patch.inPoint !== undefined || patch.outPoint !== undefined) {
            this.applyPadSettings(index);
        }
    },

    applyPadSettings(index) {
        const pad = StateModule.getPad(index);
        const channelIndex = MixerModule.findChannelByPad(index);
        if (channelIndex === -1) return;

        ProjectorModule.updateChannel(channelIndex, {
            speed: pad.speed,
            loop: pad.loop,
            inPoint: pad.inPoint,
            outPoint: pad.outPoint
        });
    },

    // Playback position used by the in/out point shortcuts.
    getPositionMs(index) {
        const pad = StateModule.getPad(index);
        if (!pad.duration) return 0;

        if (this.playingPad !== index) {
            return Math.min(pad.outPoint || pad.duration, pad.duration);
        }

        const elapsedMs = (performance.now() - this.playStartedAt) * pad.speed;
        const position = pad.inPoint + elapsedMs;

        if (pad.loop) return position % pad.duration;
        return Math.min(position, pad.outPoint || pad.duration);
    },

    markInPoint(index) {
        const pad = StateModule.getPad(index);
        if (pad.state === CONFIG.PAD_STATES.EMPTY) return null;

        const end = pad.outPoint || pad.duration;
        const position = Math.round(clamp(this.getPositionMs(index), 0, Math.max(0, end - 1)));
        this.updatePadSettings(index, { inPoint: position });
        return position;
    },

    markOutPoint(index) {
        const pad = StateModule.getPad(index);
        if (pad.state === CONFIG.PAD_STATES.EMPTY) return null;

        const position = Math.round(this.getPositionMs(index));
        const outPoint = Math.max(pad.inPoint + 1, Math.min(position, pad.duration));
        this.updatePadSettings(index, { outPoint });
        return outPoint;
    },

    playPad(index) {
        const pad = StateModule.getPad(index);
        if (pad.state === CONFIG.PAD_STATES.EMPTY) return;

        // Only one pad plays at a time — stop the others.
        StateModule.state.pads.forEach((p, i) => {
            if (i !== index && (p.state === CONFIG.PAD_STATES.PLAYING || p.state === CONFIG.PAD_STATES.LOOPING)) {
                this.stopPad(i);
            }
        });

        const channelIndex = MixerModule.getOrCreateChannel(index);
        StateModule.setPad(index, { state: pad.loop ? CONFIG.PAD_STATES.LOOPING : CONFIG.PAD_STATES.PLAYING });

        this.playingPad = index;
        this.playStartedAt = performance.now();
        this.startProgress();

        ProjectorModule.playVideo(index, StateModule.getPad(index), channelIndex);
    },

    stopPad(index) {
        const pad = StateModule.getPad(index);
        if (pad.state === CONFIG.PAD_STATES.EMPTY) return;

        StateModule.setPad(index, { state: CONFIG.PAD_STATES.LOADED });

        if (this.playingPad === index) {
            this.playingPad = null;
            this.stopProgress();
        }

        MixerModule.removeChannelByPad(index);
        ProjectorModule.stopVideo(index);
    },

    // Single rAF ticker drives the progress bar of the active pad.
    // Progress is computed from elapsed time instead of decoding a second copy
    // of the video inside the operator window.
    startProgress() {
        if (this.rafId !== null) return;
        this.lastProgressAt = 0;

        const tick = (now) => {
            if (this.playingPad === null) {
                this.rafId = null;
                return;
            }

            // The bar only needs ~10 updates/second. Updating it on every frame
            // forces the operator UI to repaint 60×/second during a show.
            if (now - this.lastProgressAt >= 100) {
                this.lastProgressAt = now;
                this.updateProgress(this.playingPad);
            }

            this.rafId = requestAnimationFrame(tick);
        };

        this.rafId = requestAnimationFrame(tick);
    },

    stopProgress() {
        if (this.rafId !== null) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
    },

    updateProgress(index) {
        const pad = StateModule.getPad(index);
        const el = this.padEls[index];
        if (!el || !pad.duration) return;

        // Cache the bar node instead of querying the DOM on every tick.
        if (this.progressBarPad !== index || !this.progressBar || !this.progressBar.isConnected) {
            this.progressBar = el.querySelector('.pad-progress-bar');
            this.progressBarPad = index;
        }
        const bar = this.progressBar;
        if (!bar) return;

        const position = this.getPositionMs(index);
        const end = pad.outPoint || pad.duration;
        const ended = !pad.loop && this.playingPad === index && position >= end;

        const percent = Math.min(100, Math.max(0, (position / pad.duration) * 100));
        bar.style.width = `${percent}%`;

        // A one-shot clip has finished. The projector keeps the last frame on
        // screen, but the operator pad returns to its idle state so it no longer
        // claims to be playing.
        if (ended) {
            this.playingPad = null;
            this.stopProgress();
            MixerModule.removeChannelByPad(index);
            StateModule.setPad(index, { state: CONFIG.PAD_STATES.LOADED });
        }
    },

    updatePadElement(index) {
        const pad = StateModule.getPad(index);
        const el = this.padEls[index];
        if (!el) return;

        el.className = `pad state-${pad.state}`;
        el.style.setProperty('--pad-color', CONFIG.PAD_COLORS[pad.colorGroup]);

        this.fillPadElement(el, pad);
        this.updatePreview(el.querySelector('.pad-preview'), pad);

        if (StateModule.state.selectedPad === index) {
            el.classList.add('selected');
        }
    },

    updateSelectedPad(index) {
        this.padEls.forEach(el => {
            if (el) el.classList.remove('selected');
        });
        const el = this.padEls[index];
        if (el) el.classList.add('selected');
    },

    refreshAll() {
        this.padEls.forEach((_, index) => this.updatePadElement(index));
        if (StateModule.state.selectedPad !== null) {
            this.updateSelectedPad(StateModule.state.selectedPad);
        }
    }
};
