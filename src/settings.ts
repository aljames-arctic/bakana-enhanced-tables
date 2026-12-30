import { COMPENDIUMS, DEFAULTS, MODULE_ID, MODULE_NAME } from './constants.js';
import { log } from './lib/logger.js';
import { deepFreeze, localize } from './lib/utils.js';

const USER_SETTING_KEYS = deepFreeze([
    'showViewModeIndicators'
]);

const SETTINGS_SECTIONS = deepFreeze([
    {
        keys: [
            'worldCompendiumName',
            'organizeByTableFolder',
            'maxStackDepth',
            'detectCycles'
        ],
        scope: 'world',
        titleKey: 'BET.settingsSections.world',
        defaultTitle: 'World Settings',
        icon: 'fas fa-globe'
    },
    {
        keys: [
            'showViewModeIndicators'
        ],
        scope: 'user',
        titleKey: 'BET.settingsSections.user',
        defaultTitle: 'User Settings',
        icon: 'fas fa-user'
    },
    {
        keys: [
            'logVerbosity'
        ],
        scope: 'client',
        titleKey: 'BET.settingsSections.client',
        defaultTitle: 'Client Settings',
        icon: 'fas fa-desktop'
    }
]);

let settingsHookRegistered = false;

function getSettingSelector(key: string): string {
    return [
        `[data-setting-id="${MODULE_ID}.${key}"]`,
        `[data-entry-id="${MODULE_ID}.${key}"]`,
        `[name="${MODULE_ID}.${key}"]`,
        `[data-key="${MODULE_ID}.${key}"]`,
        `[data-action="${MODULE_ID}.${key}"]`,
        `[data-setting-id="${key}"]`,
        `[data-entry-id="${key}"]`,
        `[name="${key}"]`,
        `[data-key="${key}"]`,
        `[data-action="${key}"]`
    ].join(', ');
}

/**
 * Registers all world, user, and client settings for Bakana's Enhanced Tables.
 */
export function registerModuleSettings(): void {
    log.info(`Initializing ${MODULE_NAME} settings`);
    if (!game.settings) return;

    // ==========================================
    // World Scope Settings
    // ==========================================

    game.settings.register(MODULE_ID, 'worldCompendiumName', {
        name: 'BET.settings.worldCompendiumName.name',
        hint: 'BET.settings.worldCompendiumName.hint',
        scope: 'world',
        config: true,
        type: String,
        default: COMPENDIUMS.DEFAULT_WORLD_PACK_NAME
    });

    game.settings.register(MODULE_ID, 'organizeByTableFolder', {
        name: 'BET.settings.organizeByTableFolder.name',
        hint: 'BET.settings.organizeByTableFolder.hint',
        scope: 'world',
        config: true,
        type: Boolean,
        default: DEFAULTS.ORGANIZE_BY_TABLE_FOLDER
    });

    game.settings.register(MODULE_ID, 'maxStackDepth', {
        name: 'BET.settings.maxStackDepth.name',
        hint: 'BET.settings.maxStackDepth.hint',
        scope: 'world',
        config: true,
        type: Number,
        range: {
            min: 1,
            max: 50,
            step: 1
        },
        default: DEFAULTS.MAX_STACK_DEPTH
    });

    game.settings.register(MODULE_ID, 'detectCycles', {
        name: 'BET.settings.detectCycles.name',
        hint: 'BET.settings.detectCycles.hint',
        scope: 'world',
        config: true,
        type: Boolean,
        default: DEFAULTS.DETECT_CYCLES
    });

    // ==========================================
    // User Scope Settings
    // ==========================================

    game.settings.register(MODULE_ID, 'showViewModeIndicators', {
        name: 'BET.settings.showViewModeIndicators.name',
        hint: 'BET.settings.showViewModeIndicators.hint',
        scope: 'user',
        config: true,
        type: Boolean,
        default: DEFAULTS.SHOW_VIEW_MODE_INDICATORS
    });

    // ==========================================
    // Client Scope Settings
    // ==========================================

    game.settings.register(MODULE_ID, 'logVerbosity', {
        name: 'BET.settings.logVerbosity.name',
        hint: 'BET.settings.logVerbosity.hint',
        scope: 'client',
        config: true,
        type: String,
        choices: {
            error: 'BET.settings.logVerbosity.choices.error',
            warn: 'BET.settings.logVerbosity.choices.warn',
            info: 'BET.settings.logVerbosity.choices.info',
            debug: 'BET.settings.logVerbosity.choices.debug'
        },
        default: DEFAULTS.LOG_VERBOSITY,
        onChange: (value: string) => {
            log.setVerbosity(value);
        }
    });

    if (!settingsHookRegistered) {
        settingsHookRegistered = true;
        Hooks.on('renderSettingsConfig', (_app, html) => {
            injectSettingsHeaders(html, _app);
        });
    }
}

/**
 * Injects structured World, User, and Client section headers into SettingsConfig.
 * Ensures client settings (`logVerbosity`) are positioned after user settings.
 */
export function injectSettingsHeaders(html: HTMLElement, _app: unknown = null): void {
    if (!html?.querySelector) return;

    // 1. Ensure logVerbosity (Client Setting) is placed after the last User Setting
    let lastUserSettingEl: Element | null = null;
    for (const key of USER_SETTING_KEYS) {
        const found = html.querySelector(getSettingSelector(key));
        if (found) lastUserSettingEl = found;
    }

    const logVerbosityEl = html.querySelector(getSettingSelector('logVerbosity'));
    if (lastUserSettingEl && logVerbosityEl) {
        const lastUserFg = lastUserSettingEl.closest('.form-group') ?? lastUserSettingEl;
        const logFg = logVerbosityEl.closest('.form-group') ?? logVerbosityEl;
        if (lastUserFg && logFg && lastUserFg.parentNode && lastUserFg.parentNode === logFg.parentNode) {
            const parentChildren = Array.from(lastUserFg.parentNode.children);
            if (parentChildren.indexOf(logFg) < parentChildren.indexOf(lastUserFg)) {
                lastUserFg.parentNode.insertBefore(logFg, lastUserFg.nextElementSibling);
            }
        }
    }

    // 2. Insert section headers before the respective first setting in each scope
    for (const section of SETTINGS_SECTIONS) {
        let targetEl: Element | null = null;
        for (const key of section.keys) {
            targetEl = html.querySelector(getSettingSelector(key));
            if (targetEl) break;
        }

        if (!targetEl) continue;

        const formGroup = targetEl.closest('.form-group') ?? targetEl;
        const parent = formGroup?.parentNode as HTMLElement | null;
        if (!formGroup || !parent) continue;

        // Avoid duplicate headers on partial re-render
        const existing = parent.querySelector?.(`.bet-settings-section-header[data-scope="${section.scope}"]`);
        if (existing) continue;

        const prev = formGroup.previousElementSibling as HTMLElement | null;
        if (prev?.classList?.contains('bet-settings-section-header') && prev?.dataset?.scope === section.scope) {
            continue;
        }

        const title = localize(section.titleKey, section.defaultTitle);
        const header = document.createElement('div');
        header.className = 'bet-settings-section-header';
        header.setAttribute('data-scope', section.scope);

        const iconEl = document.createElement('i');
        iconEl.className = section.icon;
        header.appendChild(iconEl);

        const titleEl = document.createElement('span');
        titleEl.textContent = title;
        header.appendChild(titleEl);

        parent.insertBefore(header, formGroup);
    }
}

export function getWorldCompendiumName(): string {
    try {
        const value = game.settings?.get(MODULE_ID, 'worldCompendiumName');
        const trimmed = String(value ?? '').trim();
        if (trimmed) return trimmed;
    } catch {
        // Setting not registered yet
    }
    return COMPENDIUMS.DEFAULT_WORLD_PACK_NAME;
}

export function shouldOrganizeByTableFolder(): boolean {
    try {
        const value = game.settings?.get(MODULE_ID, 'organizeByTableFolder');
        if (value !== undefined) return Boolean(value);
    } catch {
        // Setting not registered yet
    }
    return DEFAULTS.ORGANIZE_BY_TABLE_FOLDER;
}

export function shouldShowViewModeIndicators(): boolean {
    try {
        const value = game.settings?.get(MODULE_ID, 'showViewModeIndicators');
        if (value !== undefined) return Boolean(value);
    } catch {
        // Setting not registered yet
    }
    return DEFAULTS.SHOW_VIEW_MODE_INDICATORS;
}

export function getMaxStackDepth(): number {
    try {
        const value = game.settings?.get(MODULE_ID, 'maxStackDepth');
        const numeric = Number(value);
        if (Number.isFinite(numeric) && numeric >= 1) {
            return Math.floor(numeric);
        }
    } catch {
        // Setting not registered yet
    }
    return DEFAULTS.MAX_STACK_DEPTH;
}

export function isCycleDetectionEnabled(): boolean {
    try {
        const value = game.settings?.get(MODULE_ID, 'detectCycles');
        if (value !== undefined) return Boolean(value);
    } catch {
        // Setting not registered yet
    }
    return DEFAULTS.DETECT_CYCLES;
}
