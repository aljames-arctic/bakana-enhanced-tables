import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { resetMockEnvironment, createMockCompendium, createMockFlaggedDoc } from '../setup.js';
import { adapter } from '../../src/adapter/index.js';
import { registerModuleSettings } from '../../src/settings.js';
import {
    createMacroForResult,
    ensureWorldCompendium,
    getWorldCompendium,
    listAvailableMacros
} from '../../src/tables/world-compendium.js';
import { getResultMacroUuid } from '../../src/tables/macro-runner.js';

describe('World-Generated Macro Compendium', () => {
    beforeEach(() => {
        resetMockEnvironment({ isGM: true });
        registerModuleSettings();
        adapter.init();
    });

    it('creates the world macro compendium on GM clients and reuses it thereafter', async () => {
        assert.equal(getWorldCompendium(), null);

        const created = await ensureWorldCompendium();
        assert.ok(created);
        assert.equal(created.collection, 'world.bakana-enhanced-tables-macros');

        const second = await ensureWorldCompendium();
        assert.equal(second, created);
    });

    it('groups BET - Table Macros into the Bakana\'s Enhanced Tables compendium folder without overriding custom folders', async () => {
        const betCompendiumFolder = {
            id: 'fld-bet-packs',
            name: "Bakana's Enhanced Tables",
            type: 'Compendium'
        };
        game.folders._add(betCompendiumFolder);
        createMockCompendium({
            name: 'world-scripts',
            label: 'BET - World Scripts',
            packageType: 'module',
            packageName: 'bakana-enhanced-tables',
            type: 'Macro',
            folder: betCompendiumFolder
        });

        const created = await ensureWorldCompendium();
        assert.ok(created);
        assert.equal(created.folder, betCompendiumFolder);

        // If a GM manually moves the pack into a custom folder, subsequent calls preserve it
        const customFolder = { id: 'fld-custom', name: 'My Custom Tables', type: 'Compendium' };
        await created.setFolder(customFolder);
        const reused = await ensureWorldCompendium();
        assert.equal(reused.folder, customFolder);
    });

    it('skips creating the world compendium on non-GM clients', async () => {
        resetMockEnvironment({ isGM: false });
        registerModuleSettings();
        adapter.init();

        const pack = await ensureWorldCompendium();
        assert.equal(pack, null);
    });

    it('creates a macro in the world compendium inside a table folder and links its UUID flag', async () => {
        const result = {
            id: 'res-fireball',
            name: 'Fireball Centered on Self',
            description: '<p>Cast fireball centered on yourself.</p>',
            img: 'icons/magic/fire/explosion-fireball-large-red.webp',
            range: [7, 8],
            ...createMockFlaggedDoc()
        };
        const table = new RollTable({ id: 'tbl-wms', name: 'Wild Magic Surge', results: [result] });

        const createdMacro = await createMacroForResult(table, result);
        assert.ok(createdMacro);
        assert.equal(createdMacro.name, '[7-8] Fireball Centered on Self');
        assert.ok(createdMacro.uuid.startsWith('Compendium.world.bakana-enhanced-tables-macros.Macro.'));
        assert.ok(createdMacro.command.includes('bet.caster'));
        assert.ok(createdMacro.folder);

        const pack = getWorldCompendium();
        assert.equal(pack.folders.contents.length, 1);
        assert.equal(pack.folders.contents[0].name, 'Wild Magic Surge');
        assert.equal(getResultMacroUuid(result), createdMacro.uuid);

        // Also add a BET - Action Macros entry and a world macro, verifying priority order
        const actionPack = createMockCompendium({
            name: 'action-macros',
            label: 'BET - Action Macros',
            packageType: 'module',
            packageName: 'bakana-enhanced-tables',
            type: 'Macro'
        });
        const actionMacro = await Macro.create(
            { name: 'Action Macro Example', type: 'script', command: '' },
            { pack: actionPack.collection }
        );
        await Macro.create({ name: 'World Utility Macro', type: 'script', command: '' });

        const options = await listAvailableMacros();
        assert.equal(options.length, 3);
        assert.equal(options[0].uuid, createdMacro.uuid);
        assert.equal(options[1].uuid, actionMacro.uuid);
        assert.equal(options[1].source, 'BET - Action Macros');
        assert.equal(options[2].name, 'World Utility Macro');
    });
});
