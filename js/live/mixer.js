// VJ SAMPLER — mixer channels (one per active pad).
'use strict';

import { StateModule } from '../core/state.js';
import { ProjectorModule } from '../output/bridge.js';

export const MixerModule = {
    channels: [],

    init() {
        this.renderEmpty();
    },

    renderEmpty() {
        const container = document.getElementById('mixer-channels');
        if (container) {
            container.innerHTML = '<div class="mixer-empty">No active channels</div>';
        }
        this.updateCount();
    },

    updateCount() {
        const container = document.getElementById('mixer-channels');
        const count = container ? container.querySelectorAll('.mixer-channel').length : 0;
        const el = document.getElementById('mixer-count');
        if (el) el.textContent = `${count} ${count === 1 ? 'channel' : 'channels'}`;
    },

    findChannelByPad(padIndex) {
        return this.channels.findIndex(ch => ch && ch.padIndex === padIndex);
    },

    getOrCreateChannel(padIndex) {
        const existing = this.findChannelByPad(padIndex);
        if (existing !== -1) return existing;

        // Reuse a freed slot before appending a new one.
        let channelIndex = this.channels.findIndex(ch => !ch);
        if (channelIndex === -1) channelIndex = this.channels.length;

        const pad = StateModule.getPad(padIndex);
        this.channels[channelIndex] = {
            padIndex,
            opacity: pad.opacity,
            volume: pad.volume,
            muted: false,
            solo: false,
            blendMode: 'normal'
        };

        this.createChannelElement(channelIndex, padIndex);
        return channelIndex;
    },

    createChannelElement(channelIndex, padIndex) {
        const container = document.getElementById('mixer-channels');
        if (!container) return;

        const emptyMsg = container.querySelector('.mixer-empty');
        if (emptyMsg) emptyMsg.remove();

        const pad = StateModule.getPad(padIndex);
        const channel = document.createElement('div');
        channel.className = 'mixer-channel';
        channel.dataset.channel = channelIndex;

        // Only static markup goes through innerHTML; the file name and the
        // thumbnail (both user-controlled) are applied as text/style below.
        channel.innerHTML = `
            <div class="channel-preview"></div>
            <div class="channel-name"></div>
            <div class="channel-controls">
                <div class="fader-container">
                    <label>Opacity</label>
                    <input type="range" class="channel-opacity" min="0" max="100" value="100"
                        orient="vertical" aria-label="Channel opacity">
                    <span class="fader-value">100%</span>
                </div>
                <div class="channel-buttons">
                    <button class="btn-mute" title="Mute channel" aria-pressed="false">M</button>
                    <button class="btn-solo" title="Solo channel" aria-pressed="false">S</button>
                </div>
            </div>
        `;

        if (pad.thumbnail) {
            channel.querySelector('.channel-preview').style.backgroundImage = `url("${pad.thumbnail}")`;
        }
        channel.querySelector('.channel-name').textContent = `Ch${channelIndex + 1}: ${pad.fileName}`;
        channel.title = pad.fileName || `Channel ${channelIndex + 1}`;

        container.appendChild(channel);
        this.updateCount();

        const opacitySlider = channel.querySelector('.channel-opacity');
        const valueDisplay = channel.querySelector('.fader-value');
        opacitySlider.value = String(pad.opacity);
        valueDisplay.textContent = `${pad.opacity}%`;

        opacitySlider.addEventListener('input', (e) => {
            const value = parseInt(e.target.value, 10);
            valueDisplay.textContent = `${value}%`;

            const ch = this.channels[channelIndex];
            if (!ch) return;
            ch.opacity = value;

            // Keep the pad editor in sync with the mixer fader.
            StateModule.setPad(padIndex, { opacity: value });
            ProjectorModule.updateChannel(channelIndex, { opacity: value });
        });

        channel.querySelector('.btn-mute').addEventListener('click', () => {
            this.toggleMute(channelIndex);
        });

        channel.querySelector('.btn-solo').addEventListener('click', () => {
            this.toggleSolo(channelIndex);
        });
    },

    toggleMute(channelIndex) {
        const ch = this.channels[channelIndex];
        if (!ch) return;
        ch.muted = !ch.muted;

        const el = document.querySelector(`.mixer-channel[data-channel="${channelIndex}"]`);
        if (el) {
            const btn = el.querySelector('.btn-mute');
            btn.classList.toggle('active', ch.muted);
            btn.setAttribute('aria-pressed', String(ch.muted));
        }

        this.applyVolume(channelIndex);
    },

    toggleSolo(channelIndex) {
        const ch = this.channels[channelIndex];
        if (!ch) return;
        ch.solo = !ch.solo;

        const el = document.querySelector(`.mixer-channel[data-channel="${channelIndex}"]`);
        if (el) {
            const btn = el.querySelector('.btn-solo');
            btn.classList.toggle('active', ch.solo);
            btn.setAttribute('aria-pressed', String(ch.solo));
        }

        // Soloing one channel mutes every other channel, so all volumes have to
        // be recalculated.
        this.channels.forEach((other, index) => {
            if (other) this.applyVolume(index);
        });
    },

    hasSolo() {
        return this.channels.some(ch => ch && ch.solo);
    },

    // Effective output volume: muted channels and (when any channel is soloed)
    // all non-solo channels go silent.
    effectiveVolume(channelIndex) {
        const ch = this.channels[channelIndex];
        if (!ch) return 0;
        return ch.muted || (this.hasSolo() && !ch.solo) ? 0 : ch.volume;
    },

    applyVolume(channelIndex) {
        if (!this.channels[channelIndex]) return;
        ProjectorModule.updateChannel(channelIndex, { volume: this.effectiveVolume(channelIndex) });
    },

    // Called by the pad editor when opacity / volume change while a channel is
    // live, so the mixer UI and the projector stay in sync.
    updateOpacityFromPad(padIndex, value) {
        const channelIndex = this.findChannelByPad(padIndex);
        if (channelIndex === -1) return;

        this.channels[channelIndex].opacity = value;
        const el = document.querySelector(`.mixer-channel[data-channel="${channelIndex}"]`);
        if (el) {
            el.querySelector('.channel-opacity').value = String(value);
            el.querySelector('.fader-value').textContent = `${value}%`;
        }
        ProjectorModule.updateChannel(channelIndex, { opacity: value });
    },

    updateVolumeFromPad(padIndex, value) {
        const channelIndex = this.findChannelByPad(padIndex);
        if (channelIndex === -1) return;

        this.channels[channelIndex].volume = value;
        this.applyVolume(channelIndex);
    },

    removeChannelByPad(padIndex) {
        const channelIndex = this.findChannelByPad(padIndex);
        if (channelIndex === -1) return;

        const el = document.querySelector(`.mixer-channel[data-channel="${channelIndex}"]`);
        if (el) el.remove();

        this.channels[channelIndex] = null;

        const container = document.getElementById('mixer-channels');
        if (container && !container.querySelector('.mixer-channel')) {
            container.innerHTML = '<div class="mixer-empty">No active channels</div>';
        }
        this.updateCount();
    },

    clearAll() {
        this.channels = [];
        this.renderEmpty();
    }
};
