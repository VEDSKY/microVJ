// VJ SAMPLER — application bootstrap. Wires the modules together.
'use strict';

import { StateModule } from './core/state.js';
import { PadModule } from './live/pads.js';
import { MixerModule } from './live/mixer.js';
import { EffectsModule } from './live/effects.js';
import { ProjectorModule } from './output/bridge.js';
import { UIModule } from './ui/ui.js';
import { MIDIModule } from './live/midi.js';
import { MonitorModule } from './ui/monitor.js';
import { WorkspaceModule } from './ui/workspace.js';
import { BenchmarkModule } from './ui/benchmark.js';
import { VideoModule } from './media/video.js';

const App = {
    async init() {
        PadModule.init();
        MixerModule.init();
        EffectsModule.init();
        ProjectorModule.init();
        UIModule.init();
        MonitorModule.init();
        WorkspaceModule.init();

        // Reflect current defaults in the UI and push them to any open projector.
        EffectsModule.syncFromState();

        await MIDIModule.init();

        StateModule.selectPad(0);

        // Loads a cached device profile or schedules the workspace benchmark.
        await BenchmarkModule.init();
    }
};

// Clip URLs are reference-counted; release the remainder on unload.
window.addEventListener('beforeunload', () => VideoModule.releaseAll());

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => App.init());
} else {
    App.init();
}
