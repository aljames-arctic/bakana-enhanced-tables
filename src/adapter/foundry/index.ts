import { BaseFoundryAdapter } from './base-foundry-adapter.js';
import { FoundryV13Adapter } from './foundry-v13-adapter.js';
import { FoundryV14Adapter } from './foundry-v14-adapter.js';
import { log } from '../../lib/logger.js';

/**
 * Selects the active Foundry platform adapter based on game.release.generation.
 * Supports Foundry V13 baseline and V14+.
 */
export function initializeFoundryAdapter(): BaseFoundryAdapter {
    let generation = 13;
    if (game?.release?.generation !== undefined) {
        generation = game.release.generation;
    } else if (game?.version) {
        const parsed = parseInt(String(game.version).split('.')[0], 10);
        if (!Number.isNaN(parsed)) generation = parsed;
    }

    const foundryAdapter = generation >= 14
        ? new FoundryV14Adapter()
        : new FoundryV13Adapter();
    log.info(`Initialized Foundry Platform Adapter (v${foundryAdapter.generation})`);
    return foundryAdapter;
}

export { BaseFoundryAdapter, FoundryV13Adapter, FoundryV14Adapter };
