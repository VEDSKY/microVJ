// VJ SAMPLER — projector glitch effects (CPU pixel processing).
// Each function mutates and returns an ImageData buffer.
//
// PERFORMANCE: these routines run on the small, software-backed glitch buffer
// owned by projector.js (≤ 640×360), never on the full-resolution scene. All
// temporary buffers are reused between frames so a live show does not create
// garbage every frame (the old code allocated a full copy per pass).
'use strict';

// Reusable copy of the source pixels (grown on demand, never shrunk).
let scratch = new Uint8ClampedArray(0);

function getScratch(length) {
    if (scratch.length < length) scratch = new Uint8ClampedArray(length);
    return scratch;
}

// Small, fast xorshift32 PRNG for per-pixel noise (Math.random() is slower and
// the previous Math.sin() call per pixel made the noise pass the hottest).
function nextRandom(state) {
    let x = state >>> 0;
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    return x >>> 0;
}

export function applyGlitch(imageData, glitch, time) {
    if (!glitch || !glitch.enabled || glitch.type === 'none') return imageData;

    const intensity = glitch.intensity / 100;
    const speed = glitch.speed;

    switch (glitch.type) {
        case 'shift':
            return glitchChannelShift(imageData, intensity, time, speed);
        case 'rgb':
            return glitchRGBSplit(imageData, glitch.rgbOffset * intensity, time, speed);
        case 'noise':
            return glitchNoise(imageData, glitch.noiseAmount * intensity, time, speed);
        case 'scanline':
            return glitchScanlines(imageData, intensity, time, speed);
        case 'wave':
            return glitchWave(imageData, glitch.waveAmount * intensity, time, speed);
        case 'pixelate':
            return glitchPixelate(imageData, Math.max(1, Math.floor(glitch.pixelSize * (intensity + 0.5))));
        default:
            return imageData;
    }
}

// Vertical + horizontal shift of the red channel. Only the pixels that still
// have a valid source are written; the hot loop has no per-pixel bounds math.
function glitchChannelShift(imageData, intensity, time, speed) {
    const data = imageData.data;
    const width = imageData.width;
    const height = imageData.height;

    const shiftX = Math.round(Math.sin(time * speed * 10) * intensity * 20);
    const shiftY = Math.round(Math.cos(time * speed * 5) * intensity * 10);

    if (shiftX === 0 && shiftY === 0) return imageData;
    if (Math.abs(shiftX) >= width || Math.abs(shiftY) >= height) return imageData;

    // Copy the source once so shifted reads never hit overwritten pixels.
    const source = getScratch(data.length);
    source.set(data.subarray(0, data.length));

    const startX = Math.max(0, -shiftX);
    const endX = Math.min(width, width - shiftX);

    for (let y = 0; y < height; y++) {
        const srcY = y + shiftY;
        if (srcY < 0 || srcY >= height) continue;

        const dstRow = y * width;
        const srcRow = srcY * width;

        for (let x = startX; x < endX; x++) {
            data[(dstRow + x) * 4] = source[(srcRow + x + shiftX) * 4];
        }
    }

    return imageData;
}

function glitchRGBSplit(imageData, offset, time, speed) {
    const data = imageData.data;
    const width = imageData.width;
    const height = imageData.height;
    const source = getScratch(data.length);
    source.set(data.subarray(0, data.length));

    const t = time * speed * 5;
    const rX = Math.round(Math.sin(t) * offset);
    const rY = Math.round(Math.cos(t * 1.3) * offset);
    const gX = Math.round(Math.sin(t + 2) * offset);
    const gY = Math.round(Math.cos(t + 2) * offset);
    const bX = Math.round(Math.sin(t + 4) * offset);
    const bY = Math.round(Math.cos(t + 4) * offset);

    for (let y = 0; y < height; y++) {
        const dstRow = y * width;

        let srcY = y + rY;
        if (srcY >= 0 && srcY < height && Math.abs(rX) < width) {
            const base = srcY * width;
            const startX = Math.max(0, -rX);
            const endX = Math.min(width, width - rX);
            for (let x = startX; x < endX; x++) {
                data[(dstRow + x) * 4] = source[(base + x + rX) * 4];
            }
        }

        srcY = y + gY;
        if (srcY >= 0 && srcY < height && Math.abs(gX) < width) {
            const base = srcY * width;
            const startX = Math.max(0, -gX);
            const endX = Math.min(width, width - gX);
            for (let x = startX; x < endX; x++) {
                data[(dstRow + x) * 4 + 1] = source[(base + x + gX) * 4 + 1];
            }
        }

        srcY = y + bY;
        if (srcY >= 0 && srcY < height && Math.abs(bX) < width) {
            const base = srcY * width;
            const startX = Math.max(0, -bX);
            const endX = Math.min(width, width - bX);
            for (let x = startX; x < endX; x++) {
                data[(dstRow + x) * 4 + 2] = source[(base + x + bX) * 4 + 2];
            }
        }
    }

    return imageData;
}

function glitchNoise(imageData, amount, time, speed) {
    const threshold = amount * 255;
    if (threshold <= 0) return imageData;

    const data = imageData.data;
    // Seed from the animation clock so the pattern changes on every pass.
    let state = (Math.floor(time * speed * 1000) ^ 0x9e3779b9) >>> 0;
    if (state === 0) state = 1;

    for (let i = 0; i < data.length; i += 4) {
        state = nextRandom(state);

        if ((state & 255) < threshold) {
            data[i] = state & 255;
            data[i + 1] = (state >>> 8) & 255;
            data[i + 2] = (state >>> 16) & 255;
        }
    }

    return imageData;
}

function glitchScanlines(imageData, intensity, time, speed) {
    const strength = intensity * 0.7;
    const factor = 1 - strength * 0.5;
    if (factor >= 0.999) return imageData;

    const data = imageData.data;
    const width = imageData.width;
    const height = imageData.height;

    const timeShift = Math.sin(time * speed * 20) * 5;
    const rowLength = width * 4;

    for (let y = 0; y < height; y++) {
        // Normalise the phase so negative shifts do not darken every row.
        let phase = (y + timeShift) % 10;
        if (phase < 0) phase += 10;
        if (phase >= 2) continue;

        const start = y * rowLength;
        const end = start + rowLength;
        for (let i = start; i < end; i += 4) {
            data[i] *= factor;
            data[i + 1] *= factor;
            data[i + 2] *= factor;
        }
    }

    return imageData;
}

function glitchWave(imageData, amount, time, speed) {
    const data = imageData.data;
    const width = imageData.width;
    const height = imageData.height;
    const source = getScratch(data.length);
    source.set(data.subarray(0, data.length));

    const waveFreq = 0.05;
    const waveSpeed = time * speed * 5;

    for (let y = 0; y < height; y++) {
        const waveX = Math.round(Math.sin(y * waveFreq + waveSpeed) * amount);
        if (waveX === 0) continue;
        if (Math.abs(waveX) >= width) continue;

        const row = y * width;
        // A whole row is a contiguous block → one native copy per row instead
        // of a per-pixel loop.
        if (waveX > 0) {
            data.set(source.subarray((row + waveX) * 4, (row + width) * 4), row * 4);
        } else {
            const shift = -waveX;
            data.set(source.subarray(row * 4, (row + width - shift) * 4), (row + shift) * 4);
        }
    }

    return imageData;
}

function glitchPixelate(imageData, size) {
    if (size < 2) return imageData;

    const data = imageData.data;
    const width = imageData.width;
    const height = imageData.height;

    for (let y = 0; y < height; y += size) {
        for (let x = 0; x < width; x += size) {
            let r = 0, g = 0, b = 0, count = 0;

            for (let dy = 0; dy < size && y + dy < height; dy++) {
                for (let dx = 0; dx < size && x + dx < width; dx++) {
                    const i = ((y + dy) * width + (x + dx)) * 4;
                    r += data[i];
                    g += data[i + 1];
                    b += data[i + 2];
                    count++;
                }
            }

            r = Math.floor(r / count);
            g = Math.floor(g / count);
            b = Math.floor(b / count);

            for (let dy = 0; dy < size && y + dy < height; dy++) {
                for (let dx = 0; dx < size && x + dx < width; dx++) {
                    const i = ((y + dy) * width + (x + dx)) * 4;
                    data[i] = r;
                    data[i + 1] = g;
                    data[i + 2] = b;
                }
            }
        }
    }

    return imageData;
}
