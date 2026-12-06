// VJ SAMPLER — bridge between the operator console and the projector window.
// All cross-window communication goes through a single BroadcastChannel.
'use strict';

import { StateModule } from '../core/state.js';
import { PreviewModule } from './preview.js';
import { MonitorModule } from '../ui/monitor.js';
import { EventBus } from '../core/event-bus.js';
import { CHANNEL_NAME, MSG } from '../core/protocol.js';

export const ProjectorModule = {
    channel: null,
    projectorWindow: null,

    init() {
        this.channel = new BroadcastChannel(CHANNEL_NAME);

        this.channel.onmessage = (e) => {
            if (!e.data) return;

            switch (e.data.type) {
                case MSG.PROJECTOR_READY:
                    // A freshly opened projector needs the current configuration.
                    this.sendInit();
                    break;
                case MSG.PREVIEW_FRAME:
                    PreviewModule.draw(e.data.data);
                    break;
                case MSG.PROJECTOR_STATS:
                    MonitorModule.onProjectorStats(e.data.data);
                    break;
            }
        };

        PreviewModule.init();

        // An already-open projector answers with PROJECTOR_READY, which pushes
        // the current effects/transition state to it (e.g. after a reload).
        this.channel.postMessage({ type: MSG.PROJECTOR_QUERY, data: {} });

        const openBtn = document.getElementById('btn-open-projector');
        if (openBtn) {
            openBtn.addEventListener('click', () => this.openProjector());
        }
    },

    openProjector() {
        if (this.projectorWindow && !this.projectorWindow.closed) {
            this.projectorWindow.focus();
            return;
        }

        this.projectorWindow = window.open(
            'projector.html',
            'VJ_Projector',
            'width=1920,height=1080,menubar=no,toolbar=no,location=no,status=no'
        );

        if (!this.projectorWindow) {
            EventBus.emit('notify', { message: 'Projector window was blocked by the browser' });
        }
    },

    sendInit() {
        // INIT tells the projector the operator is connected (it switches the
        // signal hint from "connecting" to "awaiting playback").
        this.channel.postMessage({ type: MSG.INIT, data: {} });
        if (StateModule.state.capabilities) {
            this.setCapabilities(StateModule.state.capabilities.caps);
        }
        this.updateEffects(StateModule.getMasterEffects());
        this.updateTransition(StateModule.state.transition);
    },

    playVideo(padIndex, pad, channelIndex) {
        this.channel.postMessage({ type: MSG.STOP_ALL, data: {} });
        this.channel.postMessage({
            type: MSG.PLAY_VIDEO,
            data: {
                padIndex,
                videoUrl: pad.videoUrl,
                channelIndex,
                settings: {
                    inPoint: pad.inPoint,
                    outPoint: pad.outPoint,
                    loop: pad.loop,
                    speed: pad.speed,
                    opacity: pad.opacity,
                    volume: pad.volume,
                    blendMode: 'normal'
                }
            }
        });
    },

    stopVideo(padIndex) {
        this.channel.postMessage({ type: MSG.STOP_VIDEO, data: { padIndex } });
    },

    stopAll() {
        this.channel.postMessage({ type: MSG.STOP_ALL, data: {} });
    },

    updateChannel(channelIndex, settings) {
        this.channel.postMessage({ type: MSG.UPDATE_CHANNEL, data: { channelIndex, settings } });
    },

    updateEffects(effects) {
        this.channel.postMessage({ type: MSG.UPDATE_EFFECTS, data: effects });
    },

    // Push the workspace-benchmark output profile to the projector (scene cap,
    // glitch budget, preview rate, allowed glitch types).
    setCapabilities(caps) {
        if (!caps) return;
        this.channel.postMessage({ type: MSG.SET_CAPABILITIES, data: caps });
    },

    updateTransition(transition) {
        this.channel.postMessage({ type: MSG.UPDATE_TRANSITION, data: transition });
    }
};
