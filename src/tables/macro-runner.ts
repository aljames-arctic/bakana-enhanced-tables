import { adapter } from '../adapter/index.js';
import { FLAGS, MODULE_ID, SOCKET_FUNCTIONS } from '../constants.js';
import { log, notify } from '../lib/logger.js';
import { format } from '../lib/utils.js';
import { getMaxStackDepth } from '../settings.js';
import { executionStack } from './execution-stack.js';
import {
    buildMacroExecutionScope,
    buildSerializedMacroContext,
    rehydrateMacroContext,
    type LocalLiveContext
} from './context.js';
import type {
    MacroExecutionResult,
    SerializedTableMacroContext,
    TableMacroContextInput
} from '../types/global.d.js';

/**
 * Reads the linked Macro UUID from a TableResult document flag.
 */
export function getResultMacroUuid(result: TableResult): string | null {
    const raw = result.getFlag(MODULE_ID, FLAGS.MACRO_UUID);
    if (!raw) return null;
    const trimmed = String(raw).trim();
    return trimmed ? trimmed : null;
}

/**
 * Links or unlinks a Macro UUID on a TableResult document flag.
 * Unlinking never deletes the Macro document itself.
 */
export async function setResultMacroUuid(result: TableResult, macroUuid: string | null): Promise<void> {
    const trimmed = macroUuid?.trim() ?? '';
    if (trimmed) {
        await result.setFlag(MODULE_ID, FLAGS.MACRO_UUID, trimmed);
    } else {
        await result.unsetFlag(MODULE_ID, FLAGS.MACRO_UUID);
    }
}

/**
 * Executes a serialized RollTable macro request directly on the GM client.
 * Invoked either directly when the triggering user is a GM or via socketlib from a player client.
 */
export async function executeSerializedMacroAsGM(
    payload: SerializedTableMacroContext,
    localLive?: LocalLiveContext
): Promise<MacroExecutionResult> {
    const { macroUuid, tableUuid, resultId } = payload;

    if (!game.user?.isGM) {
        log.error('Refused GM macro execution on non-GM client.');
        return {
            executed: false,
            blockedReason: 'no-gm',
            macroUuid
        };
    }

    const fetchedMacro = await adapter.fromUuid(macroUuid);
    if (!fetchedMacro || !adapter.isDocumentOfType(fetchedMacro, 'Macro')) {
        const tableName = localLive?.table?.name ?? tableUuid;
        const msg = format(
            'BET.notifications.macroMissing',
            { uuid: macroUuid, table: tableName },
            `Linked macro (${macroUuid}) for RollTable "${tableName}" could not be found.`
        );
        log.warn(msg);
        notify.warn(msg);
        return {
            executed: false,
            blockedReason: 'missing-macro',
            macroUuid
        };
    }

    const macro = fetchedMacro as unknown as Macro;
    const macroName = macro.name;

    // Evaluate recursion stack depth and cycle guards before pushing frame
    const ancestorStack = localLive ? undefined : payload.stack;
    const violation = executionStack.checkGuard(
        { tableUuid, resultId, macroUuid },
        ancestorStack
    );

    if (violation === 'max-depth') {
        const msg = format(
            'BET.notifications.maxDepthReached',
            { macro: macroName, max: getMaxStackDepth() },
            `Blocked RollTable macro "${macroName}": maximum recursion depth reached.`
        );
        log.warn(msg);
        notify.warn(msg);
        return {
            executed: false,
            blockedReason: 'max-depth',
            macroUuid,
            macroName
        };
    }

    if (violation === 'cycle-detected') {
        const msg = format(
            'BET.notifications.cycleDetected',
            { macro: macroName },
            `Blocked RollTable macro "${macroName}": recursive cycle detected on execution stack.`
        );
        log.warn(msg);
        notify.warn(msg);
        return {
            executed: false,
            blockedReason: 'cycle-detected',
            macroUuid,
            macroName
        };
    }

    const tableName = localLive?.table?.name ?? tableUuid;
    const resultName = localLive?.result ? adapter.getTableResultLabel(localLive.result) : resultId;

    return executionStack.withFrame(
        {
            tableUuid,
            tableName,
            resultId,
            resultName,
            macroUuid,
            macroName,
            triggeringUserId: payload.triggeringUserId
        },
        async (activeStack) => {
            const resolvedContext = await rehydrateMacroContext(payload, activeStack, localLive);
            if (!resolvedContext) {
                log.warn(`Could not resolve RollTable (${tableUuid}) or TableResult (${resultId}) for macro "${macroName}".`);
                return {
                    executed: false,
                    blockedReason: 'error',
                    macroUuid,
                    macroName,
                    errorMessage: 'Failed to resolve RollTable or TableResult context.'
                };
            }

            const scope = buildMacroExecutionScope(resolvedContext);
            try {
                log.debug(`Executing RollTable macro "${macroName}" [depth=${activeStack.length}]`);
                const returnValue = await adapter.executeMacro(macro, scope);
                return {
                    executed: true,
                    macroUuid,
                    macroName,
                    returnValue
                };
            } catch (err) {
                const errorMessage = (err as { message?: string } | null)?.message ?? String(err);
                const msg = format(
                    'BET.notifications.macroExecutionError',
                    { macro: macroName, error: errorMessage },
                    `Error running RollTable macro "${macroName}": ${errorMessage}`
                );
                log.error(msg, err);
                notify.error(msg);
                return {
                    executed: false,
                    blockedReason: 'error',
                    macroUuid,
                    macroName,
                    errorMessage
                };
            }
        },
        ancestorStack
    );
}

/**
 * Entry point for running a TableResult's linked macro.
 * Always routes execution through an active GM (locally if current user is GM, or via socketlib).
 */
export async function executeResultMacro(
    table: RollTable,
    result: TableResult,
    roll: Roll.Any | null = null,
    contextInput?: TableMacroContextInput
): Promise<MacroExecutionResult> {
    const macroUuid = getResultMacroUuid(result);
    if (!macroUuid) {
        return {
            executed: false,
            macroUuid: ''
        };
    }

    const currentStack = executionStack.serialize();
    const { serialized, live } = buildSerializedMacroContext(
        table,
        result,
        macroUuid,
        roll,
        contextInput,
        currentStack
    );

    if (game.user?.isGM) {
        return executeSerializedMacroAsGM(serialized, live);
    }

    const activeGM = adapter.getActiveGM();
    if (!activeGM) {
        const msg = format(
            'BET.notifications.noActiveGM',
            { macro: macroUuid },
            `Cannot run RollTable macro "${macroUuid}": no active GM is connected.`
        );
        log.warn(msg);
        notify.warn(msg);
        return {
            executed: false,
            blockedReason: 'no-gm',
            macroUuid
        };
    }

    if (!adapter.socketlib.isActive) {
        const msg = format(
            'BET.notifications.noSocketlib',
            { macro: macroUuid },
            `Cannot route RollTable macro "${macroUuid}" to GM: socketlib is not active.`
        );
        log.error(msg);
        notify.error(msg);
        return {
            executed: false,
            blockedReason: 'no-socketlib',
            macroUuid
        };
    }

    try {
        log.debug(`Routing RollTable macro (${macroUuid}) to active GM via socketlib`);
        return await adapter.socketlib.executeAsGM<MacroExecutionResult>(
            SOCKET_FUNCTIONS.EXECUTE_TABLE_MACRO,
            serialized
        );
    } catch (err) {
        const errorMessage = (err as { message?: string } | null)?.message ?? String(err);
        log.error(`Socketlib GM routing failed for RollTable macro (${macroUuid}): ${errorMessage}`, err);
        notify.error(
            format(
                'BET.notifications.macroExecutionError',
                { macro: macroUuid, error: errorMessage },
                `Error running RollTable macro "${macroUuid}": ${errorMessage}`
            )
        );
        return {
            executed: false,
            blockedReason: 'error',
            macroUuid,
            errorMessage
        };
    }
}

/**
 * Registers the GM macro execution handler with the socketlib adapter.
 */
export function registerMacroRunnerSockets(): void {
    adapter.socketlib.registerHandler(
        SOCKET_FUNCTIONS.EXECUTE_TABLE_MACRO,
        (payload: unknown) => executeSerializedMacroAsGM(payload as SerializedTableMacroContext)
    );
}
