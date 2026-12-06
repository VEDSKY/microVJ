// VJ SAMPLER — operator link (BroadcastChannel wrapper).
// Every module that talks to the operator console goes through this single
// channel, so the projector window never creates a second connection.
'use strict';

import { CHANNEL_NAME } from '../../core/protocol.js';

export const bus = new BroadcastChannel(CHANNEL_NAME);

// Post a protocol message. Messages that carry no payload (e.g.
// PROJECTOR_READY) keep the previous shape without a `data` field.
export function post(type, data) {
    bus.postMessage(data === undefined ? { type } : { type, data });
}
