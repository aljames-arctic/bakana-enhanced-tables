import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ClassicLevel } from 'classic-level';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(ROOT_DIR, 'compendium-macros', 'manifest.json');
const MODULE_ID = 'bakana-enhanced-tables';

/**
 * Builds a clean Foundry VTT LevelDB Macro compendium pack from source `.js` script files.
 *
 * @param {string} packDirName Directory name under `packs/`
 * @param {string} sourceSubDir Subdirectory under `compendium-macros/`
 * @param {Array<{ _id: string; name: string; file: string; img: string }>} entries Manifest entries
 */
async function buildMacroPack(packDirName, sourceSubDir, entries) {
    const packDir = path.join(ROOT_DIR, 'packs', packDirName);
    await fs.rm(packDir, { recursive: true, force: true });
    await fs.mkdir(packDir, { recursive: true });

    const db = new ClassicLevel(packDir, { keyEncoding: 'utf8', valueEncoding: 'utf8' });
    await db.open();

    const now = Date.now();
    try {
        for (let idx = 0; idx < entries.length; idx++) {
            const entry = entries[idx];
            const safeFileName = path.basename(entry.file);
            const scriptPath = path.join(ROOT_DIR, 'compendium-macros', sourceSubDir, safeFileName);
            const command = await fs.readFile(scriptPath, 'utf8');

            const macroDoc = {
                _id: entry._id,
                name: entry.name,
                type: 'script',
                author: 'bakana0000000000',
                img: entry.img,
                scope: 'global',
                command,
                folder: null,
                sort: idx * 100000,
                ownership: {
                    default: 0
                },
                flags: {
                    [MODULE_ID]: {
                        compendiumCategory: sourceSubDir,
                        sourceFile: safeFileName
                    }
                },
                _stats: {
                    compendiumSource: null,
                    duplicateSource: null,
                    coreVersion: '13.351',
                    systemId: 'dnd5e',
                    systemVersion: '4.0.0',
                    createdTime: now,
                    modifiedTime: now,
                    lastModifiedBy: 'bakana0000000000'
                }
            };

            await db.put(`!macros!${entry._id}`, JSON.stringify(macroDoc));
        }

        // Compact into clean .ldb SSTables so Foundry reads cleanly without needing log replay
        await db.compactRange('', '\xff');
    } finally {
        await db.close();
    }

    // Remove transient LevelDB lock/log files that should never be committed or packaged
    const files = await fs.readdir(packDir);
    for (const file of files) {
        if (file === 'LOCK' || file === 'LOG' || file === 'LOG.old') {
            await fs.rm(path.join(packDir, file), { force: true });
        }
    }

    console.log(`Built pack "packs/${packDirName}" with ${entries.length} macro(s).`);
}

async function main() {
    const rawManifest = await fs.readFile(MANIFEST_PATH, 'utf8');
    const manifest = JSON.parse(rawManifest);

    await buildMacroPack('world-scripts', 'world-scripts', manifest.worldScripts);
    await buildMacroPack('misc-scripts', 'misc-scripts', manifest.miscScripts);
}

main().catch((err) => {
    console.error('Failed to build compendium packs:', err);
    process.exitCode = 1;
});
