import { adapter } from '../adapter/index.js';
import { COMPENDIUMS, MODULE_ID, MODULE_NAME } from '../constants.js';
import { log, notify } from '../lib/logger.js';
import { format } from '../lib/utils.js';
import { getWorldCompendiumName, shouldOrganizeByTableFolder } from '../settings.js';
import { setResultMacroUuid } from './macro-runner.js';

export interface MacroOptionItem {
    uuid: string;
    name: string;
    source: string;
}

let pendingCompendiumCreation: Promise<CompendiumCollection<'Macro'> | null> | null = null;

/**
 * Returns the full collection ID (`world.<slug>`) for the world-generated macro compendium.
 */
export function getWorldCompendiumCollectionId(): string {
    return `world.${getWorldCompendiumName()}`;
}

/**
 * Retrieves the world-generated Macro compendium if it already exists.
 */
export function getWorldCompendium(): CompendiumCollection<'Macro'> | null {
    const collectionId = getWorldCompendiumCollectionId();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pack = (game.packs as any)?.get(collectionId) as CompendiumCollection<'Macro'> | undefined;
    return pack ?? null;
}

/**
 * Places the world-generated Macro compendium inside the module's Compendium tab folder
 * ("Bakana's Enhanced Tables") when the pack is not already organized inside a folder.
 */
export async function ensureWorldCompendiumInModuleFolder(
    pack: CompendiumCollection<'Macro'>
): Promise<void> {
    if (!game.user?.isGM || !pack || pack.folder) return;

    const moduleFolder = adapter.findCompendiumDirectoryFolder(MODULE_NAME, [
        COMPENDIUMS.WORLD_SCRIPTS_PACK,
        COMPENDIUMS.MISC_SCRIPTS_PACK,
        COMPENDIUMS.TABLES_PACK,
        COMPENDIUMS.ACTION_MACROS_PACK,
        COMPENDIUMS.ACTORS_PACK
    ]);

    if (!moduleFolder) return;

    try {
        await adapter.setCompendiumDirectoryFolder(pack, moduleFolder);
        log.debug(`Assigned world macro compendium "${pack.collection}" to folder "${moduleFolder.name}"`);
    } catch (err) {
        log.warn(`Could not assign "${pack.collection}" to folder "${moduleFolder.name}"`, err);
    }
}

/**
 * Ensures the world-level Macro compendium exists, creating it on a GM client if absent,
 * and groups it inside the "Bakana's Enhanced Tables" Compendium directory folder.
 * Safe against concurrent calls via an in-flight promise guard.
 */
export async function ensureWorldCompendium(): Promise<CompendiumCollection<'Macro'> | null> {
    const existing = getWorldCompendium();
    if (existing) {
        await ensureWorldCompendiumInModuleFolder(existing);
        return existing;
    }

    if (!game.user?.isGM) {
        log.debug('World macro compendium not found; skipping creation on non-GM client.');
        return null;
    }

    if (pendingCompendiumCreation) {
        return pendingCompendiumCreation;
    }

    pendingCompendiumCreation = (async () => {
        try {
            const name = getWorldCompendiumName();
            const label = COMPENDIUMS.DEFAULT_WORLD_PACK_LABEL;
            log.info(`Creating world macro compendium "world.${name}" (${label})`);

            const created = await adapter.createWorldCompendium({
                name,
                label,
                type: 'Macro',
                ownership: {
                    PLAYER: 'NONE',
                    TRUSTED: 'OBSERVER',
                    ASSISTANT: 'OWNER',
                    GAMEMASTER: 'OWNER'
                }
            });

            await ensureWorldCompendiumInModuleFolder(created);

            notify.info(
                format(
                    'BET.notifications.worldCompendiumCreated',
                    { label },
                    `Created world macro compendium "${label}" for Bakana's Enhanced Tables.`
                )
            );
            return created;
        } catch (err) {
            log.error('Failed to create world macro compendium', err);
            return null;
        } finally {
            pendingCompendiumCreation = null;
        }
    })();

    return pendingCompendiumCreation;
}

/**
 * Generates a readable default Macro name for a RollTable result entry.
 */
export function buildDefaultMacroName(table: RollTable, result: TableResult): string {
    const rangeLabel = adapter.getTableResultRangeLabel(result);
    const entryLabel = adapter.getTableResultLabel(result);
    const tablePrefix = shouldOrganizeByTableFolder() ? '' : `${table.name} - `;
    return `${tablePrefix}[${rangeLabel}] ${entryLabel}`.trim();
}

/**
 * Generates a documented starter JavaScript command for newly created RollTable entry macros.
 */
export function buildDefaultMacroTemplate(table: RollTable, result: TableResult): string {
    const rangeLabel = adapter.getTableResultRangeLabel(result);
    const entryLabel = adapter.getTableResultLabel(result);

    return [
        `/**`,
        ` * RollTable Macro: ${table.name} — [${rangeLabel}] ${entryLabel}`,
        ` * Executed as GM by Bakana's Enhanced Tables.`,
        ` *`,
        ` * Standard Foundry scope variables:`,
        ` *   token   - Triggering Token placeable (if available)`,
        ` *   actor   - Triggering Actor document (if available)`,
        ` *   speaker - Foundry ChatMessage speaker data`,
        ` *`,
        ` * Enhanced Tables context (\`bet\`):`,
        ` *   bet.caster  - Triggering Token (or Actor if no canvas token is present)`,
        ` *   bet.targets - Array of targeted Token placeables`,
        ` *   bet.table   - RollTable document that was rolled`,
        ` *   bet.result  - TableResult document that was drawn`,
        ` *   bet.roll    - Evaluated Foundry Roll instance`,
        ` *   bet.user    - User who triggered the roll`,
        ` *   bet.args    - Custom arguments object passed to rollTable() / draw({ context })`,
        ` *   bet.stack   - Active RollTable macro recursion stack`,
        ` *   bet.depth   - Current recursion stack depth`,
        ` */`,
        ``,
        `// Example:`,
        `// if (bet.caster) {`,
        `//   ui.notifications.info(\`\${bet.caster.name} triggered \${bet.table.name}!\`);`,
        `// }`,
        ``
    ].join('\n');
}

/**
 * Creates a new Macro inside the world-generated compendium, links it to the TableResult,
 * and returns the created Macro document.
 */
export async function createMacroForResult(
    table: RollTable,
    result: TableResult,
    customName?: string
): Promise<Macro | null> {
    if (!game.user?.isGM) {
        notify.warn(
            format('BET.notifications.gmOnlyAction', {}, 'Only a GM can create or modify RollTable macros.')
        );
        return null;
    }

    const pack = await ensureWorldCompendium();
    if (!pack) {
        log.error('Cannot create RollTable macro: world macro compendium could not be initialized.');
        return null;
    }

    let folderId: string | null = null;
    if (shouldOrganizeByTableFolder() && table.name) {
        const folder = await adapter.findOrCreateCompendiumFolder(pack, table.name);
        folderId = folder?.id ?? null;
    }

    const macroName = customName?.trim() ? customName.trim() : buildDefaultMacroName(table, result);
    const macroImg = result.img ? result.img : 'icons/svg/dice-target.svg';

    const macroData: Macro.CreateData = {
        name: macroName,
        type: 'script',
        scope: 'global',
        img: macroImg,
        command: buildDefaultMacroTemplate(table, result),
        folder: folderId,
        flags: {
            [MODULE_ID]: {
                createdForTableUuid: table.uuid ?? '',
                createdForResultId: result.id
            }
        }
    };

    const created = await adapter.createMacroInPack(pack, macroData);
    if (!created) {
        log.error(`Failed to create macro "${macroName}" in ${pack.collection}`);
        return null;
    }

    await setResultMacroUuid(result, created.uuid);
    log.info(`Created and linked RollTable macro "${created.name}" (${created.uuid})`);
    notify.info(
        format(
            'BET.notifications.macroCreated',
            { name: created.name, compendium: pack.title },
            `Created and linked macro "${created.name}" in ${pack.title}.`
        )
    );

    return created;
}

/**
 * Lists existing macros available for linking (world-generated compendium macros first,
 * then module BET - Action Macros compendium, then world macros).
 */
export async function listAvailableMacros(): Promise<MacroOptionItem[]> {
    const options: MacroOptionItem[] = [];
    const seenUuids = new Set<string>();

    const appendPackMacros = async (pack: CompendiumCollection<'Macro'> | null | undefined): Promise<void> => {
        if (!pack) return;
        const index = await pack.getIndex({ fields: ['name', 'folder'] });
        const entries = Array.from(index.values()).sort((a, b) =>
            String(a.name ?? '').localeCompare(String(b.name ?? ''))
        );
        for (const entry of entries) {
            const uuid = entry.uuid ?? pack.getUuid(entry._id);
            if (!uuid || seenUuids.has(uuid)) continue;
            seenUuids.add(uuid);
            options.push({
                uuid,
                name: String(entry.name ?? entry._id),
                source: pack.title
            });
        }
    };

    await appendPackMacros(getWorldCompendium());

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const actionMacrosPack = (game.packs as any)?.get(COMPENDIUMS.ACTION_MACROS_PACK) as CompendiumCollection<'Macro'> | undefined;
    await appendPackMacros(actionMacrosPack);

    const worldMacros = game.macros?.contents ?? [];
    const sortedWorldMacros = [...worldMacros].sort((a, b) =>
        String(a.name ?? '').localeCompare(String(b.name ?? ''))
    );
    for (const macro of sortedWorldMacros) {
        if (!macro.uuid || seenUuids.has(macro.uuid)) continue;
        seenUuids.add(macro.uuid);
        options.push({
            uuid: macro.uuid,
            name: macro.name,
            source: 'World Macros'
        });
    }

    return options;
}

/**
 * Attempts to resolve a linked macro's display name synchronously (from world macros or loaded compendium index)
 * for snappy UI badge rendering.
 */
export function resolveMacroNameSync(macroUuid: string): { exists: boolean; name: string } {
    if (!macroUuid) return { exists: false, name: '' };

    const syncDoc = adapter.fromUuidSync(macroUuid);
    if (syncDoc) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const name = String((syncDoc as any).name ?? '').trim();
        return { exists: true, name: name ? name : macroUuid };
    }

    return { exists: false, name: '' };
}
