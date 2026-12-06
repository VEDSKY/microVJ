// VJ SAMPLER — pure drawing helpers used by the projector compositor.
'use strict';

// Fit a source rect into a target rect preserving aspect ratio (contain).
export function fitContain(sourceWidth, sourceHeight, targetWidth, targetHeight) {
    if (!sourceWidth || !sourceHeight) {
        return { x: 0, y: 0, w: targetWidth, h: targetHeight };
    }

    const sourceAspect = sourceWidth / sourceHeight;
    const targetAspect = targetWidth / targetHeight;

    if (sourceAspect > targetAspect) {
        const drawHeight = targetWidth / sourceAspect;
        return { x: 0, y: (targetHeight - drawHeight) / 2, w: targetWidth, h: drawHeight };
    }

    const drawWidth = targetHeight * sourceAspect;
    return { x: (targetWidth - drawWidth) / 2, y: 0, w: drawWidth, h: targetHeight };
}

// The CSS filter string only changes when a slider moves — cache it instead of
// rebuilding/allocating it on every frame.
let cachedFilterKey = '';
let cachedFilter = 'none';

export function buildFilter(fx) {
    const key = `${fx.brightness}|${fx.contrast}|${fx.saturation}|${fx.hue}|${fx.blur}|${fx.grayscale}`;
    if (key === cachedFilterKey) return cachedFilter;

    cachedFilterKey = key;
    const filters = [];

    if (fx.brightness) filters.push(`brightness(${100 + fx.brightness}%)`);
    if (fx.contrast) filters.push(`contrast(${100 + fx.contrast}%)`);
    if (fx.saturation) filters.push(`saturate(${100 + fx.saturation}%)`);
    if (fx.hue) filters.push(`hue-rotate(${fx.hue}deg)`);
    if (fx.blur > 0) filters.push(`blur(${fx.blur}px)`);
    if (fx.grayscale > 0) filters.push(`grayscale(${fx.grayscale}%)`);

    cachedFilter = filters.length ? filters.join(' ') : 'none';
    return cachedFilter;
}
