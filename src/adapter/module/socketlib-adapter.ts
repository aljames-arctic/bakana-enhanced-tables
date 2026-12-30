import { MODULE_ID } from '../../constants.js';
import { log } from '../../lib/logger.js';
import { BaseModuleAdapter } from './base-module-adapter.js';
import type { SocketlibSocket } from '../../types/global.d.js';

type SocketHandler = (...args: unknown[]) => unknown;

/**
 * Socketlib Module Adapter.
 * Manages module registration with socketlib and GM-routed RPC invocations.
 */
export class SocketlibModuleAdapter extends BaseModuleAdapter {
    private _socket: SocketlibSocket | null;
    private _pendingHandlers: Map<string, SocketHandler>;

    constructor() {
        super('socketlib');
        this._socket = null;
        this._pendingHandlers = new Map();
    }

    get isReady(): boolean {
        return this._socket !== null;
    }

    /**
     * Registers a named RPC handler. If socketlib is already registered, binds immediately;
     * otherwise queues the handler for binding when `register()` runs on `socketlib.ready`.
     */
    registerHandler(name: string, fn: SocketHandler): void {
        this._pendingHandlers.set(name, fn);
        if (this._socket) {
            this._socket.register(name, fn);
            log.debug(`Bound socketlib RPC handler: ${name}`);
        }
    }

    /**
     * Registers this module with socketlib and binds all queued RPC handlers.
     */
    register(): boolean {
        if (this._socket) return true;
        if (!this.isActive || !socketlib?.registerModule) {
            log.warn('socketlib module is not active or API is unavailable; GM socket routing disabled.');
            return false;
        }

        const socket = socketlib.registerModule(MODULE_ID);
        this._socket = socket;

        for (const [name, fn] of this._pendingHandlers.entries()) {
            socket.register(name, fn);
            log.debug(`Bound queued socketlib RPC handler: ${name}`);
        }

        log.info(`Registered socketlib module channel for ${MODULE_ID}`);
        return true;
    }

    /**
     * Executes a registered handler on the active GM client via socketlib.
     */
    async executeAsGM<T = unknown>(name: string, ...args: unknown[]): Promise<T> {
        if (!this._socket) {
            this.register();
        }
        if (!this._socket) {
            throw new Error(`socketlib is not registered for ${MODULE_ID}`);
        }
        return this._socket.executeAsGM<T>(name, ...args);
    }

    /**
     * Resets internal socket registration state (primarily for unit tests).
     */
    reset(): void {
        this._socket = null;
        this._pendingHandlers.clear();
    }
}

export const socketlibAdapter = new SocketlibModuleAdapter();
