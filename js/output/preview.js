// VJ SAMPLER — MASTER OUT preview canvas (operator console).
// The projector renders the real output; this module receives small raw-pixel
// frames from it over BroadcastChannel and draws them onto #preview-canvas.
// Keeping the decoding in the projector window means the operator never has to
// decode video twice, and raw pixels avoid a JPEG encode/decode stall.
'use strict';

const PLACEHOLDER_TEXT = 'No signal';
const STALE_FRAME_MS = 2500;

export const PreviewModule = {
    canvas: null,
    ctx: null,
    frame: null,          // ImageData reused for raw-pixel frames
    frameCanvas: null,    // offscreen canvas the raw pixels are blitted through
    frameCtx: null,
    showingPlaceholder: true,
    lastFrameAt: 0,
    watchdog: null,

    init() {
        this.canvas = document.getElementById('preview-canvas');
        if (!this.canvas) return;

        this.ctx = this.canvas.getContext('2d');

        this.resize();
        if (typeof ResizeObserver !== 'undefined') {
            new ResizeObserver(() => this.resize()).observe(this.canvas);
        } else {
            window.addEventListener('resize', () => this.resize());
        }

        // The projector pushes frames only while it is open; dim the preview
        // again when the stream stops.
        this.watchdog = setInterval(() => {
            if (performance.now() - this.lastFrameAt > STALE_FRAME_MS) {
                this.placeholder();
            }
        }, 1000);
    },

    // Called by the projector bridge for every PREVIEW_FRAME message.
    draw(data) {
        if (!this.canvas || !data || !data.pixels) return;
        this.lastFrameAt = performance.now();
        this.paintPixels(data);
    },

    paintPixels(frame) {
        const width = frame.width | 0;
        const height = frame.height | 0;
        const pixels = frame.pixels;
        if (!width || !height || !pixels || pixels.length !== width * height * 4) return;

        if (!this.frameCanvas || this.frameCanvas.width !== width || this.frameCanvas.height !== height) {
            this.frameCanvas = document.createElement('canvas');
            this.frameCanvas.width = width;
            this.frameCanvas.height = height;
            this.frameCtx = this.frameCanvas.getContext('2d');
            this.frame = this.frameCtx.createImageData(width, height);
        }

        this.frame.data.set(pixels);
        this.frameCtx.putImageData(this.frame, 0, 0);
        this.paint(this.frameCanvas);
    },

    resize() {
        if (!this.canvas) return;

        const rect = this.canvas.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        const width = Math.max(1, Math.round((rect.width || 120) * dpr));
        const height = Math.max(1, Math.round((rect.height || 120) * dpr));

        if (this.canvas.width !== width) this.canvas.width = width;
        if (this.canvas.height !== height) this.canvas.height = height;

        // Resizing clears the canvas — always repaint the placeholder.
        this.showingPlaceholder = false;
        this.placeholder();
    },

    paint(img) {
        const canvas = this.canvas;
        const ctx = this.ctx;
        if (!canvas || !ctx) return;

        const sourceWidth = img.naturalWidth || img.width;
        const sourceHeight = img.naturalHeight || img.height;
        if (!sourceWidth || !sourceHeight) return;

        this.showingPlaceholder = false;

        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const scale = Math.min(canvas.width / sourceWidth, canvas.height / sourceHeight);
        const width = sourceWidth * scale;
        const height = sourceHeight * scale;

        ctx.drawImage(img, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
    },

    placeholder() {
        const canvas = this.canvas;
        const ctx = this.ctx;
        if (!canvas || !ctx) return;

        // Already showing "NO SIGNAL": do not repaint it every second.
        if (this.showingPlaceholder) return;
        this.showingPlaceholder = true;

        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = 'rgba(236, 238, 243, 0.32)';
        ctx.font = `600 ${Math.max(8, Math.round(canvas.width / 13))}px "Manrope", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(PLACEHOLDER_TEXT, canvas.width / 2, canvas.height / 2);
    }
};
