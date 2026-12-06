// VJ SAMPLER — MASTER OUT preview stream.
// Push a downscaled frame to the operator so its MASTER OUT canvas shows the
// real output (the operator never decodes video itself).
// Raw pixels are sent instead of a JPEG data URL: encoding the JPEG 8×/second
// was a synchronous stall in the projector, and decoding it stalled the
// operator's UI.
'use strict';

import { STATE } from './state.js';
import { caps } from './capabilities.js';
import { fitContain } from './draw.js';
import { post } from './link.js';
import { MSG } from '../../core/protocol.js';
import { PREVIEW_WIDTH, PREVIEW_HEIGHT } from './settings.js';

const canvas = document.createElement('canvas');
canvas.width = PREVIEW_WIDTH;
canvas.height = PREVIEW_HEIGHT;
const ctx = canvas.getContext('2d', { willReadFrequently: true });

export function sendPreviewFrame(timestamp, source, sourceWidth, sourceHeight) {
    if (timestamp - STATE.lastPreviewAt < caps.previewInterval) return;
    STATE.lastPreviewAt = timestamp;
    if (document.hidden) return;

    try {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const rect = fitContain(
            sourceWidth || STATE.sceneWidth,
            sourceHeight || STATE.sceneHeight,
            canvas.width,
            canvas.height
        );
        ctx.drawImage(source, rect.x, rect.y, rect.w, rect.h);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

        post(MSG.PREVIEW_FRAME, {
            width: imageData.width,
            height: imageData.height,
            pixels: imageData.data
        });
    } catch (err) {
        // A tainted canvas (cross-origin source) simply gets no preview.
    }
}
