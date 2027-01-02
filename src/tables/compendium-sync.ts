import { COMPENDIUMS, MODULE_ID } from '../constants.js';
import { log } from '../lib/logger.js';

interface CompendiumScriptManifestEntry {
    _id: string;
    name: string;
    file: string;
    img: string;
}

interface CompendiumScriptManifest {
    worldScripts: CompendiumScriptManifestEntry[];
    miscScripts: CompendiumScriptManifestEntry[];
    actionMacros?: CompendiumScriptManifestEntry[];
}

async function loadManifest(modulePath: string): Promise<CompendiumScriptManifest | null> {
    const manifestUrl = `${modulePath}/compendium-macros/manifest.json`;
    const response = await fetch(manifestUrl);
    if (!response.ok) {
        log.warn(`Failed to fetch compendium manifest from ${manifestUrl} (status: ${response.status})`);
        return null;
    }
    return response.json() as Promise<CompendiumScriptManifest>;
}

async function syncPackEntries(
    packName: string,
    subDir: string,
    entries: CompendiumScriptManifestEntry[]
): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pack = (game.packs as any)?.get(packName) as CompendiumCollection<'Macro'> | undefined;
    if (!pack) {
        log.error(`Module macro compendium "${packName}" not found.`);
        return;
    }

    const modulePath = `modules/${MODULE_ID}`;
    const wasLocked = Boolean(pack.locked);
    if (wasLocked) {
        await pack.configure({ locked: false });
    }

    try {
        const existingIndex = await pack.getIndex({ fields: ['name', 'flags'] });

        for (const entry of entries) {
            const fileUrl = `${modulePath}/compendium-macros/${subDir}/${entry.file}`;
            const response = await fetch(fileUrl);
            if (!response.ok) {
                log.warn(`Failed to fetch script content from ${fileUrl} (status: ${response.status})`);
                continue;
            }

            const commandContent = await response.text();
            const existing = Array.from(existingIndex.values()).find(
                (idx) => idx._id === entry._id || idx.name === entry.name
            );

            const flags = {
                [MODULE_ID]: {
                    compendiumCategory: subDir,
                    sourceFile: entry.file
                }
            };

            if (existing) {
                const doc = await pack.getDocument(existing._id);
                if (doc) {
                    await doc.update({
                        name: entry.name,
                        command: commandContent,
                        img: entry.img,
                        flags
                    });
                    log.debug(`Updated compendium macro "${entry.name}" in "${packName}"`);
                }
            } else {
                await Macro.create(
                    {
                        _id: entry._id,
                        name: entry.name,
                        type: 'script',
                        scope: 'global',
                        command: commandContent,
                        img: entry.img,
                        flags
                    },
                    { pack: pack.collection, keepId: true }
                );
                log.debug(`Created compendium macro "${entry.name}" in "${packName}"`);
            }
        }

        log.info(`Compendium sync complete for "${packName}"`);
    } catch (err) {
        log.error(`Unexpected failure syncing compendium "${packName}"`, err);
    } finally {
        if (wasLocked) {
            await pack.configure({ locked: true });
        }
    }
}

export async function syncWorldScriptsPack(): Promise<void> {
    const manifest = await loadManifest(`modules/${MODULE_ID}`);
    if (!manifest) return;
    await syncPackEntries(COMPENDIUMS.WORLD_SCRIPTS_PACK, 'world-scripts', manifest.worldScripts);
}

export async function syncMiscScriptsPack(): Promise<void> {
    const manifest = await loadManifest(`modules/${MODULE_ID}`);
    if (!manifest) return;
    await syncPackEntries(COMPENDIUMS.MISC_SCRIPTS_PACK, 'misc-scripts', manifest.miscScripts);
}

export async function syncActionMacrosPack(): Promise<void> {
    const manifest = await loadManifest(`modules/${MODULE_ID}`);
    if (!manifest) return;
    await syncPackEntries(COMPENDIUMS.ACTION_MACROS_PACK, 'action-macros', manifest.actionMacros ?? []);
}

export async function syncModulePacks(): Promise<void> {
    await syncWorldScriptsPack();
    await syncMiscScriptsPack();
    await syncActionMacrosPack();
}

export const compendiumSync = {
    syncModulePacks,
    syncWorldScriptsPack,
    syncMiscScriptsPack,
    syncActionMacrosPack
};
