import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ClassicLevel } from 'classic-level';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(ROOT_DIR, 'compendium-macros', 'manifest.json');
const MODULE_ID = 'bakana-enhanced-tables';
const VALID_ID_REGEX = /^[a-zA-Z0-9]{16}$/;

function assertValidId(id, label) {
    if (!VALID_ID_REGEX.test(String(id ?? ''))) {
        throw new Error(`Invalid 16-char Foundry _id "${id}" for ${label}`);
    }
}

async function cleanTransientLevelDbFiles(packDir) {
    const files = await fs.readdir(packDir);
    for (const file of files) {
        if (file === 'LOCK' || file === 'LOG' || file === 'LOG.old') {
            await fs.rm(path.join(packDir, file), { force: true });
        }
    }
}

function buildStats(now) {
    return {
        compendiumSource: null,
        duplicateSource: null,
        coreVersion: '13.351',
        systemId: 'dnd5e',
        systemVersion: '5.2.4',
        createdTime: now,
        modifiedTime: now,
        lastModifiedBy: 'bakana0000000000'
    };
}

/**
 * Builds a clean Foundry VTT LevelDB Macro compendium pack from source `.js` script files,
 * including any configured Compendium Folders (`!folders!<_id>`).
 *
 * @param {string} packDirName Directory name under `packs/`
 * @param {string} sourceSubDir Subdirectory under `compendium-macros/`
 * @param {Array<{ _id: string; name: string; file: string; img: string; folder?: string | null }>} entries Manifest macro entries
 * @param {Array<{ _id: string; name: string; color?: string | null; sorting?: string; folder?: string | null }>} [folders=[]] Manifest folder entries
 */
async function buildMacroPack(packDirName, sourceSubDir, entries, folders = []) {
    const packDir = path.join(ROOT_DIR, 'packs', packDirName);
    await fs.rm(packDir, { recursive: true, force: true });
    await fs.mkdir(packDir, { recursive: true });

    const db = new ClassicLevel(packDir, { keyEncoding: 'utf8', valueEncoding: 'utf8' });
    await db.open();

    const now = Date.now();
    const baseDir = path.resolve(ROOT_DIR, 'compendium-macros', sourceSubDir);

    try {
        for (let idx = 0; idx < folders.length; idx++) {
            const folder = folders[idx];
            assertValidId(folder._id, `folder "${folder.name}"`);
            const folderDoc = {
                _id: folder._id,
                name: folder.name,
                type: 'Macro',
                description: '',
                folder: folder.folder ?? null,
                sorting: folder.sorting ?? 'a',
                sort: idx * 100000,
                color: folder.color ?? null,
                flags: {},
                _stats: buildStats(now)
            };
            await db.put(`!folders!${folder._id}`, JSON.stringify(folderDoc));
        }

        for (let idx = 0; idx < entries.length; idx++) {
            const entry = entries[idx];
            assertValidId(entry._id, `macro "${entry.name}"`);

            // Resolve relative script path safely within baseDir (supports subfolders like wild-magic-surge/)
            const resolvedPath = path.resolve(baseDir, entry.file);
            if (!resolvedPath.startsWith(baseDir + path.sep)) {
                throw new Error(`Script path "${entry.file}" escapes pack source directory`);
            }

            const command = await fs.readFile(resolvedPath, 'utf8');

            const macroDoc = {
                _id: entry._id,
                name: entry.name,
                type: 'script',
                author: 'bakana0000000000',
                img: entry.img,
                scope: 'global',
                command,
                folder: entry.folder ?? null,
                sort: idx * 100000,
                ownership: {
                    default: 0
                },
                flags: {
                    [MODULE_ID]: {
                        compendiumCategory: sourceSubDir,
                        sourceFile: entry.file
                    }
                },
                _stats: buildStats(now)
            };

            await db.put(`!macros!${entry._id}`, JSON.stringify(macroDoc));
        }

        await db.compactRange('', '\xff');
    } finally {
        await db.close();
    }

    await cleanTransientLevelDbFiles(packDir);
    console.log(`Built pack "packs/${packDirName}" with ${entries.length} macro(s) and ${folders.length} folder(s).`);
}

/**
 * Builds a clean Foundry VTT LevelDB RollTable compendium pack from source `.json` files.
 *
 * @param {string} packDirName Directory name under `packs/`
 * @param {Array<{ file: string }>} entries Manifest table entries
 */
async function buildRollTablePack(packDirName, entries) {
    const packDir = path.join(ROOT_DIR, 'packs', packDirName);
    await fs.rm(packDir, { recursive: true, force: true });
    await fs.mkdir(packDir, { recursive: true });

    const db = new ClassicLevel(packDir, { keyEncoding: 'utf8', valueEncoding: 'utf8' });
    await db.open();

    const now = Date.now();
    const baseDir = path.resolve(ROOT_DIR, 'compendium-tables');

    try {
        for (let idx = 0; idx < entries.length; idx++) {
            const entry = entries[idx];
            const safeFileName = path.basename(entry.file);
            const tablePath = path.join(baseDir, safeFileName);
            const rawTable = JSON.parse(await fs.readFile(tablePath, 'utf8'));
            assertValidId(rawTable._id, `table "${rawTable.name}"`);

            const results = Array.isArray(rawTable.results) ? rawTable.results : [];
            const resultIds = [];

            for (const result of results) {
                assertValidId(result._id, `result in table "${rawTable.name}"`);
                resultIds.push(result._id);
                const normalizedResult = {
                    _id: result._id,
                    type: result.type ?? 'text',
                    name: result.name ?? '',
                    img: result.img ?? 'icons/svg/d20-grey.svg',
                    description: result.description ?? '',
                    documentUuid: result.documentUuid ?? null,
                    weight: result.weight ?? 1,
                    range: result.range,
                    drawn: Boolean(result.drawn),
                    flags: result.flags ?? {},
                    _stats: buildStats(now)
                };
                await db.put(
                    `!tables.results!${rawTable._id}.${result._id}`,
                    JSON.stringify(normalizedResult)
                );
            }

            const tableDoc = {
                _id: rawTable._id,
                name: rawTable.name,
                img: rawTable.img ?? 'icons/svg/d20-grey.svg',
                description: rawTable.description ?? '',
                results: resultIds,
                formula: rawTable.formula ?? '1d100',
                replacement: rawTable.replacement ?? true,
                displayRoll: rawTable.displayRoll ?? true,
                folder: rawTable.folder ?? null,
                sort: rawTable.sort ?? idx * 100000,
                ownership: rawTable.ownership ?? { default: 2 },
                flags: rawTable.flags ?? {},
                _stats: buildStats(now)
            };
            await db.put(`!tables!${rawTable._id}`, JSON.stringify(tableDoc));
        }

        await db.compactRange('', '\xff');
    } finally {
        await db.close();
    }

    await cleanTransientLevelDbFiles(packDir);
    console.log(`Built pack "packs/${packDirName}" with ${entries.length} table(s).`);
}

/**
 * Builds a clean Foundry VTT LevelDB Actor compendium pack from source `.json` files,
 * including Compendium Folders (`!folders!<_id>`), embedded Items (`!actors.items!<actorId>.<itemId>`),
 * and embedded ActiveEffects (`!actors.effects!<actorId>.<effectId>`).
 *
 * @param {string} packDirName Directory name under `packs/`
 * @param {Array<{ file: string; folder?: string | null }>} entries Manifest actor entries
 * @param {Array<{ _id: string; name: string; color?: string | null; sorting?: string; folder?: string | null }>} [folders=[]] Manifest folder entries
 */
async function buildActorPack(packDirName, entries, folders = []) {
    const packDir = path.join(ROOT_DIR, 'packs', packDirName);
    await fs.rm(packDir, { recursive: true, force: true });
    await fs.mkdir(packDir, { recursive: true });

    const db = new ClassicLevel(packDir, { keyEncoding: 'utf8', valueEncoding: 'utf8' });
    await db.open();

    const now = Date.now();
    const baseDir = path.resolve(ROOT_DIR, 'compendium-actors');

    try {
        for (let idx = 0; idx < folders.length; idx++) {
            const folder = folders[idx];
            assertValidId(folder._id, `actor folder "${folder.name}"`);
            const folderDoc = {
                _id: folder._id,
                name: folder.name,
                type: 'Actor',
                description: '',
                folder: folder.folder ?? null,
                sorting: folder.sorting ?? 'a',
                sort: idx * 100000,
                color: folder.color ?? null,
                flags: {},
                _stats: buildStats(now)
            };
            await db.put(`!folders!${folder._id}`, JSON.stringify(folderDoc));
        }

        for (let idx = 0; idx < entries.length; idx++) {
            const entry = entries[idx];
            const resolvedPath = path.resolve(baseDir, entry.file);
            if (!resolvedPath.startsWith(baseDir + path.sep)) {
                throw new Error(`Actor path "${entry.file}" escapes pack source directory`);
            }

            const rawActor = JSON.parse(await fs.readFile(resolvedPath, 'utf8'));
            assertValidId(rawActor._id, `actor "${rawActor.name}"`);

            const items = Array.isArray(rawActor.items) ? rawActor.items : [];
            const itemIds = [];

            for (let itemIdx = 0; itemIdx < items.length; itemIdx++) {
                const rawItem = items[itemIdx];
                assertValidId(rawItem._id, `item "${rawItem.name}" on actor "${rawActor.name}"`);
                itemIds.push(rawItem._id);

                const activities = rawItem.system?.activities ?? {};
                for (const [actKey, actData] of Object.entries(activities)) {
                    assertValidId(actKey, `activity key on item "${rawItem.name}" (${rawActor.name})`);
                    assertValidId(actData?._id, `activity _id on item "${rawItem.name}" (${rawActor.name})`);
                }

                const normalizedItem = {
                    _id: rawItem._id,
                    name: rawItem.name,
                    type: rawItem.type,
                    img: rawItem.img ?? 'icons/svg/item-bag.svg',
                    system: rawItem.system ?? {},
                    effects: [],
                    folder: null,
                    sort: rawItem.sort ?? itemIdx * 100000,
                    ownership: rawItem.ownership ?? { default: 0 },
                    flags: rawItem.flags ?? {},
                    _stats: buildStats(now)
                };
                await db.put(
                    `!actors.items!${rawActor._id}.${rawItem._id}`,
                    JSON.stringify(normalizedItem)
                );
            }

            const effects = Array.isArray(rawActor.effects) ? rawActor.effects : [];
            const effectIds = [];

            for (const rawEffect of effects) {
                assertValidId(rawEffect._id, `effect "${rawEffect.name}" on actor "${rawActor.name}"`);
                effectIds.push(rawEffect._id);
                await db.put(
                    `!actors.effects!${rawActor._id}.${rawEffect._id}`,
                    JSON.stringify({
                        ...rawEffect,
                        _stats: buildStats(now)
                    })
                );
            }

            const actorDoc = {
                _id: rawActor._id,
                name: rawActor.name,
                type: rawActor.type ?? 'npc',
                img: rawActor.img ?? 'icons/svg/mystery-man.svg',
                system: rawActor.system ?? {},
                prototypeToken: rawActor.prototypeToken ?? {
                    name: rawActor.name,
                    width: 1,
                    height: 1
                },
                items: itemIds,
                effects: effectIds,
                folder: entry.folder ?? rawActor.folder ?? null,
                sort: rawActor.sort ?? idx * 100000,
                ownership: rawActor.ownership ?? { default: 0 },
                flags: rawActor.flags ?? {},
                _stats: buildStats(now)
            };

            await db.put(`!actors!${rawActor._id}`, JSON.stringify(actorDoc));
        }

        await db.compactRange('', '\xff');
    } finally {
        await db.close();
    }

    await cleanTransientLevelDbFiles(packDir);
    console.log(`Built pack "packs/${packDirName}" with ${entries.length} actor(s) and ${folders.length} folder(s).`);
}

async function main() {
    const rawManifest = await fs.readFile(MANIFEST_PATH, 'utf8');
    const manifest = JSON.parse(rawManifest);

    await buildMacroPack('world-scripts', 'world-scripts', manifest.worldScripts ?? []);
    await buildMacroPack(
        'misc-scripts',
        'misc-scripts',
        manifest.miscScripts ?? [],
        manifest.miscScriptFolders ?? []
    );
    await buildMacroPack(
        'action-macros',
        'action-macros',
        manifest.actionMacros ?? [],
        manifest.actionMacroFolders ?? []
    );
    await buildRollTablePack('tables', manifest.tables ?? []);
    await buildActorPack('actors', manifest.actors ?? [], manifest.actorFolders ?? []);
}

main().catch((err) => {
    console.error('Failed to build compendium packs:', err);
    process.exitCode = 1;
});
