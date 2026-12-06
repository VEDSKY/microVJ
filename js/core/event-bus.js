// VJ SAMPLER — lightweight publish/subscribe event bus.
'use strict';

export const EventBus = {
    events: {},

    on(event, callback) {
        if (!this.events[event]) {
            this.events[event] = [];
        }
        this.events[event].push(callback);
        // Return an unsubscribe helper for convenience.
        return () => this.off(event, callback);
    },

    off(event, callback) {
        if (this.events[event]) {
            this.events[event] = this.events[event].filter(cb => cb !== callback);
        }
    },

    emit(event, data) {
        const listeners = this.events[event];
        if (!listeners) return;
        // Copy so handlers can safely unsubscribe during dispatch.
        listeners.slice().forEach(callback => callback(data));
    }
};
