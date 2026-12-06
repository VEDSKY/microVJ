// VJ SAMPLER — project persistence (localStorage), .vjproj export/import and scenes.
'use strict';

import { DEFAULT_TRANSITION, clone } from './config.js';
import { StateModule } from './state.js';
import { EventBus } from './event-bus.js';

const STORAGE_KEY = 'vj-sampler-project';
const SCENES_KEY = 'vj-sampler-scenes';

export const StorageModule = {
    // Build a serialisable snapshot of the current session.
    buildProject() {
        const state = StateModule.state;
        return {
            version: '2.0',
            name: state.projectName,
            created: new Date().toISOString(),
            bpm: state.bpm,
            pads: state.pads.map(pad => ({
                index: pad.index,
                inPoint: pad.inPoint,
                outPoint: pad.outPoint,
                loop: pad.loop,
                speed: pad.speed,
                opacity: pad.opacity,
                volume: pad.volume,
                colorGroup: pad.colorGroup,
                midiNote: pad.midiNote
            })),
            masterEffects: clone(state.masterEffects),
            transition: { ...state.transition },
            midiMappings: { ...state.midiMappings }
        };
    },

    applyProject(project) {
        if (!project) return;
        const state = StateModule.state;

        if (project.name) state.projectName = project.name;
        if (project.bpm) state.bpm = project.bpm;

        StateModule.restoreMasterEffects(project.masterEffects);

        state.transition = { ...DEFAULT_TRANSITION, ...(project.transition || {}) };
        state.midiMappings = project.midiMappings ? { ...project.midiMappings } : {};

        if (Array.isArray(project.pads)) {
            project.pads.forEach(saved => {
                if (!saved || typeof saved.index !== 'number') return;
                const pad = state.pads[saved.index];
                if (!pad) return;
                // Only restore non-media settings; video files are not persisted.
                ['inPoint', 'outPoint', 'loop', 'speed', 'opacity', 'volume', 'colorGroup', 'midiNote']
                    .forEach(key => {
                        if (saved[key] !== undefined) pad[key] = saved[key];
                    });
            });
        }

        EventBus.emit('state:restored');
    },

    saveProject() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(this.buildProject()));
            EventBus.emit('notify', { message: 'Project saved' });
            return true;
        } catch (err) {
            console.error('Failed to save project:', err);
            EventBus.emit('notify', { message: 'Failed to save project' });
            return false;
        }
    },

    loadProject() {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            EventBus.emit('notify', { message: 'No saved project found' });
            return false;
        }

        try {
            this.applyProject(JSON.parse(raw));
            EventBus.emit('notify', { message: 'Project loaded (re-import video files)' });
            return true;
        } catch (err) {
            console.error('Failed to load project:', err);
            EventBus.emit('notify', { message: 'Failed to load project' });
            return false;
        }
    },

    exportProject() {
        const project = this.buildProject();
        const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const safeName = (project.name || 'vj-project').replace(/[^\w.-]+/g, '_');
        const link = document.createElement('a');
        link.href = url;
        link.download = `${safeName}.vjproj`;
        link.click();

        // Safari may cancel the download when the URL is revoked synchronously.
        setTimeout(() => URL.revokeObjectURL(url), 0);
        EventBus.emit('notify', { message: 'Exported .vjproj' });
    },

    importProject(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                try {
                    this.applyProject(JSON.parse(reader.result));
                    EventBus.emit('notify', { message: `Imported ${file.name}` });
                    resolve();
                } catch (err) {
                    console.error('Failed to import project:', err);
                    EventBus.emit('notify', { message: 'Invalid .vjproj file' });
                    reject(err);
                }
            };
            reader.onerror = () => reject(reader.error);
            reader.readAsText(file);
        });
    },

    // ----- Scenes -----
    listScenes() {
        const raw = localStorage.getItem(SCENES_KEY);
        if (!raw) return [];
        try {
            const list = JSON.parse(raw);
            return Array.isArray(list) ? list : [];
        } catch {
            return [];
        }
    },

    persistScenes(scenes) {
        localStorage.setItem(SCENES_KEY, JSON.stringify(scenes));
        EventBus.emit('scenes:changed');
    },

    saveScene(name) {
        const scenes = this.listScenes();
        scenes.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            name: name || `Scene ${scenes.length + 1}`,
            created: new Date().toISOString(),
            data: this.buildProject()
        });
        this.persistScenes(scenes);
        EventBus.emit('notify', { message: `Scene "${name}" saved` });
    },

    applyScene(id) {
        const scene = this.listScenes().find(s => s.id === id);
        if (!scene) return;
        this.applyProject(scene.data);
        EventBus.emit('notify', { message: `Scene "${scene.name}" loaded` });
    },

    removeScene(id) {
        this.persistScenes(this.listScenes().filter(s => s.id !== id));
    }
};
