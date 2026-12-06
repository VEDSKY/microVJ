// VJ SAMPLER — projector compositor and render loop.
// Everything is composited into an internal "scene" canvas and then blitted to
// the visible canvas. The scene is capped in resolution, shrinks automatically
// when compositing is too slow, and renders at 640×360 while the CPU glitch
// pass is active (the glitch pass itself is capped at ~30 fps). Idle periods
// skip compositing entirely.
'use strict';

import { clamp } from '../../core/utils.js';
import { STATE } from './state.js';
import { caps } from './capabilities.js';
import { canvas, ctx } from './dom.js';
import { GlitchPass } from './glitch-pass.js';
import { sendPreviewFrame } from './preview.js';
import { sampleFrameRate, maybeSendStats } from './stats.js';
import {
    liveChannels,
    isDrawable,
    hasDrawable,
    enforceOutPoint,
    retryPlayback,
    disposeVideoElement,
    flushOutgoing
} from './layers.js';
import { easeProgress } from './transitions.js';
import { setSignalOverlay } from './status.js';
import { fitContain, buildFilter } from './draw.js';
import {
    GLITCH_SCENE_WIDTH,
    GLITCH_SCENE_HEIGHT,
    INCOMING_WAIT_MS,
    QUALITY_SAMPLE_MS,
    QUALITY_SLOW_MS,
    QUALITY_FAST_MS,
    QUALITY_STEP_DOWN,
    QUALITY_STEP_UP
} from './settings.js';

const scene = document.createElement('canvas');
const sctx = scene.getContext('2d', { alpha: false });

const START_TIME = performance.now();

// Keep the internal scene within the resolution budget. While the CPU glitch
// pass runs the scene is rendered at a much smaller resolution and upscaled;
// the adaptive quality factor shrinks it further when frames are too slow.
function ensureScene() {
    const glitching = GlitchPass.isActive();

    const maxW = glitching ? GLITCH_SCENE_WIDTH : caps.sceneWidth;
    const maxH = glitching ? GLITCH_SCENE_HEIGHT : caps.sceneHeight;
    const baseScale = Math.min(1, maxW / canvas.width, maxH / canvas.height);
    const scale = baseScale * STATE.quality;

    const width = Math.max(2, Math.round(canvas.width * scale));
    const height = Math.max(2, Math.round(canvas.height * scale));

    if (width !== STATE.sceneWidth || height !== STATE.sceneHeight) {
        STATE.sceneWidth = width;
        STATE.sceneHeight = height;
        scene.width = width;
        scene.height = height;
    }

    // The glitch buffer always mirrors the scene resolution.
    if (glitching) GlitchPass.resize(STATE.sceneWidth, STATE.sceneHeight);

    return glitching;
}

// Draw a list of layers with a shared alpha multiplier and an optional clip
// rectangle (used by the wipe transitions).
function drawLayers(layers, alphaMultiplier, clipRect) {
    layers.forEach(ch => {
        if (!isDrawable(ch)) return;

        const video = ch.videoElement;
        const layerAlpha = clamp((ch.settings.opacity ?? 100) / 100, 0, 1) * alphaMultiplier;
        if (layerAlpha <= 0) return;

        sctx.save();
        if (clipRect) {
            sctx.beginPath();
            sctx.rect(clipRect.x, clipRect.y, clipRect.w, clipRect.h);
            sctx.clip();
        }

        sctx.globalAlpha = layerAlpha;
        const rect = fitContain(video.videoWidth, video.videoHeight, STATE.sceneWidth, STATE.sceneHeight);
        sctx.drawImage(video, rect.x, rect.y, rect.w, rect.h);
        sctx.restore();
    });
}

function render(now) {
    requestAnimationFrame(render);

    STATE.time = (now - START_TIME) / 1000;

    const timestamp = performance.now();

    sampleFrameRate(timestamp);
    maybeSendStats(timestamp);

    // Retire layers whose fade-out window has elapsed.
    if (STATE.outgoing.length) {
        STATE.outgoing = STATE.outgoing.filter(ch => {
            if (ch.expiresAt && ch.expiresAt < timestamp) {
                disposeVideoElement(ch.videoElement);
                return false;
            }
            return true;
        });
    }

    const incoming = liveChannels();

    incoming.forEach(enforceOutPoint);
    retryPlayback(timestamp);

    const drawableIncoming = hasDrawable(incoming);
    const drawableOutgoing = hasDrawable(STATE.outgoing);

    // Nothing on screen and no transition running: present black once and skip
    // the whole compositing pipeline. An idle projector now costs ~0 % CPU
    // instead of blitting a black 1080p canvas 60×/second.
    if (!drawableIncoming && !drawableOutgoing && !STATE.activeTransition) {
        if (!STATE.idle) {
            STATE.idle = true;
            STATE.hasSignal = false;
            ctx.fillStyle = '#000';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        setSignalOverlay(true);
        return;
    }
    STATE.idle = false;

    const composeStart = performance.now();
    const glitching = ensureScene();
    const outgoing = STATE.outgoing;

    // --- background ---
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.globalAlpha = 1;
    sctx.filter = 'none';
    sctx.fillStyle = '#000';
    sctx.fillRect(0, 0, STATE.sceneWidth, STATE.sceneHeight);

    // --- master geometry + colour ---
    const fx = STATE.masterEffects;
    sctx.save();
    sctx.translate(STATE.sceneWidth / 2, STATE.sceneHeight / 2);
    sctx.scale((fx.zoom || 100) / 100, (fx.zoom || 100) / 100);
    sctx.rotate(((fx.rotate || 0) * Math.PI) / 180);
    sctx.translate(-STATE.sceneWidth / 2, -STATE.sceneHeight / 2);
    sctx.filter = buildFilter(fx);

    const active = STATE.activeTransition;

    if (active && outgoing.length) {
        // Do not start the clock until the incoming layer has a frame; until
        // then the outgoing layers are shown at full strength.
        if (active.start === null) {
            if (hasDrawable(incoming)) {
                active.start = timestamp;
            } else if (timestamp - active.createdAt > INCOMING_WAIT_MS) {
                active.start = active.createdAt;
            }
        }

        const progress = active.start === null
            ? 0
            : clamp((timestamp - active.start) / Math.max(1, active.duration), 0, 1);
        const e = easeProgress(progress, active.easing);

        switch (active.type) {
            case 'fade':
                drawLayers(outgoing, Math.max(0, 1 - e * 2), null);
                drawLayers(incoming, Math.max(0, e * 2 - 1), null);
                break;

            case 'wipe-left':
                drawLayers(outgoing, 1, null);
                drawLayers(incoming, 1, { x: 0, y: 0, w: STATE.sceneWidth * e, h: STATE.sceneHeight });
                break;

            case 'wipe-right':
                drawLayers(outgoing, 1, null);
                drawLayers(incoming, 1, {
                    x: STATE.sceneWidth * (1 - e),
                    y: 0,
                    w: STATE.sceneWidth * e,
                    h: STATE.sceneHeight
                });
                break;

            case 'zoom': {
                drawLayers(outgoing, 1, null);
                sctx.save();
                sctx.translate(STATE.sceneWidth / 2, STATE.sceneHeight / 2);
                const scale = 1.6 - 0.6 * e;
                sctx.scale(scale, scale);
                sctx.translate(-STATE.sceneWidth / 2, -STATE.sceneHeight / 2);
                drawLayers(incoming, e, null);
                sctx.restore();
                break;
            }

            case 'crossfade':
            default:
                drawLayers(outgoing, 1 - e, null);
                drawLayers(incoming, e, null);
                break;
        }

        if (progress >= 1) {
            flushOutgoing();
            STATE.activeTransition = null;
        }
    } else {
        // No outgoing layers left (or no transition): make sure a stale
        // transition never lingers.
        STATE.activeTransition = null;
        drawLayers(incoming, 1, null);
    }

    sctx.restore();
    sctx.filter = 'none';
    sctx.globalAlpha = 1;

    // --- glitch (CPU pass on a small, software-backed buffer) ---
    const glitchActive = glitching && (drawableIncoming || drawableOutgoing);

    let presentSource = scene;
    let presentWidth = STATE.sceneWidth;
    let presentHeight = STATE.sceneHeight;

    if (glitchActive) {
        if (STATE.glitchReady && timestamp - STATE.lastGlitchAt < caps.glitchInterval) {
            // The pixel pass is capped (~30 fps by default): between passes the
            // previous glitched frame is presented as-is instead of re-running
            // the CPU loop (the picture runs at 30 fps while glitching, which
            // is far better than collapsing to single-digit frame rates).
            const last = GlitchPass.canvas;
            ctx.drawImage(last, 0, 0, canvas.width, canvas.height);
            STATE.hasSignal = true;
            setSignalOverlay(false);
            sendPreviewFrame(timestamp, last, last.width, last.height);
            return;
        }

        if (GlitchPass.render(scene, timestamp)) {
            presentSource = GlitchPass.canvas;
            presentWidth = GlitchPass.canvas.width;
            presentHeight = GlitchPass.canvas.height;
        }
    } else if (STATE.glitchReady) {
        GlitchPass.reset();
    }

    // --- present ---
    ctx.drawImage(presentSource, 0, 0, canvas.width, canvas.height);
    STATE.hasSignal = true;
    setSignalOverlay(false);

    sendPreviewFrame(timestamp, presentSource, presentWidth, presentHeight);

    // Adapt the internal scene resolution to the measured compositing cost.
    updateQuality(performance.now() - composeStart);
}

// Dynamic resolution: when compositing regularly takes longer than a 60 fps
// budget the scene is rendered smaller; it is restored once there is headroom.
function updateQuality(frameMs) {
    STATE.frameMs = STATE.frameMs * 0.88 + frameMs * 0.12;
    STATE.qualityTimer += frameMs;

    if (STATE.qualityTimer < QUALITY_SAMPLE_MS) return;
    STATE.qualityTimer = 0;

    if (STATE.frameMs > QUALITY_SLOW_MS && STATE.quality > caps.minQuality) {
        STATE.quality = Math.max(caps.minQuality, STATE.quality - QUALITY_STEP_DOWN);
    } else if (STATE.frameMs < QUALITY_FAST_MS && STATE.quality < 1) {
        STATE.quality = Math.min(1, STATE.quality + QUALITY_STEP_UP);
    }
}

export function startRenderer() {
    requestAnimationFrame(render);
}


