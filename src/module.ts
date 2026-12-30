import { MODULE_ID, MODULE_NAME } from './constants.js';
import { log } from './lib/logger.js';
import { adapter } from './adapter/index.js';
import { registerModuleSettings } from './settings.js';
import { executionStack } from './tables/execution-stack.js';
import {
    executeResultMacro,
    getResultMacroUuid,
    registerMacroRunnerSockets,
    setResultMacroUuid
} from './tables/macro-runner.js';
import { installRollTableInterceptor, rollTable } from './tables/roll-interceptor.js';
import { ensureWorldCompendium, getWorldCompendium } from './tables/world-compendium.js';
import { compendiumSync } from './tables/compendium-sync.js';
import { registerRollTableSheetHooks } from './ui/roll-table-sheet.js';
import type { EnhancedTablesPublicApi } from './types/global.d.js';

function createPublicApi(): EnhancedTablesPublicApi {
    return {
        adapter,
        rollTable,
        executeResultMacro,
        isRunningTableMacro: () => executionStack.isRunning(),
        getExecutionStack: () => executionStack.getStack(),
        getStackDepth: () => executionStack.getDepth(),
        isTableOnStack: (tableOrNameOrUuid: RollTable | string) => executionStack.isTableOnStack(tableOrNameOrUuid),
        isMacroOnStack: (macroUuid: string) => executionStack.isMacroOnStack(macroUuid),
        ensureWorldCompendium,
        getWorldCompendium,
        getResultMacroUuid,
        setResultMacroUuid,
        compendiums: compendiumSync
    };
}

Hooks.once('init', () => {
    log.info(`Initializing ${MODULE_NAME} (${MODULE_ID})`);
    registerModuleSettings();
    adapter.init();
    registerMacroRunnerSockets();
    installRollTableInterceptor();
    registerRollTableSheetHooks();

    const api = createPublicApi();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const moduleRecord = game.modules?.get(MODULE_ID) as any;
    if (moduleRecord) {
        moduleRecord.api = api;
    }
    window.bakanaEnhancedTables = api;
});

Hooks.once('socketlib.ready', () => {
    adapter.socketlib.register();
});

Hooks.once('ready', async () => {
    if (adapter.socketlib.isActive && !adapter.socketlib.isReady) {
        adapter.socketlib.register();
    }

    if (adapter.isActiveGM()) {
        const pack = await ensureWorldCompendium();
        if (pack && !pack.indexed) {
            await pack.getIndex({ fields: ['name', 'folder'] });
        }
    } else {
        const pack = getWorldCompendium();
        if (pack && !pack.indexed) {
            await pack.getIndex({ fields: ['name', 'folder'] });
        }
    }

    log.info(`${MODULE_NAME} ready.`);
});

export {
    adapter,
    executionStack,
    rollTable,
    executeResultMacro,
    getResultMacroUuid,
    setResultMacroUuid,
    ensureWorldCompendium,
    getWorldCompendium,
    compendiumSync
};
