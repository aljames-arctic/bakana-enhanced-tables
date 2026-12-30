import { MODULE_ID, MODULE_NAME, MODULE_TLA } from '../constants.js';
import { deepFreeze } from './utils.js';

export type LogLevelName = 'error' | 'warn' | 'info' | 'debug';

export const VERBOSITY_LEVELS = deepFreeze({
    error: 1,
    warn: 2,
    info: 3,
    debug: 4
});

export const GROUP_STYLES = deepFreeze({
    error: 'color: #ef4444; font-weight: bold;',
    warn: 'color: #f59e0b; font-weight: bold;',
    info: 'color: #ffffff; font-weight: bold;',
    debug: 'color: #38bdf8; font-weight: bold;'
});

export const NOTIFICATION_LABELS = deepFreeze({
    error: ' — Errors',
    warn: ' — Warnings',
    info: ''
});

interface GroupEntry {
    message: string;
    level: LogLevelName;
    groupArgs: unknown[];
    forceCollapse: boolean | null;
    started: boolean;
    enabled: boolean;
}

function isLogLevelName(value: unknown): value is LogLevelName {
    return value === 'error' || value === 'warn' || value === 'info' || value === 'debug';
}

/**
 * Unified Logger and UI notification dispatcher for Bakana's Enhanced Tables.
 * Enforces strict logging hierarchy: error, warn, info, debug.
 */
export class Logger {
    private _cachedVerbosity: number | null;
    private _groupStack: GroupEntry[];
    private _queues: Record<'info' | 'warn' | 'error', string[]>;
    private _flushTimeout: ReturnType<typeof setTimeout> | null;
    private _batchWindowMs: number;

    notify: Readonly<{
        info: (message: string) => void;
        warn: (message: string) => void;
        error: (message: string) => void;
    }>;

    constructor() {
        this._cachedVerbosity = null;
        this._groupStack = [];
        this._queues = {
            info: [],
            warn: [],
            error: []
        };
        this._flushTimeout = null;
        this._batchWindowMs = 50;

        this.notify = deepFreeze({
            info: (message: string) => this._enqueueNotification('info', message),
            warn: (message: string) => this._enqueueNotification('warn', message),
            error: (message: string) => this._enqueueNotification('error', message)
        });

        this.error = this.error.bind(this);
        this.warn = this.warn.bind(this);
        this.info = this.info.bind(this);
        this.debug = this.debug.bind(this);
        this.group = this.group.bind(this);
        this.groupCollapsed = this.groupCollapsed.bind(this);
        this.groupExpanded = this.groupExpanded.bind(this);
        this.groupEnd = this.groupEnd.bind(this);
        this.getVerbosityLevel = this.getVerbosityLevel.bind(this);
        this.setVerbosity = this.setVerbosity.bind(this);
    }

    getVerbosityLevel(): number {
        if (this._cachedVerbosity !== null) return this._cachedVerbosity;
        try {
            if (game.settings) {
                const setting = game.settings.get(MODULE_ID, 'logVerbosity');
                const resolved = isLogLevelName(setting) ? VERBOSITY_LEVELS[setting] : VERBOSITY_LEVELS.warn;
                this._cachedVerbosity = resolved;
                return resolved;
            }
        } catch {
            // Settings not yet registered
        }
        return VERBOSITY_LEVELS.warn;
    }

    setVerbosity(level: string): void {
        this._cachedVerbosity = isLogLevelName(level) ? VERBOSITY_LEVELS[level] : VERBOSITY_LEVELS.warn;
    }

    private _ensureGroupsStarted(): void {
        for (const entry of this._groupStack) {
            if (entry.enabled && !entry.started) {
                const style = GROUP_STYLES[entry.level] ?? GROUP_STYLES.info;
                const shouldCollapse = entry.forceCollapse ?? (entry.level === 'debug' || entry.level === 'info');
                const consoleFn = (shouldCollapse && console.groupCollapsed) ? console.groupCollapsed : console.group;
                consoleFn(`%c${MODULE_TLA} | ${entry.message}`, style, ...entry.groupArgs);
                entry.started = true;
            }
        }
    }

    private _createGroup(forceCollapse: boolean | null, message: string, ...args: unknown[]): void {
        let level: LogLevelName = 'info';
        let groupArgs = args;
        if (args.length > 0 && isLogLevelName(args[0])) {
            level = args[0];
            groupArgs = args.slice(1);
        }
        const enabled = this.getVerbosityLevel() >= VERBOSITY_LEVELS[level];
        this._groupStack.push({
            message,
            level,
            groupArgs,
            forceCollapse,
            started: false,
            enabled
        });
    }

    error(message: unknown, ...args: unknown[]): void {
        if (this.getVerbosityLevel() >= VERBOSITY_LEVELS.error) {
            this._ensureGroupsStarted();
            console.error(`${MODULE_TLA} | ${message}`, ...args);
        }
    }

    warn(message: unknown, ...args: unknown[]): void {
        if (this.getVerbosityLevel() >= VERBOSITY_LEVELS.warn) {
            this._ensureGroupsStarted();
            console.warn(`${MODULE_TLA} | ${message}`, ...args);
        }
    }

    info(message: unknown, ...args: unknown[]): void {
        if (this.getVerbosityLevel() >= VERBOSITY_LEVELS.info) {
            this._ensureGroupsStarted();
            console.log(`${MODULE_TLA} | ${message}`, ...args);
        }
    }

    debug(message: unknown, ...args: unknown[]): void {
        if (this.getVerbosityLevel() >= VERBOSITY_LEVELS.debug) {
            this._ensureGroupsStarted();
            const timestamp = game.time?.serverTime ?? 'Unknown';
            console.log(`%c[${MODULE_TLA} Debug (${timestamp})]`, 'color: #38bdf8; font-weight: bold;', message, ...args);
        }
    }

    group(message: string, ...args: unknown[]): void {
        this._createGroup(null, message, ...args);
    }

    groupCollapsed(message: string, ...args: unknown[]): void {
        this._createGroup(true, message, ...args);
    }

    groupExpanded(message: string, ...args: unknown[]): void {
        this._createGroup(false, message, ...args);
    }

    groupEnd(): void {
        const group = this._groupStack.pop();
        if (group?.started) {
            console.groupEnd();
        }
    }

    private _scheduleFlush(): void {
        if (this._flushTimeout !== null) return;
        this._flushTimeout = setTimeout(() => {
            this._flushTimeout = null;
            this._flushQueues();
        }, this._batchWindowMs);
    }

    private _flushQueues(): void {
        if (!ui.notifications) {
            this._queues.info.length = 0;
            this._queues.warn.length = 0;
            this._queues.error.length = 0;
            return;
        }

        const levels: Array<'info' | 'warn' | 'error'> = ['info', 'warn', 'error'];
        for (const level of levels) {
            const queue = this._queues[level];
            if (queue.length === 0) continue;

            const messages = [...queue];
            queue.length = 0;

            const text = messages.length === 1
                ? messages[0]
                : `${MODULE_NAME}${NOTIFICATION_LABELS[level]} (${messages.length}):\n` +
                  messages.map((m) => `• ${m}`).join('\n');

            ui.notifications[level](text);
        }
    }

    private _enqueueNotification(level: 'info' | 'warn' | 'error', message: string | unknown): void {
        const trimmed = String(message ?? '').trim();
        if (!trimmed) return;
        const queue = this._queues[level];
        if (!queue.includes(trimmed)) {
            queue.push(trimmed);
            this._scheduleFlush();
        }
    }
}

export const log = new Logger();
export const notify = log.notify;
