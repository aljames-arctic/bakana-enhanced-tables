import { FoundryV13Adapter } from './foundry-v13-adapter.js';

/**
 * Foundry VTT V14+ platform adapter.
 * Extends FoundryV13Adapter and isolates V14-specific schema contracts
 * (such as `messageMode` superseding deprecated `rollMode` on RollTable#draw).
 */
export class FoundryV14Adapter extends FoundryV13Adapter {
    override get generation(): number {
        return game.release?.generation ?? 14;
    }

    /**
     * Formats RollTable draw options for Foundry V14+ (`messageMode` contract).
     * Translates legacy `rollMode` keys cleanly into `messageMode` to prevent deprecation warnings.
     */
    override buildDrawOptions(options: Record<string, unknown> = {}): Record<string, unknown> {
        const cleaned = { ...options };
        delete cleaned.bakanaContext;
        delete cleaned.runMacros;

        if (cleaned.rollMode !== undefined) {
            if (cleaned.messageMode === undefined) {
                cleaned.messageMode = cleaned.rollMode;
            }
            delete cleaned.rollMode;
        }
        return cleaned;
    }
}
