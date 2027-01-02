/**
 * Foundry VTT v13/v14 Mock Environment for Node Test Runner (tsx --test).
 */

const _settingsStore = new Map();
const _hooksStore = new Map();
const _uuidRegistry = new Map();
const _packsStore = new Map();
const _notifications = { info: [], warn: [], error: [] };

export function createMockFlaggedDoc(initialFlags = {}) {
    const flags = JSON.parse(JSON.stringify(initialFlags));
    return {
        flags,
        getFlag(scope, key) {
            return flags[scope]?.[key];
        },
        async setFlag(scope, key, value) {
            if (!flags[scope]) flags[scope] = {};
            flags[scope][key] = value;
            return this;
        },
        async unsetFlag(scope, key) {
            if (flags[scope]) {
                delete flags[scope][key];
            }
            return this;
        }
    };
}

export function createMockCompendium({ name, label, packageType = 'world', packageName = 'world', type = 'Macro', locked = false, folder = null }) {
    const collection = `${packageName}.${name}`;
    const docs = new Map();
    const folders = new Map();

    const pack = {
        collection,
        title: label,
        locked,
        folder,
        indexed: true,
        metadata: { id: collection, name, label, packageType, packageName, type },
        index: new Map(),
        folders: {
            get contents() {
                return Array.from(folders.values());
            },
            [Symbol.iterator]() {
                return folders.values();
            },
            _add(folderEntry) {
                folders.set(folderEntry.id, folderEntry);
            }
        },
        async configure(cfg = {}) {
            if (cfg.locked !== undefined) {
                this.locked = Boolean(cfg.locked);
            }
        },
        async setFolder(targetFolder) {
            this.folder = targetFolder ?? null;
        },
        getUuid(id) {
            return `Compendium.${collection}.${type}.${id}`;
        },
        async getIndex() {
            return this.index;
        },
        async getDocument(id) {
            return docs.get(id) ?? null;
        },
        _addDocument(doc) {
            docs.set(doc.id, doc);
            this.index.set(doc.id, { _id: doc.id, uuid: doc.uuid, name: doc.name, folder: doc.folder ?? null });
            registerMockUuid(doc.uuid, doc);
        },
        _docs: docs,
        _folders: folders
    };

    _packsStore.set(collection, pack);
    return pack;
}

export function registerMockUuid(uuid, doc) {
    _uuidRegistry.set(uuid, doc);
}

export function unregisterMockUuid(uuid) {
    _uuidRegistry.delete(uuid);
}

export function getNotifications() {
    return _notifications;
}

export function createMockElement(tagName = 'div') {
    const listeners = new Map();
    const attributes = new Map();
    const classes = new Set();

    const el = {
        tagName: tagName.toUpperCase(),
        id: '',
        name: '',
        type: '',
        value: '',
        selected: false,
        textContent: '',
        style: {},
        dataset: {},
        children: [],
        parentElement: null,
        get attributes() {
            const list = Array.from(attributes.entries()).map(([name, value]) => ({ name, value }));
            if (classes.size > 0) list.push({ name: 'class', value: Array.from(classes).join(' ') });
            if (this.id) list.push({ name: 'id', value: this.id });
            if (this.name) list.push({ name: 'name', value: this.name });
            return list;
        },
        get className() {
            return Array.from(classes).join(' ');
        },
        set className(val) {
            classes.clear();
            for (const part of String(val ?? '').split(/\s+/).filter(Boolean)) {
                classes.add(part);
            }
        },
        classList: {
            add: (...items) => items.forEach((c) => classes.add(c)),
            remove: (...items) => items.forEach((c) => classes.delete(c)),
            contains: (c) => classes.has(c)
        },
        setAttribute(k, v) {
            attributes.set(k, String(v));
            if (k.startsWith('data-')) {
                const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
                this.dataset[camel] = String(v);
            }
        },
        getAttribute(k) {
            if (k === 'name' && this.name) return this.name;
            if (k === 'id' && this.id) return this.id;
            return attributes.get(k) ?? null;
        },
        get parentNode() {
            return this.parentElement;
        },
        get previousElementSibling() {
            if (!this.parentElement) return null;
            const idx = this.parentElement.children.indexOf(this);
            return idx > 0 ? this.parentElement.children[idx - 1] : null;
        },
        get nextElementSibling() {
            if (!this.parentElement) return null;
            const idx = this.parentElement.children.indexOf(this);
            return idx >= 0 && idx < this.parentElement.children.length - 1
                ? this.parentElement.children[idx + 1]
                : null;
        },
        closest(selector) {
            let cur = this;
            while (cur) {
                if (cur.matches(selector)) return cur;
                cur = cur.parentElement;
            }
            return null;
        },
        appendChild(child) {
            if (child.parentElement) child.remove();
            child.parentElement = this;
            this.children.push(child);
            return child;
        },
        prepend(child) {
            if (child.parentElement) child.remove();
            child.parentElement = this;
            this.children.unshift(child);
            return child;
        },
        insertBefore(child, refNode) {
            if (child.parentElement) child.remove();
            child.parentElement = this;
            const idx = refNode ? this.children.indexOf(refNode) : -1;
            if (idx === -1) {
                this.children.push(child);
            } else {
                this.children.splice(idx, 0, child);
            }
            return child;
        },
        remove() {
            if (!this.parentElement) return;
            const idx = this.parentElement.children.indexOf(this);
            if (idx !== -1) this.parentElement.children.splice(idx, 1);
            this.parentElement = null;
        },
        addEventListener(event, fn) {
            if (!listeners.has(event)) listeners.set(event, []);
            listeners.get(event).push(fn);
        },
        async dispatchEvent(eventName, eventObj = {}) {
            const fns = listeners.get(eventName) ?? [];
            const evt = {
                preventDefault() {},
                stopPropagation() {},
                ...eventObj
            };
            for (const fn of fns) {
                await fn(evt);
            }
        },
        matches(selector) {
            const parts = selector.split(',').map((s) => s.trim()).filter(Boolean);
            for (const part of parts) {
                if (part.startsWith('.') && part.includes('[')) {
                    const idx = part.indexOf('[');
                    const cls = part.slice(1, idx);
                    const attrSel = part.slice(idx);
                    if (classes.has(cls) && this.matches(attrSel)) return true;
                } else if (part.startsWith('.')) {
                    const cls = part.slice(1);
                    if (classes.has(cls)) return true;
                } else if (part.startsWith('[')) {
                    const match = part.match(/^\[([^=\]]+)(?:="([^"]*)")?\]$/);
                    if (match) {
                        const attrName = match[1];
                        const attrVal = match[2];
                        const actual = this.getAttribute(attrName);
                        if (attrVal === undefined ? actual !== null : actual === attrVal) return true;
                    }
                } else if (part.includes('.')) {
                    const [tag, cls] = part.split('.');
                    if (this.tagName === tag.toUpperCase() && classes.has(cls)) return true;
                } else if (part.includes('[')) {
                    const idx = part.indexOf('[');
                    const tag = part.slice(0, idx);
                    const attrSel = part.slice(idx);
                    if (this.tagName === tag.toUpperCase() && this.matches(attrSel)) return true;
                } else if (this.tagName === part.toUpperCase()) {
                    return true;
                }
            }
            return false;
        },
        querySelectorAll(selector) {
            const results = [];
            const walk = (node) => {
                for (const child of node.children) {
                    // Handle simple descendant selector like "table[data-results] tbody tr[data-result-id]"
                    const tokens = selector.split(',').map((s) => s.trim());
                    for (const token of tokens) {
                        const leaf = token.split(/\s+/).pop();
                        if (leaf && child.matches(leaf)) {
                            results.push(child);
                            break;
                        }
                    }
                    walk(child);
                }
            };
            walk(this);
            return results;
        },
        querySelector(selector) {
            return this.querySelectorAll(selector)[0] ?? null;
        }
    };

    return el;
}

export function resetMockEnvironment({ generation = 13, isGM = true, socketlibActive = true } = {}) {
    _settingsStore.clear();
    _hooksStore.clear();
    _uuidRegistry.clear();
    _packsStore.clear();
    _notifications.info.length = 0;
    _notifications.warn.length = 0;
    _notifications.error.length = 0;

    globalThis.document = {
        createElement: (tag) => createMockElement(tag)
    };

    globalThis.window = globalThis;

    globalThis.Hooks = {
        on(event, fn) {
            if (!_hooksStore.has(event)) _hooksStore.set(event, []);
            _hooksStore.get(event).push(fn);
        },
        once(event, fn) {
            if (!_hooksStore.has(event)) _hooksStore.set(event, []);
            _hooksStore.get(event).push(fn);
        },
        async callAll(event, ...args) {
            const fns = _hooksStore.get(event) ?? [];
            for (const fn of fns) {
                await fn(...args);
            }
        }
    };

    globalThis.CONST = {
        USER_ROLES: { NONE: 0, PLAYER: 1, TRUSTED: 2, ASSISTANT: 3, GAMEMASTER: 4 },
        DOCUMENT_OWNERSHIP_LEVELS: { NONE: 0, LIMITED: 1, OBSERVER: 2, OWNER: 3 }
    };

    const gmUser = {
        id: 'user-gm',
        name: 'Gamemaster',
        isGM: true,
        isActiveGM: true,
        role: 4,
        active: true,
        character: null,
        targets: new Set()
    };

    const playerUser = {
        id: 'user-player',
        name: 'Player One',
        isGM: false,
        isActiveGM: false,
        role: 1,
        active: true,
        character: null,
        targets: new Set()
    };

    const activeUser = isGM ? gmUser : playerUser;

    const usersMap = new Map([
        [gmUser.id, gmUser],
        [playerUser.id, playerUser]
    ]);

    const tablesList = [];
    const macrosList = [];
    const worldFoldersList = [];
    const modulesMap = new Map([
        ['bakana-enhanced-tables', { id: 'bakana-enhanced-tables', active: true, api: null }],
        ['socketlib', { id: 'socketlib', active: socketlibActive }]
    ]);

    globalThis.game = {
        release: { generation },
        version: `${generation}.351`,
        system: { id: 'dnd5e' },
        time: { serverTime: 1700000000 },
        user: activeUser,
        users: {
            activeGM: gmUser,
            contents: [gmUser, playerUser],
            get: (id) => usersMap.get(id) ?? null
        },
        modules: {
            get: (id) => modulesMap.get(id)
        },
        packs: {
            get: (id) => _packsStore.get(id)
        },
        folders: {
            contents: worldFoldersList,
            get: (id) => worldFoldersList.find((f) => f.id === id) ?? null,
            _add(folder) {
                worldFoldersList.push(folder);
            }
        },
        tables: {
            contents: tablesList,
            getName: (name) => tablesList.find((t) => t.name === name) ?? null,
            get: (id) => tablesList.find((t) => t.id === id) ?? null,
            _add(table) {
                tablesList.push(table);
                registerMockUuid(table.uuid, table);
            }
        },
        macros: {
            contents: macrosList,
            get: (id) => macrosList.find((m) => m.id === id) ?? null,
            _add(macro) {
                macrosList.push(macro);
                registerMockUuid(macro.uuid, macro);
            }
        },
        i18n: {
            has: () => false,
            localize: (key) => key,
            format: (key) => key
        },
        settings: {
            _configs: new Map(),
            register(moduleId, key, config) {
                const fullKey = `${moduleId}.${key}`;
                this._configs.set(fullKey, config);
                if (!_settingsStore.has(fullKey)) {
                    _settingsStore.set(fullKey, config.default);
                }
            },
            get(moduleId, key) {
                return _settingsStore.get(`${moduleId}.${key}`);
            },
            async set(moduleId, key, value) {
                const fullKey = `${moduleId}.${key}`;
                _settingsStore.set(fullKey, value);
                const cfg = this._configs.get(fullKey);
                if (cfg?.onChange) cfg.onChange(value);
            }
        }
    };

    const canvasTokens = new Map();
    globalThis.canvas = {
        ready: true,
        scene: {
            id: 'scene-1',
            name: 'Underdark Cavern',
            ...createMockFlaggedDoc()
        },
        tokens: {
            controlled: [],
            get placeables() {
                return Array.from(canvasTokens.values());
            },
            get: (id) => canvasTokens.get(id) ?? null,
            _add(token) {
                canvasTokens.set(token.id, token);
                registerMockUuid(token.document.uuid, token.document);
            }
        }
    };

    globalThis.ui = {
        notifications: {
            info: (msg) => _notifications.info.push(msg),
            warn: (msg) => _notifications.warn.push(msg),
            error: (msg) => _notifications.error.push(msg)
        }
    };

    globalThis.ChatMessage = {
        getSpeaker: ({ token, actor } = {}) => ({
            token: token?.id ?? null,
            actor: actor?.id ?? null,
            alias: token?.name ?? actor?.name ?? ''
        })
    };

    globalThis.Roll = class MockRoll {
        constructor(formula, total = 1) {
            this.formula = formula;
            this.total = total;
        }
        toJSON() {
            return { formula: this.formula, total: this.total };
        }
        static fromData(data) {
            return new MockRoll(data.formula, data.total);
        }
    };

    globalThis.RollTable = class MockRollTable {
        constructor({ id, name, results = [] }) {
            this.id = id;
            this.uuid = `RollTable.${id}`;
            this.documentName = 'RollTable';
            this.name = name;
            this._resultsList = results;
            this.results = new Map(results.map((r) => [r.id, r]));
            this.lastDrawOptions = null;
            for (const r of results) {
                r.parent = this;
            }
        }
        async draw(options = {}) {
            this.lastDrawOptions = options;
            const drawn = options.results ?? (this._resultsList[0] ? [this._resultsList[0]] : []);
            return {
                roll: options.roll ?? new globalThis.Roll('1d100', 1),
                results: drawn
            };
        }
        async drawMany(number, options = {}) {
            this.lastDrawOptions = options;
            const drawn = this._resultsList.slice(0, number);
            return {
                roll: options.roll ?? new globalThis.Roll(`${number}d100`, 1),
                results: drawn
            };
        }
    };

    globalThis.Folder = {
        async create(data, options = {}) {
            const id = data._id ?? `fld_${Math.random().toString(36).slice(2, 10)}`;
            const folder = { id, _id: id, name: data.name, type: data.type, folder: data.folder ?? null };
            if (options.pack) {
                const pack = _packsStore.get(options.pack);
                pack?.folders._add(folder);
            } else {
                globalThis.game.folders._add(folder);
            }
            return folder;
        }
    };

    globalThis.Macro = {
        async create(data, options = {}) {
            const id = data._id ?? `mac_${Math.random().toString(36).slice(2, 10)}`;
            const pack = options.pack ? _packsStore.get(options.pack) : null;
            const uuid = pack ? pack.getUuid(id) : `Macro.${id}`;
            const macro = {
                id,
                _id: id,
                uuid,
                documentName: 'Macro',
                name: data.name,
                type: data.type ?? 'script',
                scope: data.scope ?? 'global',
                command: data.command ?? '',
                img: data.img ?? '',
                folder: data.folder ?? null,
                flags: data.flags ?? {},
                sheet: {
                    rendered: false,
                    render() {
                        this.rendered = true;
                    }
                },
                async execute(scope) {
                    if (macro._executeImpl) {
                        return macro._executeImpl(scope);
                    }
                    return scope;
                }
            };
            if (pack) {
                pack._addDocument(macro);
            } else {
                globalThis.game.macros._add(macro);
            }
            return macro;
        }
    };

    const socketHandlers = new Map();
    const socketCalls = [];
    globalThis.socketlib = {
        _handlers: socketHandlers,
        _calls: socketCalls,
        registerModule() {
            return {
                register(name, fn) {
                    socketHandlers.set(name, fn);
                },
                async executeAsGM(name, ...args) {
                    socketCalls.push({ name, args });
                    const handler = socketHandlers.get(name);
                    if (!handler) throw new Error(`Unknown socket handler: ${name}`);
                    // Simulate executing on the GM client
                    const prevUser = globalThis.game.user;
                    globalThis.game.user = gmUser;
                    try {
                        return await handler(...args);
                    } finally {
                        globalThis.game.user = prevUser;
                    }
                }
            };
        }
    };

    globalThis.foundry = {
        applications: {
            api: {
                DialogV2: {
                    wait: async (config) => {
                        if (config?.content && typeof config.content === 'object') {
                            if (config.content.tagName !== 'DIV') {
                                throw new Error('config.content must be a DIV element');
                            }
                            if ((config.content.attributes?.length ?? 0) > 0) {
                                throw new Error('config.content element must have no attributes');
                            }
                        }
                        if (globalThis.__mockDialogHandler) {
                            return globalThis.__mockDialogHandler(config);
                        }
                        return null;
                    }
                }
            },
            apps: {
                FilePicker: {
                    implementation: {
                        browse: async () => ({ files: [] })
                    }
                }
            }
        },
        documents: {
            collections: {
                CompendiumCollection: {
                    async createCompendium(metadata) {
                        return createMockCompendium({
                            name: metadata.name,
                            label: metadata.label,
                            type: metadata.type,
                            packageType: 'world',
                            packageName: 'world'
                        });
                    }
                }
            }
        },
        utils: {
            fromUuid: async (uuid) => _uuidRegistry.get(uuid) ?? null,
            fromUuidSync: (uuid) => _uuidRegistry.get(uuid) ?? null,
            mergeObject: (a, b) => ({ ...a, ...b }),
            deepClone: (obj) => (obj !== undefined ? JSON.parse(JSON.stringify(obj)) : undefined),
            randomID: (len = 16) => Math.random().toString(36).slice(2, 2 + len).padEnd(len, '0'),
            isEmpty: (obj) => !obj || Object.keys(obj).length === 0,
            isNewerVersion: (v1, v0) => String(v1) > String(v0),
            escapeHTML: (val) => String(val)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
        }
    };
}

resetMockEnvironment();
