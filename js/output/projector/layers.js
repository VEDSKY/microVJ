// VJ SAMPLER — projector video layers.
// Owns the <video> elements, their lifecycle (play / stop / park during a
// transition), audio policy and per-channel updates from the operator.
'use strict';

import { clamp } from '../../core/utils.js';
import { STATE } from './state.js';
import { videoLayers } from './dom.js';
import { showStatus } from './status.js';
import { transitionEnabled } from './transitions.js';
import { MAX_OUTGOING } from './settings.js';

export function liveChannels() {
    return STATE.channels.filter(Boolean);
}

// A layer can be drawn once it has at least one decoded frame. Paused layers
// are still drawn on purpose: the last frame has to stay on screen after a
// video ends or is paused at its out point.
export function isDrawable(ch) {
    const video = ch && ch.videoElement;
    return !!(video && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0);
}

export function hasDrawable(layers) {
    return layers.some(isDrawable);
}

export function disposeVideoElement(video) {
    if (!video) return;
    video._disposing = true;
    video.pause();
    video.removeAttribute('src');
    video.load();
    if (video.parentNode) video.parentNode.removeChild(video);
}

export function flushOutgoing() {
    STATE.outgoing.forEach(ch => disposeVideoElement(ch.videoElement));
    STATE.outgoing = [];
}

// Move a layer out of the live set. While a transition is configured the video
// element keeps playing so the transition can crossfade between moving images
// instead of a frozen frame.
function parkChannel(ch) {
    if (!ch || ch.parked) return;
    ch.parked = true;

    // A layer without a decoded frame has nothing to fade out — drop it right
    // away instead of keeping another decoder alive.
    if (!transitionEnabled() || !isDrawable(ch)) {
        disposeVideoElement(ch.videoElement);
        return;
    }

    ch.expiresAt = performance.now() + (parseInt(STATE.transition.duration, 10) || 0) + 250;
    STATE.outgoing.push(ch);

    // Rapid pad triggering must not pile up video decoders: only the most
    // recent outgoing layers are kept for the transition.
    while (STATE.outgoing.length > MAX_OUTGOING) {
        disposeVideoElement(STATE.outgoing.shift().videoElement);
    }

    if (!STATE.activeTransition) {
        // Stopped without an incoming video: fade the parked layers to black.
        STATE.activeTransition = {
            type: 'fade',
            easing: STATE.transition.easing,
            duration: parseInt(STATE.transition.duration, 10) || 0,
            start: performance.now(),
            createdAt: performance.now()
        };
    }
}

export function stopAllVideos() {
    liveChannels().forEach(ch => parkChannel(ch));
    STATE.channels = [];
}

export function stopVideo(padIndex) {
    const index = STATE.channels.findIndex(ch => ch && ch.padIndex === padIndex);
    if (index === -1) return;

    // Keep the array slots stable: mixer channel indexes must keep addressing
    // the same layer.
    const ch = STATE.channels[index];
    STATE.channels[index] = null;
    parkChannel(ch);
}

export function playVideo(data) {
    if (!data || !data.videoUrl) return;

    const { padIndex, videoUrl, channelIndex, settings = {} } = data;

    // Whatever is on screen becomes the outgoing side of the transition.
    stopAllVideos();

    const video = document.createElement('video');
    video.className = 'video-layer';
    video.preload = 'auto';
    video.playsInline = true;
    video.muted = true; // muted autoplay is never blocked by the browser
    video.loop = !!settings.loop;
    video.playbackRate = clamp(settings.speed || 1, 0.0625, 16);
    video.src = videoUrl;

    const ch = {
        padIndex,
        channelIndex,
        videoElement: video,
        settings: { ...settings },
        playing: false,
        wantsPlay: true,
        parked: false
    };

    // Seek to the in point as soon as the duration is known.
    video.addEventListener('loadedmetadata', () => {
        const inPoint = clamp((settings.inPoint || 0) / 1000, 0, Math.max(0, video.duration || 0));
        if (inPoint > 0) {
            try { video.currentTime = inPoint; } catch (err) { /* not seekable yet */ }
        }
    }, { once: true });

    video.addEventListener('ended', () => {
        ch.wantsPlay = false;
        ch.playing = false;
    });

    video.addEventListener('error', () => {
        // Disposing a layer empties its src on purpose; ignore that error.
        if (video._disposing) return;
        console.error('Video error:', video.error);
        showStatus('Video playback error');
    }, { once: true });

    videoLayers.appendChild(video);
    const slot = Number.isInteger(channelIndex) && channelIndex >= 0 ? channelIndex : 0;
    STATE.channels[slot] = ch;

    startPlayback(video, ch);

    // Arm the transition; its clock only starts once the incoming layer is
    // actually drawable (see renderer.js).
    if (STATE.outgoing.length) {
        if (transitionEnabled()) {
            STATE.activeTransition = {
                type: STATE.transition.type,
                easing: STATE.transition.easing,
                duration: parseInt(STATE.transition.duration, 10) || 0,
                start: null,
                createdAt: performance.now()
            };
        } else {
            flushOutgoing();
            STATE.activeTransition = null;
        }
    }
}

// Audio is only allowed once the document has had a user gesture. Until then
// the layer plays muted (muted playback is never blocked) so the picture is
// always on screen; a click on the projector window restores the volume.
function hasUserActivation() {
    const activation = navigator.userActivation;
    return !activation || activation.hasBeenActive;
}

function applyAudioSettings(video, ch) {
    const volume = clamp((ch.settings.volume ?? 100) / 100, 0, 1);

    video.volume = volume;

    if (volume > 0 && hasUserActivation()) {
        video.muted = false;
    } else {
        video.muted = true;
    }

    return !video.muted;
}

function startPlayback(video, ch) {
    // Start muted: muted autoplay is never rejected by the browser policy.
    video.muted = true;

    video.play().then(() => {
        ch.playing = true;

        const audible = applyAudioSettings(video, ch);
        const wantsAudio = (ch.settings.volume ?? 100) > 0;

        if (wantsAudio && !audible) {
            showStatus('Playing (click projector for audio)');
        } else {
            showStatus(`Playing Pad ${ch.padIndex + 1}${ch.settings.loop ? ' (LOOP)' : ''}`);
        }
    }).catch(err => {
        // Should not happen for muted playback, but retry defensively instead
        // of leaving the canvas black.
        console.warn('Playback rejected, retrying muted:', err);
        video.muted = true;

        video.play().then(() => {
            ch.playing = true;
            showStatus('Playing (muted — click projector for audio)');
        }).catch(err2 => {
            // Keep the element: the picture appears as soon as the browser
            // lets it play again (visibility change / user click).
            console.error('Playback error:', err2);
            showStatus('Playback paused by the browser — click projector');
        });
    });
}

// The projector window is often opened without a gesture on the video itself:
// a click re-enables audio for everything that is on screen.
export function resumeAudio() {
    liveChannels().forEach(ch => {
        const video = ch.videoElement;
        if (!video) return;

        if (video.paused && !video.ended && ch.wantsPlay) {
            video.play().catch(() => {});
        }

        applyAudioSettings(video, ch);
    });
}

export function updateChannel(data) {
    if (!data) return;
    const { channelIndex, settings } = data;
    const ch = STATE.channels[channelIndex];
    if (!ch || !ch.videoElement) return;

    const video = ch.videoElement;
    if (settings.opacity !== undefined) ch.settings.opacity = settings.opacity;
    if (settings.volume !== undefined) {
        ch.settings.volume = settings.volume;
        applyAudioSettings(video, ch);
    }
    if (settings.speed !== undefined) video.playbackRate = clamp(settings.speed, 0.0625, 16);
    if (settings.blendMode !== undefined) ch.settings.blendMode = settings.blendMode;
    if (settings.loop !== undefined) {
        ch.settings.loop = settings.loop;
        video.loop = !!settings.loop;
    }
    if (settings.inPoint !== undefined) {
        ch.settings.inPoint = settings.inPoint;
        // Jumping the in point ahead of the playhead only make sense as a seek.
        const target = (settings.inPoint || 0) / 1000;
        if (ch.playing && target > video.currentTime) {
            try { video.currentTime = target; } catch (err) { /* not seekable yet */ }
        }
    }
    if (settings.outPoint !== undefined) {
        ch.settings.outPoint = settings.outPoint;
    }
}

// Enforce the out point of non-looping layers. The element is paused, not
// removed, so its last frame keeps being drawn.
export function enforceOutPoint(ch) {
    const video = ch.videoElement;
    if (!video || video.paused || !ch.playing) return;

    const outPoint = ch.settings.outPoint || 0;
    if (!outPoint) return;

    if (video.currentTime * 1000 < outPoint) return;

    if (ch.settings.loop) {
        try { video.currentTime = (ch.settings.inPoint || 0) / 1000; } catch (err) { /* ignore */ }
    } else {
        ch.wantsPlay = false;
        video.pause();
    }
}

// Browsers pause background/hidden media to save power (and autoplay may be
// blocked). Retry once per second so the picture always comes back.
export function retryPlayback(now) {
    if (now - STATE.lastRetryAt < 1000) return;
    STATE.lastRetryAt = now;
    if (document.visibilityState !== 'visible') return;

    liveChannels().forEach(ch => {
        const video = ch.videoElement;
        if (!video || !ch.wantsPlay || video.ended) return;

        if (!video.paused) {
            ch.playing = true;
            return;
        }

        if (video.readyState >= 2) {
            // A paused element may have been blocked while unmuted; muting
            // guarantees that play() is accepted.
            video.muted = true;
            video.play().then(() => {
                ch.playing = true;
                applyAudioSettings(video, ch);
            }).catch(() => {});
        }
    });
}

// Release every decoder on window unload.
export function disposeAll() {
    liveChannels().forEach(ch => disposeVideoElement(ch.videoElement));
    flushOutgoing();
}
