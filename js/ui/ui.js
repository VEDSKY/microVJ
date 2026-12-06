// VJ SAMPLER — operator UI: tabs, shortcuts, command line, library, scenes.
'use strict';

import { CONFIG } from '../core/config.js';
import { formatTime, midiNoteName, clamp, throttle } from '../core/utils.js';
import { StateModule } from '../core/state.js';
import { EventBus } from '../core/event-bus.js';
import { PadModule } from '../live/pads.js';
import { MixerModule } from '../live/mixer.js';
import { VideoModule } from '../media/video.js';
import { ProjectorModule } from '../output/bridge.js';
import { EffectsModule } from '../live/effects.js';
import { StorageModule } from '../core/storage.js';

export const UIModule = {
    clipboardPad: null,

    init() {
        this.setupTabs();
        this.setupKeyboardShortcuts();
        this.setupCommandLine();
        this.setupMenus();
        this.setupProjectMenu();
        this.setupSidePanel();
        this.setupDialogs();
        this.setupCustomSelects();
        this.setupVideoLibrary();
        this.setupLibrarySearch();
        this.setupPadEditor();
        this.setupClearAll();
        this.setupTempo();
        this.setupMIDILearn();
        this.setupTransitions();
        this.setupScenes();
        this.setupNotify();
        this.setupRestoreHandler();
        this.setupStopAll();
        this.updateLibraryCount();
    },

    setupTabs() {
        const tabBtns = Array.from(document.querySelectorAll('.tab-btn'));
        const panels = Array.from(document.querySelectorAll('.tab-panel'));

        const activate = (btn) => {
            const targetTab = btn.dataset.tab;
            tabBtns.forEach(b => {
                b.classList.remove('active');
                b.setAttribute('aria-selected', 'false');
            });
            panels.forEach(p => p.classList.remove('active'));
            btn.classList.add('active');
            btn.setAttribute('aria-selected', 'true');
            const panel = document.getElementById(`panel-${targetTab}`);
            if (panel) panel.classList.add('active');
        };

        tabBtns.forEach((btn, index) => {
            btn.addEventListener('click', () => activate(btn));
            btn.addEventListener('keydown', (e) => {
                let next = null;
                if (e.key === 'ArrowRight') next = (index + 1) % tabBtns.length;
                else if (e.key === 'ArrowLeft') next = (index - 1 + tabBtns.length) % tabBtns.length;
                else if (e.key === 'Home') next = 0;
                else if (e.key === 'End') next = tabBtns.length - 1;
                if (next === null) return;
                e.preventDefault();
                tabBtns[next].focus();
                activate(tabBtns[next]);
            });
        });
    },

    setupKeyboardShortcuts() {
        const overlay = document.getElementById('keyboard-overlay');
        const showKeys = document.getElementById('btn-show-keys');
        if (showKeys) {
            showKeys.addEventListener('click', () => overlay?.classList.remove('hidden'));
        }
        const closeKeys = document.getElementById('close-keys');
        if (closeKeys) {
            closeKeys.addEventListener('click', () => overlay?.classList.add('hidden'));
        }
        overlay?.addEventListener('click', (e) => {
            if (e.target === overlay) overlay.classList.add('hidden');
        });

        document.addEventListener('keydown', (e) => {
            const target = e.target;
            if (target && target.closest &&
                target.closest('input, textarea, select, [contenteditable="true"], .custom-select, .dropdown-menu, .dialog')) {
                return;
            }

            const key = e.key.toLowerCase();
            const mod = e.ctrlKey || e.metaKey;

            if (key === 'escape') {
                overlay?.classList.add('hidden');
                this.closeMenus?.();
                this.closeSidePanel?.();
                this.closeAllSelects?.();
                this.closeSuggestions?.();
                return;
            }

            // While a dialog, the benchmark or the shortcut sheet is open,
            // transport shortcuts should not fire behind it.
            if (document.querySelector('.modal-shell:not(.hidden)')) return;

            // Clipboard shortcuts. Returning early also keeps the modifier
            // combination from triggering the pad mapped to the same letter
            // (e.g. Ctrl+C used to fire pad 27).
            if (mod) {
                if (key === 'c') {
                    e.preventDefault();
                    this.copyPad();
                } else if (key === 'v') {
                    e.preventDefault();
                    this.pastePad();
                }
                return;
            }
            if (e.altKey) return;

            if (CONFIG.KEYBOARD_MAP[key] !== undefined) {
                e.preventDefault();
                PadModule.playPad(CONFIG.KEYBOARD_MAP[key]);
                return;
            }

            switch (key) {
                case ' ':
                    e.preventDefault();
                    this.stopAll();
                    break;
                case 'p':
                    e.preventDefault();
                    ProjectorModule.openProjector();
                    break;
                case 'm':
                    e.preventDefault();
                    this.toggleMIDILearn();
                    break;
                case 'g':
                    e.preventDefault();
                    EffectsModule.toggleGlitch();
                    break;
                case '[':
                    e.preventDefault();
                    this.setInPoint();
                    break;
                case ']':
                    e.preventDefault();
                    this.setOutPoint();
                    break;
                case 'tab':
                    e.preventDefault();
                    this.selectNextPad();
                    break;
                case 'enter':
                    e.preventDefault();
                    if (StateModule.state.selectedPad !== null) {
                        PadModule.playPad(StateModule.state.selectedPad);
                    }
                    break;
                case 'delete':
                    e.preventDefault();
                    if (StateModule.state.selectedPad !== null) {
                        this.clearPad(StateModule.state.selectedPad);
                    }
                    break;
                case 'escape':
                    overlay?.classList.add('hidden');
                    break;
            }

            if (e.key.startsWith('Arrow')) {
                e.preventDefault();
                this.handleArrowKey(e.key);
            }
        });
    },

    setupMenus() {
        const dropdown = document.getElementById('project-dropdown');
        const trigger = document.getElementById('project-menu-trigger');
        if (!dropdown || !trigger) return;

        const setOpen = (open) => {
            dropdown.classList.toggle('open', open);
            trigger.setAttribute('aria-expanded', String(open));
        };

        trigger.addEventListener('click', (e) => {
            e.stopPropagation();
            setOpen(!dropdown.classList.contains('open'));
        });

        document.addEventListener('click', (e) => {
            if (!dropdown.contains(e.target)) setOpen(false);
        });

        dropdown.querySelectorAll('.dropdown-item').forEach(item => {
            item.addEventListener('click', () => setOpen(false));
        });

        this.closeMenus = () => setOpen(false);
    },

    setupSidePanel() {
        const panel = document.getElementById('side-panel');
        const scrim = document.getElementById('side-panel-scrim');
        const toggle = document.getElementById('btn-toggle-controls');
        const close = document.getElementById('side-panel-close');
        if (!panel) return;

        const setOpen = (open) => {
            if (!open) {
                this.closeAllSelects?.();
                this.closeSuggestions?.();
            }
            panel.classList.toggle('open', open);
            document.body.classList.toggle('controls-open', open);
            toggle?.setAttribute('aria-expanded', String(open));
            toggle?.setAttribute('aria-label', open ? 'Close controls' : 'Open controls');
            if (scrim) {
                if (open) {
                    scrim.hidden = false;
                    void scrim.offsetWidth; // finish the display change before fading in
                    scrim.classList.add('visible');
                } else {
                    scrim.classList.remove('visible');
                    window.setTimeout(() => {
                        if (!panel.classList.contains('open')) scrim.hidden = true;
                    }, 200);
                }
            }
        };

        toggle?.addEventListener('click', () => setOpen(!panel.classList.contains('open')));
        close?.addEventListener('click', () => setOpen(false));
        scrim?.addEventListener('click', () => setOpen(false));
        window.addEventListener('resize', () => {
            if (window.innerWidth > 1100) setOpen(false);
        });

        this.closeSidePanel = () => setOpen(false);
    },

    setupStopAll() {
        document.getElementById('btn-stop-all')?.addEventListener('click', () => {
            this.stopAll();
            this.toast('All clips stopped', 'info');
        });
    },

    setupDialogs() {
        const overlay = document.getElementById('dialog-overlay');
        if (!overlay) return;
        const cancelBtn = document.getElementById('dialog-cancel');
        const closeBtn = document.getElementById('dialog-close');
        const confirmBtn = document.getElementById('dialog-confirm');
        const input = document.getElementById('dialog-input');
        const inputWrap = document.getElementById('dialog-input-wrap');

        const finish = (result) => {
            overlay.classList.add('hidden');
            document.body.classList.remove('modal-open');
            const resolve = this.dialogResolve;
            this.dialogResolve = null;
            if (resolve) resolve(result);
        };

        const confirm = () => {
            if (inputWrap && !inputWrap.classList.contains('hidden')) {
                const value = input ? input.value.trim() : '';
                if (!value) {
                    input?.focus();
                    return;
                }
                finish(value);
            } else {
                finish(true);
            }
        };

        confirmBtn?.addEventListener('click', confirm);
        cancelBtn?.addEventListener('click', () => finish(this.dialogCancelValue));
        closeBtn?.addEventListener('click', () => finish(this.dialogCancelValue));
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) finish(this.dialogCancelValue);
        });
        input?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                confirm();
            }
        });
        document.addEventListener('keydown', (e) => {
            if (overlay.classList.contains('hidden')) return;
            if (e.key === 'Escape') {
                e.preventDefault();
                finish(this.dialogCancelValue);
            } else if (e.key === 'Enter' && document.activeElement !== input) {
                e.preventDefault();
                confirm();
            }
        });
    },

    showDialog(options = {}) {
        const overlay = document.getElementById('dialog-overlay');
        if (!overlay) return Promise.resolve(options.input ? null : false);

        // Close a dialog that is already open before opening the next one.
        if (!overlay.classList.contains('hidden') && this.dialogResolve) {
            const previous = this.dialogResolve;
            this.dialogResolve = null;
            previous(options.input ? null : false);
        }

        const setText = (id, text) => {
            const el = document.getElementById(id);
            if (el) el.textContent = text;
        };
        const inputWrap = document.getElementById('dialog-input-wrap');
        const input = document.getElementById('dialog-input');
        const confirmBtn = document.getElementById('dialog-confirm');

        this.dialogCancelValue = options.input ? null : false;
        setText('dialog-title', options.title || 'Are you sure?');
        setText('dialog-message', options.message || '');
        setText('dialog-eyebrow', options.eyebrow || (options.input ? 'Name' : 'Confirm'));
        setText('dialog-input-label', options.inputLabel || 'Name');

        if (confirmBtn) {
            confirmBtn.textContent = options.confirmLabel || 'Confirm';
            confirmBtn.classList.toggle('btn-danger', options.tone === 'danger');
            confirmBtn.classList.toggle('btn-primary', options.tone !== 'danger');
        }

        const useInput = !!options.input;
        inputWrap?.classList.toggle('hidden', !useInput);
        if (input) input.value = options.value || '';

        overlay.classList.remove('hidden');
        document.body.classList.add('modal-open');

        return new Promise((resolve) => {
            this.dialogResolve = resolve;
            window.setTimeout(() => {
                if (useInput) {
                    input?.focus();
                    input?.select();
                } else {
                    confirmBtn?.focus();
                }
            }, 30);
        });
    },

    confirm(options = {}) {
        return this.showDialog({ ...options, input: false });
    },

    prompt(options = {}) {
        return this.showDialog({ ...options, input: true });
    },

    toast(message, tone = 'info') {
        const region = document.getElementById('toast-region');
        if (!region || !message) return;
        while (region.children.length >= 4) {
            region.firstElementChild?.remove();
        }

        const el = document.createElement('div');
        el.className = `toast toast-${tone}`;
        el.innerHTML = '<span class="toast-dot" aria-hidden="true"></span><span class="toast-message"></span><button class="toast-close" type="button" aria-label="Dismiss">×</button>';
        el.querySelector('.toast-message').textContent = message;
        region.appendChild(el);
        requestAnimationFrame(() => el.classList.add('show'));

        const remove = () => {
            el.classList.remove('show');
            window.setTimeout(() => el.remove(), 220);
        };
        const timer = window.setTimeout(remove, 4200);
        el.querySelector('.toast-close').addEventListener('click', () => {
            window.clearTimeout(timer);
            remove();
        });
    },

    setupCustomSelects() {
        document.querySelectorAll('select.select-input').forEach(select => this.enhanceSelect(select));

        // A fixed-position menu must be closed when its trigger moves, but
        // scrolling inside the menu itself must not close it.
        window.addEventListener('scroll', (e) => {
            const target = e.target;
            if (target && target.closest && target.closest('.custom-select')) return;
            this.closeAllSelects();
        }, true);
        window.addEventListener('resize', () => this.closeAllSelects());
        document.addEventListener('click', (e) => {
            document.querySelectorAll('.custom-select.open').forEach(wrapper => {
                if (!wrapper.contains(e.target)) this.closeSelect(wrapper);
            });
        });
    },

    enhanceSelect(select) {
        if (select.dataset.enhanced) return;
        select.dataset.enhanced = '1';

        const wrapper = document.createElement('div');
        wrapper.className = 'custom-select';
        wrapper.tabIndex = 0;
        wrapper.setAttribute('role', 'combobox');
        wrapper.setAttribute('aria-haspopup', 'listbox');
        wrapper.setAttribute('aria-expanded', 'false');

        const valueEl = document.createElement('span');
        valueEl.className = 'custom-select-value';

        const chevron = document.createElement('span');
        chevron.className = 'custom-select-chevron';
        chevron.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

        const menu = document.createElement('div');
        menu.className = 'custom-select-menu';
        menu.setAttribute('role', 'listbox');
        if (select.id) {
            menu.id = `${select.id}-menu`;
            wrapper.setAttribute('aria-controls', menu.id);
        }

        wrapper.append(valueEl, chevron, menu);
        select.parentNode.insertBefore(wrapper, select);
        wrapper.appendChild(select);
        select.classList.add('visually-hidden');
        select.tabIndex = -1;
        select.setAttribute('aria-hidden', 'true');

        const updateLabel = () => {
            const option = select.options[select.selectedIndex] || select.options[0];
            valueEl.textContent = option ? option.textContent.trim() : '';
        };

        const renderOptions = () => {
            menu.replaceChildren();
            Array.from(select.options).forEach(option => {
                const item = document.createElement('button');
                item.type = 'button';
                item.className = 'custom-select-option';
                item.setAttribute('role', 'option');
                item.tabIndex = -1;
                item.textContent = option.textContent.trim();
                const selected = option.value === select.value;
                item.classList.toggle('selected', selected);
                item.setAttribute('aria-selected', String(selected));
                item.disabled = option.disabled;
                item.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (option.disabled) return;
                    select.value = option.value;
                    select.dispatchEvent(new Event('change', { bubbles: true }));
                    updateLabel();
                    this.closeSelect(wrapper);
                    wrapper.focus();
                });
                menu.appendChild(item);
            });
        };

        wrapper._render = renderOptions;
        wrapper._menu = menu;

        wrapper.addEventListener('click', (e) => {
            if (e.target.closest('.custom-select-option')) return;
            if (wrapper.classList.contains('open')) this.closeSelect(wrapper);
            else this.openSelect(wrapper);
        });

        wrapper.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (wrapper.classList.contains('open')) {
                    menu.querySelector('.custom-select-option:not(:disabled)')?.focus();
                } else {
                    this.openSelect(wrapper);
                }
            } else if (e.key === 'Escape') {
                e.preventDefault();
                this.closeSelect(wrapper);
            }
        });

        menu.addEventListener('keydown', (e) => this.handleSelectMenuKey(e, wrapper));

        select.addEventListener('change', updateLabel);
        select._refreshCustom = () => {
            updateLabel();
            if (wrapper.classList.contains('open')) renderOptions();
        };

        updateLabel();
    },

    openSelect(wrapper) {
        if (!wrapper || wrapper.classList.contains('open')) return;
        this.closeAllSelects();
        wrapper._render();
        wrapper.classList.add('open');
        wrapper.setAttribute('aria-expanded', 'true');

        const menu = wrapper._menu;
        const rect = wrapper.getBoundingClientRect();
        menu.style.width = `${Math.round(rect.width)}px`;
        menu.style.left = `${Math.round(rect.left)}px`;
        menu.style.top = `${Math.round(rect.bottom + 6)}px`;

        const height = menu.offsetHeight;
        if (rect.bottom + 6 + height > window.innerHeight - 8) {
            menu.style.top = `${Math.max(8, Math.round(rect.top - 6 - height))}px`;
        }
        if (rect.left + rect.width > window.innerWidth - 8) {
            menu.style.left = `${Math.max(8, Math.round(window.innerWidth - 8 - rect.width))}px`;
        }

        // Keep focus on the trigger. Arrow keys move into the list without
        // forcing a scroll-into-view that can close the menu in some browsers.
    },

    closeSelect(wrapper) {
        if (!wrapper) return;
        wrapper.classList.remove('open');
        wrapper.setAttribute('aria-expanded', 'false');
    },

    closeAllSelects() {
        document.querySelectorAll('.custom-select.open').forEach(wrapper => this.closeSelect(wrapper));
    },

    handleSelectMenuKey(e, wrapper) {
        const options = Array.from(wrapper._menu.querySelectorAll('.custom-select-option:not(:disabled)'));
        if (!options.length) return;
        const current = options.indexOf(document.activeElement);

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            options[(current + 1) % options.length].focus();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            options[(current - 1 + options.length) % options.length].focus();
        } else if (e.key === 'Home') {
            e.preventDefault();
            options[0].focus();
        } else if (e.key === 'End') {
            e.preventDefault();
            options[options.length - 1].focus();
        } else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            document.activeElement?.click();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            this.closeSelect(wrapper);
            wrapper.focus();
        } else if (e.key === 'Tab') {
            this.closeSelect(wrapper);
        }
    },

    refreshCustomSelects() {
        document.querySelectorAll('select.select-input').forEach(select => {
            select._refreshCustom?.();
        });
    },

    handleArrowKey(key) {
        const current = StateModule.state.selectedPad || 0;
        let next = current;

        switch (key) {
            case 'ArrowLeft': next = Math.max(0, current - 1); break;
            case 'ArrowRight': next = Math.min(CONFIG.PAD_COUNT - 1, current + 1); break;
            case 'ArrowUp': next = Math.max(0, current - CONFIG.GRID_COLS); break;
            case 'ArrowDown': next = Math.min(CONFIG.PAD_COUNT - 1, current + CONFIG.GRID_COLS); break;
        }

        StateModule.selectPad(next);
    },

    selectNextPad() {
        const current = StateModule.state.selectedPad || 0;
        StateModule.selectPad((current + 1) % CONFIG.PAD_COUNT);
    },

    stopAll() {
        StateModule.state.pads.forEach((pad, index) => {
            if (pad.state === CONFIG.PAD_STATES.PLAYING || pad.state === CONFIG.PAD_STATES.LOOPING) {
                PadModule.stopPad(index);
            }
        });
        ProjectorModule.stopAll();
    },

    clearPad(index, silent = false) {
        const pad = StateModule.getPad(index);
        if (pad.state === CONFIG.PAD_STATES.PLAYING || pad.state === CONFIG.PAD_STATES.LOOPING) {
            PadModule.stopPad(index);
        }

        const url = StateModule.clearPad(index);
        if (url) VideoModule.release(url);
        MixerModule.removeChannelByPad(index);

        if (!silent) this.printOutput(`Pad ${index + 1} cleared`);
    },

    clearAllPads() {
        this.stopAll();
        StateModule.state.pads.forEach((_, index) => {
            const url = StateModule.clearPad(index);
            if (url) VideoModule.release(url);
        });
        MixerModule.clearAll();
        this.printOutput('Cleared all pads');
        this.toast('All pads cleared', 'info');
    },

    copyPad() {
        const index = StateModule.state.selectedPad;
        if (index === null || index === undefined) return;

        const pad = StateModule.getPad(index);
        if (pad.state === CONFIG.PAD_STATES.EMPTY) {
            this.printOutput('Nothing to copy on the selected pad');
            return;
        }

        this.clipboardPad = {
            videoFile: pad.videoFile,
            videoUrl: pad.videoUrl,
            fileName: pad.fileName,
            duration: pad.duration,
            thumbnail: pad.thumbnail,
            inPoint: pad.inPoint,
            outPoint: pad.outPoint,
            loop: pad.loop,
            speed: pad.speed,
            opacity: pad.opacity,
            volume: pad.volume,
            colorGroup: pad.colorGroup
        };
        this.printOutput(`Copied pad ${index + 1}`);
    },

    pastePad() {
        const source = this.clipboardPad;
        const index = StateModule.state.selectedPad;
        if (!source || index === null || index === undefined) return;

        this.clearPad(index, true);
        if (source.videoUrl) VideoModule.retain(source.videoUrl);

        // MIDI mappings are intentionally not copied so a note always drives a
        // single pad.
        StateModule.setPad(index, {
            ...source,
            state: CONFIG.PAD_STATES.LOADED,
            midiNote: null
        });

        this.printOutput(`Pasted into pad ${index + 1}`);
    },

    setInPoint() {
        const index = StateModule.state.selectedPad;
        if (index === null || index === undefined) return;
        const position = PadModule.markInPoint(index);
        if (position !== null) this.printOutput(`In point: ${formatTime(position)}`);
    },

    setOutPoint() {
        const index = StateModule.state.selectedPad;
        if (index === null || index === undefined) return;
        const position = PadModule.markOutPoint(index);
        if (position !== null) this.printOutput(`Out point: ${formatTime(position)}`);
    },

    setupCommandLine() {
        const input = document.getElementById('command-input');
        if (!input) return;

        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                const command = input.value.trim();
                if (command) {
                    this.executeCommand(command);
                    input.value = '';
                }
            }
        });
    },

    printOutput(text) {
        const output = document.getElementById('command-output');
        if (!output) return;
        const line = document.createElement('div');
        line.textContent = text;
        output.appendChild(line);
        while (output.childElementCount > 200) output.firstElementChild.remove();
        output.scrollTop = output.scrollHeight;
    },

    executeCommand(cmd) {
        const commands = {
            help: 'Available commands: help, clear, stop, bpm <value>, save, load, glitch, glitch-type <type>, glitch-off, export',
            clear: () => { const o = document.getElementById('command-output'); if (o) o.innerHTML = ''; return ''; },
            stop: () => { this.stopAll(); return 'Stopped all'; },
            glitch: () => EffectsModule.toggleGlitch() ? 'Glitch enabled' : 'Glitch disabled',
            'glitch-off': () => { EffectsModule.setGlitchEnabled(false); return 'Glitch disabled'; },
            'glitch-type': (value) => {
                const types = Object.values(CONFIG.GLITCH_TYPES);
                if (types.includes(value)) {
                    EffectsModule.setGlitchType(value);
                    return `Glitch type set to ${value}`;
                }
                return `Invalid type. Available: ${types.join(', ')}`;
            },
            bpm: (value) => {
                const bpm = parseInt(value, 10);
                if (bpm && bpm >= 40 && bpm <= 240) {
                    StateModule.state.bpm = bpm;
                    const input = document.getElementById('bpm-input');
                    if (input) input.value = bpm;
                    return `BPM set to ${bpm}`;
                }
                return 'Invalid BPM (40-240)';
            },
            save: () => (StorageModule.saveProject() ? 'Project saved' : 'Save failed'),
            load: () => (StorageModule.loadProject() ? 'Project loaded' : 'No saved project found'),
            export: () => { StorageModule.exportProject(); return 'Exporting .vjproj'; }
        };

        const [command, ...args] = cmd.split(' ');
        const handler = commands[command];

        let result;
        if (typeof handler === 'function') {
            result = handler(args.join(' '));
        } else if (typeof handler === 'string') {
            result = handler;
        } else {
            result = `Unknown command: ${command}`;
        }

        if (result) {
            this.printOutput(`> ${cmd}\n${result}`);
        }
    },

    setupProjectMenu() {
        document.getElementById('btn-save')?.addEventListener('click', () => StorageModule.saveProject());
        document.getElementById('btn-load')?.addEventListener('click', () => StorageModule.loadProject());
        document.getElementById('btn-export')?.addEventListener('click', () => StorageModule.exportProject());

        document.getElementById('btn-import')?.addEventListener('click', () => {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = '.vjproj,.json,application/json';
            input.addEventListener('change', () => {
                const file = input.files && input.files[0];
                if (file) StorageModule.importProject(file).catch(() => {});
            });
            input.click();
        });
    },

    setupVideoLibrary() {
        const selectBtn = document.getElementById('btn-select-files');
        const fileInput = document.getElementById('file-input');
        const dropZone = document.getElementById('drop-zone');

        selectBtn?.addEventListener('click', () => fileInput?.click());

        fileInput?.addEventListener('change', async (e) => {
            const files = Array.from(e.target.files);
            await this.loadVideoFiles(files);
            e.target.value = '';
        });

        if (dropZone) {
            dropZone.addEventListener('dragover', (e) => {
                e.preventDefault();
                dropZone.classList.add('drag-over');
            });
            dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
            dropZone.addEventListener('drop', async (e) => {
                e.preventDefault();
                dropZone.classList.remove('drag-over');
                const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('video/'));
                await this.loadVideoFiles(files);
            });
        }
    },

    async loadVideoFiles(files) {
        for (const file of files) {
            try {
                const videoData = await VideoModule.loadVideo(file);
                StateModule.state.videoLibrary.push(videoData);
                this.addVideoToLibrary(videoData);
            } catch (err) {
                console.error('Failed to load video:', file.name, err);
                this.printOutput(`Failed to load ${file.name}`);
            }
        }
        this.updateLibraryEmptyState();
    },

    addVideoToLibrary(videoData) {
        const videoList = document.getElementById('video-list');
        if (!videoList) return;

        const item = document.createElement('div');
        item.className = 'video-item';
        item.draggable = true;
        item.dataset.url = videoData.url;
        item.dataset.name = (videoData.fileName || '').toLowerCase();

        // Static markup only — the file name is written with textContent below.
        item.innerHTML = `
            <div class="video-thumb"></div>
            <div class="video-details">
                <div class="video-name"></div>
                <div class="video-meta"></div>
            </div>
            <button class="video-remove" title="Remove from library" aria-label="Remove from library">×</button>
        `;

        if (videoData.thumbnail) {
            item.querySelector('.video-thumb').style.backgroundImage = `url("${videoData.thumbnail}")`;
        }
        item.querySelector('.video-name').textContent = videoData.fileName;
        item.querySelector('.video-meta').textContent =
            `${videoData.width}x${videoData.height} • ${formatTime(videoData.duration)}`;

        item.addEventListener('dragstart', (e) => {
            e.dataTransfer.setData('application/vj-video', JSON.stringify(videoData));
        });

        item.querySelector('.video-remove').addEventListener('click', (e) => {
            e.stopPropagation();
            this.removeVideoFromLibrary(videoData);
        });

        videoList.appendChild(item);
        this.updateLibraryEmptyState();
        this.updateLibraryCount();

        const search = document.getElementById('search-input');
        if (search && search.value) this.filterLibrary(search.value);
    },

    removeVideoFromLibrary(videoData) {
        const state = StateModule.state;
        state.videoLibrary = state.videoLibrary.filter(entry => entry !== videoData);

        document.querySelectorAll('#video-list .video-item').forEach(item => {
            if (item.dataset.url === videoData.url) item.remove();
        });

        // Pads that still use the clip keep their own reference, so the URL is
        // only revoked once the last pad is cleared too.
        VideoModule.release(videoData.url);
        this.updateLibraryEmptyState();
        this.updateLibraryCount();
    },

    updateLibraryEmptyState() {
        const dropZone = document.getElementById('drop-zone');
        const list = document.getElementById('video-list');
        if (!dropZone || !list) return;
        dropZone.classList.toggle('hidden', !!list.querySelector('.video-item'));
    },

    updateLibraryCount() {
        const count = document.querySelectorAll('#video-list .video-item').length;
        const el = document.getElementById('library-count');
        if (el) el.textContent = `${count} ${count === 1 ? 'clip' : 'clips'}`;
    },

    setupLibrarySearch() {
        const input = document.getElementById('search-input');
        const combobox = document.getElementById('search-combobox');
        if (!input || !combobox) return;

        const applyFilter = throttle(() => this.filterLibrary(input.value), 120);
        input.addEventListener('input', () => {
            applyFilter();
            this.renderSuggestions();
        });
        input.addEventListener('focus', () => this.renderSuggestions());
        input.addEventListener('keydown', (e) => this.handleSuggestionKey(e));
        input.addEventListener('blur', () => {
            window.setTimeout(() => {
                if (document.activeElement !== input) this.closeSuggestions();
            }, 120);
        });
        document.addEventListener('click', (e) => {
            if (!combobox.contains(e.target)) this.closeSuggestions();
        });
    },

    renderSuggestions() {
        const input = document.getElementById('search-input');
        const combobox = document.getElementById('search-combobox');
        const list = document.getElementById('search-suggestions');
        if (!input || !combobox || !list) return;

        const needle = String(input.value || '').trim().toLowerCase();
        const entries = StateModule.state.videoLibrary
            .filter(entry => !needle || (entry.fileName || '').toLowerCase().includes(needle))
            .slice(0, 6);
        this.suggestions = entries;
        this.activeSuggestion = -1;
        list.replaceChildren();

        if (!entries.length) {
            const empty = document.createElement('li');
            empty.className = 'combobox-empty';
            empty.textContent = needle ? 'No clips match' : 'No clips yet';
            list.appendChild(empty);
        } else {
            entries.forEach((entry) => {
                const item = document.createElement('li');
                item.className = 'combobox-option';
                item.setAttribute('role', 'option');
                item.dataset.name = entry.fileName || '';

                const thumb = document.createElement('span');
                thumb.className = 'combobox-option-thumb';
                if (entry.thumbnail) thumb.style.backgroundImage = `url("${entry.thumbnail}")`;

                const name = document.createElement('span');
                name.className = 'combobox-option-name';
                name.textContent = entry.fileName;

                item.append(thumb, name);
                item.addEventListener('mousedown', (e) => {
                    e.preventDefault();
                    this.chooseSuggestion(entry);
                });
                list.appendChild(item);
            });
        }

        combobox.classList.add('open');
        input.setAttribute('aria-expanded', 'true');
    },

    chooseSuggestion(entry) {
        const input = document.getElementById('search-input');
        if (!input || !entry) return;
        input.value = entry.fileName;
        this.filterLibrary(entry.fileName);
        this.closeSuggestions();
        input.blur();

        const target = Array.from(document.querySelectorAll('#video-list .video-item'))
            .find(item => item.dataset.url === entry.url);
        target?.scrollIntoView({ block: 'nearest' });
    },

    handleSuggestionKey(e) {
        const input = document.getElementById('search-input');
        const combobox = document.getElementById('search-combobox');
        const list = document.getElementById('search-suggestions');
        if (!input || !combobox || !list) return;

        const items = Array.from(list.querySelectorAll('.combobox-option'));
        if (!items.length) return;

        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!combobox.classList.contains('open')) {
                this.renderSuggestions();
                return;
            }
            const step = e.key === 'ArrowDown' ? 1 : -1;
            this.activeSuggestion = (this.activeSuggestion + step + items.length) % items.length;
            items.forEach((item, index) => item.classList.toggle('active', index === this.activeSuggestion));
            items[this.activeSuggestion].scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'Enter' && combobox.classList.contains('open') && this.activeSuggestion >= 0) {
            e.preventDefault();
            const entry = this.suggestions && this.suggestions[this.activeSuggestion];
            if (entry) this.chooseSuggestion(entry);
        } else if (e.key === 'Escape') {
            this.closeSuggestions();
        }
    },

    closeSuggestions() {
        const combobox = document.getElementById('search-combobox');
        const input = document.getElementById('search-input');
        if (combobox) combobox.classList.remove('open');
        if (input) input.setAttribute('aria-expanded', 'false');
        this.activeSuggestion = -1;
        document.querySelectorAll('#search-suggestions .combobox-option.active')
            .forEach(item => item.classList.remove('active'));
    },

    filterLibrary(query) {
        const needle = String(query || '').trim().toLowerCase();
        document.querySelectorAll('#video-list .video-item').forEach(item => {
            const match = !needle || (item.dataset.name || '').includes(needle);
            item.classList.toggle('filtered-out', !match);
        });
    },

    setupPadEditor() {
        const loop = document.getElementById('pad-loop');
        loop?.addEventListener('change', () => this.applyPadEditorPatch({ loop: loop.checked }));

        const inPoint = document.getElementById('pad-in-point');
        inPoint?.addEventListener('change', () => {
            const index = StateModule.state.selectedPad;
            if (index === null || index === undefined) return;
            const pad = StateModule.getPad(index);
            const end = Math.max(0, (pad.outPoint || pad.duration) - 1);
            const value = clamp(parseInt(inPoint.value, 10) || 0, 0, Math.min(end, pad.duration || 0));
            this.applyPadEditorPatch({ inPoint: value });
            this.syncPadEditor(index);
        });

        const outPoint = document.getElementById('pad-out-point');
        outPoint?.addEventListener('change', () => {
            const index = StateModule.state.selectedPad;
            if (index === null || index === undefined) return;
            const pad = StateModule.getPad(index);
            let value = clamp(parseInt(outPoint.value, 10) || 0, 0, pad.duration || 0);
            // 0 means "full clip"; otherwise it must stay after the in point.
            if (value > 0 && value <= pad.inPoint) {
                value = Math.min(pad.duration, pad.inPoint + 1);
            }
            this.applyPadEditorPatch({ outPoint: value });
            this.syncPadEditor(index);
        });

        const speed = document.getElementById('pad-speed');
        speed?.addEventListener('input', () => {
            const value = parseFloat(speed.value) || 1;
            const label = document.getElementById('speed-value');
            if (label) label.textContent = `${value.toFixed(2)}x`;
            this.applyPadEditorPatch({ speed: value });
        });

        const opacity = document.getElementById('pad-opacity');
        opacity?.addEventListener('input', () => {
            const value = parseInt(opacity.value, 10);
            const label = document.getElementById('opacity-value');
            if (label) label.textContent = `${value}%`;
            this.applyPadEditorPatch({ opacity: value });
        });

        const volume = document.getElementById('pad-volume');
        volume?.addEventListener('input', () => {
            const value = parseInt(volume.value, 10);
            const label = document.getElementById('volume-value');
            if (label) label.textContent = `${value}%`;
            this.applyPadEditorPatch({ volume: value });
        });

        document.querySelectorAll('.color-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const group = parseInt(btn.dataset.color, 10) - 1;
                this.applyPadEditorPatch({ colorGroup: group });
            });
        });

        const mapBtn = document.getElementById('btn-map-note');
        mapBtn?.addEventListener('click', () => {
            const state = StateModule.state;
            if (state.selectedPad === null || state.selectedPad === undefined) {
                this.printOutput('Select a pad first');
                return;
            }
            state.midiNoteLearn = !state.midiNoteLearn;
            this.syncPadEditor(state.selectedPad);
            if (state.midiNoteLearn) {
                this.printOutput('Press a MIDI note to map it to the selected pad');
            }
        });

        document.getElementById('btn-clear-note')?.addEventListener('click', () => {
            const index = StateModule.state.selectedPad;
            if (index === null || index === undefined) return;
            StateModule.setPad(index, { midiNote: null });
            this.syncPadEditor(index);
        });

        EventBus.on('pad:selected', ({ index }) => {
            // Choosing another pad cancels an armed note-learn so the next note
            // is never mapped to an unexpected pad.
            StateModule.state.midiNoteLearn = false;
            this.syncPadEditor(index);
        });
        EventBus.on('pad:updated', ({ index }) => {
            if (index === StateModule.state.selectedPad) this.syncPadEditor(index);
        });

        this.syncPadEditor(StateModule.state.selectedPad ?? 0);
    },

    applyPadEditorPatch(patch) {
        const index = StateModule.state.selectedPad;
        if (index === null || index === undefined) return;
        PadModule.updatePadSettings(index, patch);
    },

    // Refresh editor controls from state. Focused inputs are skipped so typing
    // or dragging a slider is not interrupted by the state echo.
    syncPadEditor(index) {
        if (index === null || index === undefined) return;
        const pad = StateModule.getPad(index);
        const active = document.activeElement;
        const setValue = (id, value) => {
            const el = document.getElementById(id);
            if (el && el !== active) el.value = value;
        };
        const setText = (id, text) => {
            const el = document.getElementById(id);
            if (el) el.textContent = text;
        };

        const loop = document.getElementById('pad-loop');
        if (loop && loop !== active) loop.checked = !!pad.loop;

        setValue('pad-in-point', pad.inPoint);
        setValue('pad-out-point', pad.outPoint);
        setValue('pad-speed', pad.speed);
        setValue('pad-opacity', pad.opacity);
        setValue('pad-volume', pad.volume);

        setText('speed-value', `${Number(pad.speed).toFixed(2)}x`);
        setText('opacity-value', `${pad.opacity}%`);
        setText('volume-value', `${pad.volume}%`);

        document.querySelectorAll('.color-btn').forEach(btn => {
            const group = parseInt(btn.dataset.color, 10) - 1;
            btn.classList.toggle('active', group === pad.colorGroup);
        });

        setText('pad-midi-note', pad.midiNote === null
            ? '—'
            : `${pad.midiNote} · ${midiNoteName(pad.midiNote)}`);

        const selectionName = document.getElementById('pad-selection-name');
        if (selectionName) {
            selectionName.textContent = pad.fileName
                ? `Pad ${index + 1} · ${pad.fileName}`
                : `Pad ${index + 1}`;
        }
        const selectionDot = document.querySelector('.selection-dot');
        if (selectionDot) {
            selectionDot.style.background = CONFIG.PAD_COLORS[pad.colorGroup] || 'var(--accent)';
        }

        const mapBtn = document.getElementById('btn-map-note');
        if (mapBtn) {
            const learning = !!StateModule.state.midiNoteLearn;
            const label = mapBtn.querySelector('.btn-label');
            if (label) label.textContent = learning ? 'Press a note…' : 'Learn note';
            else mapBtn.textContent = learning ? 'Press a note…' : 'Learn note';
            mapBtn.classList.toggle('learning', learning);
            mapBtn.setAttribute('aria-pressed', String(learning));
        }
    },

    setupClearAll() {
        document.getElementById('btn-clear-all')?.addEventListener('click', async () => {
            const ok = await this.confirm({
                title: 'Clear all pads?',
                message: 'Every pad will be emptied and the mixer will be reset. Saved scenes and the project file are not affected.',
                confirmLabel: 'Clear all',
                tone: 'danger',
                eyebrow: 'Destructive action'
            });
            if (ok) this.clearAllPads();
        });
    },

    setupTempo() {
        const input = document.getElementById('bpm-input');
        this.updateBeat(StateModule.state.bpm || 120);

        const commit = () => {
            const bpm = parseInt(input?.value, 10);
            if (bpm >= 40 && bpm <= 240) {
                StateModule.state.bpm = bpm;
                this.updateBeat(bpm);
            }
        };

        const nudge = (delta) => {
            if (!input) return;
            const current = parseInt(input.value, 10) || StateModule.state.bpm || 120;
            input.value = String(clamp(current + delta, 40, 240));
            commit();
            input.dispatchEvent(new Event('input'));
        };

        input?.addEventListener('input', commit);
        document.getElementById('bpm-minus')?.addEventListener('click', () => nudge(-1));
        document.getElementById('bpm-plus')?.addEventListener('click', () => nudge(1));
    },

    // The BPM counter drives the beat LED in the top bar.
    updateBeat(bpm) {
        if (!Number.isFinite(bpm) || bpm <= 0) return;
        const led = document.getElementById('beat-led');
        if (led) led.style.animationDuration = `${60 / bpm}s`;
    },

    setupMIDILearn() {
        const btn = document.getElementById('btn-midi-learn');
        btn?.addEventListener('click', () => this.toggleMIDILearn());

        document.querySelectorAll('.midi-indicator').forEach(indicator => {
            indicator.setAttribute('role', 'button');
            indicator.setAttribute('tabindex', '0');
            indicator.setAttribute('aria-label', `Map a MIDI control to ${indicator.dataset.param}`);

            const arm = () => {
                const param = indicator.dataset.param;
                StateModule.state.midiLearnMode = true;
                StateModule.state.midiLearnParam = param;

                document.querySelectorAll('.midi-indicator').forEach(ind => ind.classList.remove('armed'));
                indicator.classList.add('armed');

                if (btn) {
                    btn.classList.add('learning');
                    btn.setAttribute('aria-pressed', 'true');
                    const label = btn.querySelector('.btn-midi-label');
                    if (label) label.textContent = `Learning ${param}…`;
                }
                this.printOutput(`Move a MIDI control to map ${param}`);
            };

            indicator.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                arm();
            });
            indicator.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    arm();
                }
            });
        });
    },

    toggleMIDILearn() {
        const btn = document.getElementById('btn-midi-learn');

        if (StateModule.state.midiLearnMode) {
            StateModule.state.midiLearnMode = false;
            StateModule.state.midiLearnParam = null;
            if (btn) {
                btn.classList.remove('learning');
                btn.setAttribute('aria-pressed', 'false');
                const label = btn.querySelector('.btn-midi-label');
                if (label) label.textContent = 'MIDI learn';
            }
            document.querySelectorAll('.midi-indicator').forEach(ind => ind.classList.remove('armed'));
        } else {
            this.printOutput('Choose a parameter to map a MIDI CC');
        }
    },

    setupTransitions() {
        const typeSel = document.getElementById('transition-type');
        const durInput = document.getElementById('transition-duration');
        const easingSel = document.getElementById('transition-easing');
        const presets = Array.from(document.querySelectorAll('.duration-preset'));

        const syncPresets = () => {
            const value = durInput ? parseInt(durInput.value, 10) : NaN;
            presets.forEach(btn => {
                btn.classList.toggle('active', parseInt(btn.dataset.duration, 10) === value);
            });
        };

        const apply = () => {
            const transition = StateModule.state.transition;
            if (typeSel) transition.type = typeSel.value;
            if (durInput) transition.duration = parseInt(durInput.value, 10) || 0;
            if (easingSel) transition.easing = easingSel.value;
            ProjectorModule.updateTransition(transition);
            syncPresets();
        };

        typeSel?.addEventListener('change', apply);
        durInput?.addEventListener('input', apply);
        easingSel?.addEventListener('change', apply);

        presets.forEach(btn => {
            btn.addEventListener('click', () => {
                if (!durInput) return;
                durInput.value = btn.dataset.duration;
                durInput.dispatchEvent(new Event('input', { bubbles: true }));
                syncPresets();
            });
        });

        this.syncTransitionPresets = syncPresets;
        syncPresets();
    },

    syncTransitionInputs() {
        const t = StateModule.state.transition;
        const typeSel = document.getElementById('transition-type');
        const durInput = document.getElementById('transition-duration');
        const easingSel = document.getElementById('transition-easing');
        if (typeSel) typeSel.value = t.type;
        if (durInput) durInput.value = t.duration;
        if (easingSel) easingSel.value = t.easing;
        this.refreshCustomSelects();
        this.syncTransitionPresets?.();
    },

    setupScenes() {
        const saveBtn = document.getElementById('btn-save-scene');
        saveBtn?.addEventListener('click', async () => {
            const name = await this.prompt({
                title: 'Save scene',
                message: 'Scenes store tempo, master effects, transitions and pad settings.',
                eyebrow: 'New scene',
                inputLabel: 'Scene name',
                value: `Scene ${StorageModule.listScenes().length + 1}`,
                confirmLabel: 'Save scene'
            });
            if (!name) return;
            StorageModule.saveScene(name);
        });

        EventBus.on('scenes:changed', () => this.renderScenes());
        this.renderScenes();
    },

    formatSceneDate(iso) {
        const date = new Date(iso);
        if (Number.isNaN(date.getTime())) return 'Saved scene';
        return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) +
            ' · ' + date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    },

    renderScenes() {
        const list = document.getElementById('scene-list');
        if (!list) return;

        const scenes = StorageModule.listScenes();
        list.replaceChildren();

        if (!scenes.length) {
            const empty = document.createElement('p');
            empty.className = 'empty-message';
            empty.textContent = 'No scenes saved yet';
            list.appendChild(empty);
            return;
        }

        scenes.forEach(scene => {
            const item = document.createElement('div');
            item.className = 'scene-item';

            const copy = document.createElement('div');
            copy.className = 'scene-copy';

            const name = document.createElement('span');
            name.className = 'scene-name';
            name.textContent = scene.name;

            const date = document.createElement('span');
            date.className = 'scene-date';
            date.textContent = this.formatSceneDate(scene.created);

            copy.append(name, date);

            const loadBtn = document.createElement('button');
            loadBtn.type = 'button';
            loadBtn.className = 'scene-btn';
            loadBtn.dataset.action = 'load';
            loadBtn.title = 'Load scene';
            loadBtn.setAttribute('aria-label', `Load ${scene.name}`);
            loadBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
            loadBtn.addEventListener('click', () => StorageModule.applyScene(scene.id));

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'scene-btn';
            delBtn.dataset.action = 'remove';
            delBtn.title = 'Delete scene';
            delBtn.setAttribute('aria-label', `Delete ${scene.name}`);
            delBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';
            delBtn.addEventListener('click', async () => {
                const ok = await this.confirm({
                    title: 'Delete scene?',
                    message: `“${scene.name}” will be removed from this browser.`,
                    confirmLabel: 'Delete',
                    tone: 'danger',
                    eyebrow: 'Destructive action'
                });
                if (ok) {
                    StorageModule.removeScene(scene.id);
                    this.toast('Scene deleted', 'info');
                }
            });

            item.append(copy, loadBtn, delBtn);
            list.appendChild(item);
        });
    },

    setupNotify() {
        EventBus.on('notify', ({ message }) => {
            if (!message) return;
            this.printOutput(message);
            const tone = /fail|invalid|no saved|too slow|disabled/i.test(message) ? 'warn' : 'info';
            this.toast(message, tone);
        });
    },

    setupRestoreHandler() {
        EventBus.on('state:restored', () => {
            EffectsModule.syncFromState();
            PadModule.refreshAll();
            this.syncTransitionInputs();
            this.syncPadEditor(StateModule.state.selectedPad);
            this.refreshCustomSelects();

            const bpmInput = document.getElementById('bpm-input');
            if (bpmInput) {
                bpmInput.value = StateModule.state.bpm;
                this.updateBeat(StateModule.state.bpm);
            }
        });
    }
};
