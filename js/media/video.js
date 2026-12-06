// VJ SAMPLER — video file loading (metadata + thumbnail).
// The operator window no longer decodes videos for playback: output happens
// exclusively in the projector window, which removes the old double-decoding.
//
// Object URLs are reference-counted: the library and every pad that uses a
// clip hold one reference each, so a URL is revoked only after the last user
// is gone. Without this a long session leaked one decoded blob per cleared pad.
'use strict';

const LOAD_TIMEOUT_MS = 10000;
const THUMBNAIL_TIMEOUT_MS = 4000;
const THUMBNAIL_WIDTH = 160;
const THUMBNAIL_HEIGHT = 90;

const urlRefs = new Map();

function retainUrl(url) {
    if (!url || !url.startsWith('blob:')) return;
    urlRefs.set(url, (urlRefs.get(url) || 0) + 1);
}

function releaseUrl(url) {
    if (!url || !url.startsWith('blob:')) return;
    const count = (urlRefs.get(url) || 0) - 1;
    if (count > 0) {
        urlRefs.set(url, count);
        return;
    }
    urlRefs.delete(url);
    URL.revokeObjectURL(url);
}

export const VideoModule = {
    /**
     * Load a video file, read its metadata and generate a thumbnail.
     * Resolves with everything needed to add it to the library / a pad.
     */
    loadVideo(file) {
        return new Promise((resolve, reject) => {
            const video = document.createElement('video');
            const url = URL.createObjectURL(file);
            let settled = false;
            let timer = null;

            const disposeElement = () => {
                video.removeAttribute('src');
                video.load();
            };

            const fail = (err) => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                disposeElement();
                // Not registered yet, so revoke it directly.
                URL.revokeObjectURL(url);
                reject(err);
            };

            timer = setTimeout(() => {
                fail(new Error(`Timed out loading video: ${file.name}`));
            }, LOAD_TIMEOUT_MS);

            video.preload = 'metadata';
            video.muted = true;
            video.src = url;

            video.onloadedmetadata = () => {
                const canvas = document.createElement('canvas');
                canvas.width = THUMBNAIL_WIDTH;
                canvas.height = THUMBNAIL_HEIGHT;
                const ctx = canvas.getContext('2d');

                const finish = () => {
                    if (settled) return;
                    settled = true;
                    clearTimeout(timer);

                    let thumbnail = '';
                    try {
                        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                        thumbnail = canvas.toDataURL('image/jpeg', 0.7);
                    } catch (err) {
                        // A broken frame should not abort loading the clip.
                    }

                    // Release the throwaway decoding element.
                    disposeElement();

                    retainUrl(url); // library reference
                    resolve({
                        file,
                        url,
                        fileName: file.name,
                        duration: video.duration * 1000,
                        width: video.videoWidth,
                        height: video.videoHeight,
                        thumbnail
                    });
                };

                // Seek a little past the start to avoid black frames. Some
                // containers never fire `seeked`; the fallback timer keeps the
                // promise from hanging.
                video.onseeked = finish;
                try {
                    video.currentTime = Math.min(0.1, (video.duration || 1) / 2);
                } catch (err) {
                    setTimeout(finish, 0);
                    return;
                }
                setTimeout(finish, THUMBNAIL_TIMEOUT_MS);
            };

            video.onerror = () => fail(new Error(`Failed to load video: ${file.name}`));
        });
    },

    // Take / drop a reference on a clip URL (pads, paste, library).
    retain(url) {
        retainUrl(url);
    },

    release(url) {
        releaseUrl(url);
    },

    // Revoke everything (page unload).
    releaseAll() {
        urlRefs.forEach((_, url) => URL.revokeObjectURL(url));
        urlRefs.clear();
    }
};

