// VJ SAMPLER — operator ↔ projector BroadcastChannel protocol.
// Both windows import these constants so a message type is never spelled by
// hand in more than one place.
'use strict';

export const CHANNEL_NAME = 'vj-sync';

export const MSG = Object.freeze({
    // operator → projector
    PROJECTOR_QUERY: 'PROJECTOR_QUERY',
    INIT: 'INIT',
    PLAY_VIDEO: 'PLAY_VIDEO',
    STOP_VIDEO: 'STOP_VIDEO',
    STOP_ALL: 'STOP_ALL',
    UPDATE_CHANNEL: 'UPDATE_CHANNEL',
    UPDATE_EFFECTS: 'UPDATE_EFFECTS',
    UPDATE_TRANSITION: 'UPDATE_TRANSITION',
    SET_CAPABILITIES: 'SET_CAPABILITIES',

    // projector → operator
    PROJECTOR_READY: 'PROJECTOR_READY',
    PREVIEW_FRAME: 'PREVIEW_FRAME',
    PROJECTOR_STATS: 'PROJECTOR_STATS'
});
