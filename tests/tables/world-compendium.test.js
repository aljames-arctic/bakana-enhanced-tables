import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { resetMockEnvironment, createMockFlaggedDoc } from '../setup.js';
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

        // Also add a world macro and verify listAvailableMacros prioritizes compendium macros
        await Macro.create({ name: 'World Utility Macro', type: 'script', command: '' });
        const options = await listAvailableMacros();
        assert.equal(options.length, 2);
        assert.equal(options[0].uuid, createdMacro.uuid);
        assert.equal(options[1].name, 'World Utility Macro');
    });
});
