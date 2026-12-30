import { adapter } from '../adapter/index.js';
import { log } from '../lib/logger.js';
import { executeResultMacro, getResultMacroUuid } from './macro-runner.js';
import type {
    EnhancedDrawManyOptions,
    EnhancedDrawOptions,
    RollTableCallOptions,
    TableMacroContextInput
} from '../types/global.d.js';

type OriginalDrawFn = (options?: RollTable.DrawOptions) => Promise<RollTable.Draw>;
type OriginalDrawManyFn = (number: number, options?: RollTable.DrawManyOptions) => Promise<RollTable.Draw>;

let originalDraw: OriginalDrawFn | null = null;
let originalDrawMany: OriginalDrawManyFn | null = null;
const activeDrawManyTables = new WeakSet<RollTable>();

async function runMacrosForDrawnResults(
    table: RollTable,
    drawResult: RollTable.Draw | undefined,
    contextInput?: TableMacroContextInput
): Promise<void> {
    if (!drawResult?.results?.length) return;

    for (const result of drawResult.results) {
        if (!getResultMacroUuid(result)) continue;
        const owningTable = (result.parent as RollTable | null) ?? table;
        await executeResultMacro(owningTable, result, drawResult.roll ?? null, contextInput);
    }
}

/**
 * Installs prototype wrappers on RollTable#draw and RollTable#drawMany so every table roll
 * (UI roll, chat link, macro call, or silent draw) automatically triggers linked entry macros.
 */
export function installRollTableInterceptor(): void {
    const proto = RollTable?.prototype;
    if (!proto) {
        log.warn('RollTable.prototype unavailable; cannot install roll interceptor.');
        return;
    }

    if (originalDraw !== null) {
        log.debug('RollTable interceptor already installed.');
        return;
    }

    originalDraw = proto.draw;
    originalDrawMany = proto.drawMany;

    proto.draw = async function enhancedDraw(
        this: RollTable,
        options: EnhancedDrawOptions = {}
    ): Promise<RollTable.Draw> {
        const bakanaContext = options.bakanaContext;
        const shouldRunMacros = (options.runMacros ?? true) && !activeDrawManyTables.has(this);
        const coreOptions = adapter.buildDrawOptions(options as Record<string, unknown>);

        const drawResult = await originalDraw!.call(this, coreOptions as RollTable.DrawOptions);

        if (shouldRunMacros) {
            await runMacrosForDrawnResults(this, drawResult, bakanaContext);
        }

        return drawResult;
    };

    proto.drawMany = async function enhancedDrawMany(
        this: RollTable,
        number: number,
        options: EnhancedDrawManyOptions = {}
    ): Promise<RollTable.Draw> {
        const bakanaContext = options.bakanaContext;
        const shouldRunMacros = options.runMacros ?? true;
        const coreOptions = adapter.buildDrawOptions(options as Record<string, unknown>);

        activeDrawManyTables.add(this);
        let drawResult: RollTable.Draw;
        try {
            drawResult = await originalDrawMany!.call(this, number, coreOptions as RollTable.DrawManyOptions);
        } finally {
            activeDrawManyTables.delete(this);
        }

        if (shouldRunMacros) {
            await runMacrosForDrawnResults(this, drawResult, bakanaContext);
        }

        return drawResult;
    };

    log.info('Installed RollTable#draw and RollTable#drawMany macro interceptors.');
}

/**
 * Restores original RollTable.prototype methods (used primarily in unit tests).
 */
export function uninstallRollTableInterceptor(): void {
    const proto = RollTable?.prototype;
    if (proto && originalDraw) {
        proto.draw = originalDraw;
    }
    if (proto && originalDrawMany) {
        proto.drawMany = originalDrawMany;
    }
    originalDraw = null;
    originalDrawMany = null;
}

/**
 * Resolves a RollTable document from a RollTable instance, UUID string, or world table name.
 * Public entry-boundary normalizer for `rollTable(...)`.
 */
export async function resolveRollTable(tableOrNameOrUuid: RollTable | string): Promise<RollTable | null> {
    if (!tableOrNameOrUuid) return null;

    if (Object(tableOrNameOrUuid) === tableOrNameOrUuid) {
        return adapter.isDocumentOfType(tableOrNameOrUuid, 'RollTable')
            ? (tableOrNameOrUuid as RollTable)
            : null;
    }

    const identifier = String(tableOrNameOrUuid).trim();
    if (!identifier) return null;

    // 1. Direct name match in world RollTables collection
    const byName = game.tables?.getName?.(identifier) ?? null;
    if (byName) return byName;

    // 2. Direct ID match in world RollTables collection
    const byId = game.tables?.get?.(identifier) ?? null;
    if (byId) return byId;

    // 3. UUID resolution (works for world or compendium RollTables)
    if (identifier.includes('.')) {
        const doc = await adapter.fromUuid(identifier);
        if (doc && adapter.isDocumentOfType(doc, 'RollTable')) {
            return doc as unknown as RollTable;
        }
    }

    return null;
}

/**
 * Ergonomic API helper to roll a RollTable with explicit runtime macro arguments (`caster`, `actor`, `token`, `targets`, `args`).
 */
export async function rollTable(
    tableOrNameOrUuid: RollTable | string,
    options: RollTableCallOptions = {}
): Promise<RollTable.Draw | null> {
    const table = await resolveRollTable(tableOrNameOrUuid);
    if (!table) {
        log.warn(`rollTable could not resolve RollTable: ${String(tableOrNameOrUuid)}`);
        return null;
    }

    const bakanaContext: TableMacroContextInput = {
        caster: options.caster,
        token: options.token,
        actor: options.actor,
        targets: options.targets,
        args: options.args
    };

    const drawCount = options.drawCount ?? 1;
    const baseDrawOptions = options.drawOptions ?? {};

    if (drawCount > 1) {
        const drawManyOptions: EnhancedDrawManyOptions = {
            ...baseDrawOptions,
            bakanaContext,
            runMacros: options.runMacros
        };
        return table.drawMany(drawCount, drawManyOptions);
    }

    const drawOptions: EnhancedDrawOptions = {
        ...baseDrawOptions,
        bakanaContext,
        runMacros: options.runMacros
    };
    return table.draw(drawOptions);
}
