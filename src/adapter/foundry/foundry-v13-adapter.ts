import { BaseFoundryAdapter } from './base-foundry-adapter.js';

/**
 * Foundry VTT V13 platform baseline adapter.
 * Preserves V13 draw option contracts (`rollMode`) and V13 namespaced APIs.
 */
export class FoundryV13Adapter extends BaseFoundryAdapter {
    override get generation(): number {
        return game.release?.generation ?? 13;
    }

    /**
     * Formats RollTable draw options for Foundry V13 (`rollMode` contract).
     */
    override buildDrawOptions(options: Record<string, unknown> = {}): Record<string, unknown> {
        const cleaned = super.buildDrawOptions(options);
        if (cleaned.messageMode !== undefined && cleaned.rollMode === undefined) {
            cleaned.rollMode = cleaned.messageMode;
            delete cleaned.messageMode;
        }
        return cleaned;
    }
}
