/**
 * Ambient TypeScript declarations for Bakana's Enhanced Tables.
 */

export interface ExecutionFrame {
    tableUuid: string;
    tableName: string;
    resultId: string;
    resultName: string;
    macroUuid: string;
    macroName: string;
    depth: number;
    triggeringUserId: string | null;
    timestamp: number;
}

export interface TableMacroContextInput {
    /** Primary triggering entity (Token, TokenDocument, or Actor) passed as `caster` to the macro */
    caster?: Token | TokenDocument | Actor | null;
    /** Explicit Token override */
    token?: Token | TokenDocument | null;
    /** Explicit Actor override */
    actor?: Actor | null;
    /** Targeted tokens from the triggering user */
    targets?: Array<Token | TokenDocument>;
    /** Custom key-value arguments passed into `args` inside the macro */
    args?: Record<string, unknown>;
    /** Triggering user ID (defaults to current user) */
    triggeringUserId?: string | null;
}

export interface SerializedDocumentRef {
    __betDocUuid: string;
    __betDocType: string;
}

export interface SerializedTableMacroContext {
    tableUuid: string;
    resultId: string;
    macroUuid: string;
    casterTokenUuid: string | null;
    casterActorUuid: string | null;
    tokenUuid: string | null;
    actorUuid: string | null;
    targetTokenUuids: string[];
    triggeringUserId: string | null;
    rollJson: Record<string, unknown> | null;
    args: Record<string, unknown>;
    stack: ExecutionFrame[];
}

export interface ResolvedTableMacroContext {
    table: RollTable;
    result: TableResult;
    roll: Roll.Any | null;
    caster: Token | Actor | null;
    token: Token | null;
    actor: Actor | null;
    speaker: ChatMessage.SpeakerData;
    targets: Token[];
    triggeringUser: User | null;
    args: Record<string, unknown>;
    stack: readonly ExecutionFrame[];
    depth: number;
    fromRollTable: true;
}

export interface MacroExecutionResult {
    executed: boolean;
    blockedReason?: 'missing-macro' | 'disabled' | 'max-depth' | 'cycle-detected' | 'no-gm' | 'no-socketlib' | 'error';
    macroUuid: string;
    macroName?: string;
    returnValue?: unknown;
    errorMessage?: string;
}

export interface EnhancedDrawOptions extends RollTable.DrawOptions {
    /** Runtime context and arguments passed to any triggered entry macro */
    bakanaContext?: TableMacroContextInput;
    /** Set false to suppress automatic macro execution for this draw */
    runMacros?: boolean;
}

export interface EnhancedDrawManyOptions extends RollTable.DrawManyOptions {
    /** Runtime context and arguments passed to any triggered entry macro */
    bakanaContext?: TableMacroContextInput;
    /** Set false to suppress automatic macro execution for this draw */
    runMacros?: boolean;
}

export interface RollTableCallOptions {
    caster?: Token | TokenDocument | Actor | null;
    token?: Token | TokenDocument | null;
    actor?: Actor | null;
    targets?: Array<Token | TokenDocument>;
    args?: Record<string, unknown>;
    drawCount?: number;
    drawOptions?: RollTable.DrawOptions;
    runMacros?: boolean;
}

export interface SocketlibSocket {
    register(name: string, fn: (...args: unknown[]) => unknown): void;
    executeAsGM<T = unknown>(name: string, ...args: unknown[]): Promise<T>;
}

export interface SocketlibApi {
    registerModule(moduleId: string): SocketlibSocket;
}

export interface EnhancedTablesPublicApi {
    adapter: unknown;
    rollTable: (tableOrNameOrUuid: RollTable | string, options?: RollTableCallOptions) => Promise<RollTable.Draw | null>;
    executeResultMacro: (
        table: RollTable,
        result: TableResult,
        roll?: Roll.Any | null,
        contextInput?: TableMacroContextInput
    ) => Promise<MacroExecutionResult>;
    isRunningTableMacro: () => boolean;
    getExecutionStack: () => readonly ExecutionFrame[];
    getStackDepth: () => number;
    isTableOnStack: (tableOrNameOrUuid: RollTable | string) => boolean;
    isMacroOnStack: (macroUuid: string) => boolean;
    ensureWorldCompendium: () => Promise<CompendiumCollection<'Macro'> | null>;
    getWorldCompendium: () => CompendiumCollection<'Macro'> | null;
    getResultMacroUuid: (result: TableResult) => string | null;
    setResultMacroUuid: (result: TableResult, macroUuid: string | null) => Promise<void>;
    compendiums: {
        syncModulePacks: () => Promise<void>;
        syncWorldScriptsPack: () => Promise<void>;
        syncMiscScriptsPack: () => Promise<void>;
    };
}

declare global {
    const socketlib: SocketlibApi | undefined;

    interface SettingConfig {
        'bakana-enhanced-tables.worldCompendiumName': string;
        'bakana-enhanced-tables.organizeByTableFolder': boolean;
        'bakana-enhanced-tables.maxStackDepth': number;
        'bakana-enhanced-tables.detectCycles': boolean;
        'bakana-enhanced-tables.showViewModeIndicators': boolean;
        'bakana-enhanced-tables.logVerbosity': string;
    }

    interface FlagConfig {
        TableResult: {
            'bakana-enhanced-tables'?: {
                macroUuid?: string;
            };
        };
        Macro: {
            'bakana-enhanced-tables'?: {
                createdForTableUuid?: string;
                createdForResultId?: string | null;
                compendiumCategory?: string;
                sourceFile?: string;
            };
        };
    }

    namespace Hooks {
        interface HookConfig {
            'socketlib.ready': () => void;
        }
    }

    interface Window {
        bakanaEnhancedTables?: EnhancedTablesPublicApi;
    }
}

declare module 'fvtt-types/configuration' {
    namespace Hooks {
        interface HookConfig {
            'socketlib.ready': () => void;
        }
    }
}
