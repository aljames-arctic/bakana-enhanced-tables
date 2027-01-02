import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ClassicLevel } from 'classic-level';
import { resetMockEnvironment, createMockElement, createMockFlaggedDoc } from '../setup.js';
import { adapter } from '../../src/adapter/index.js';
import { registerModuleSettings } from '../../src/settings.js';
import { setResultMacroUuid } from '../../src/tables/macro-runner.js';
import { createMacroForResult } from '../../src/tables/world-compendium.js';
import { onRenderRollTableSheet, onRenderTableResultConfig, openMacroManagerDialog } from '../../src/ui/roll-table-sheet.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

function buildMockSheetDom(resultIds) {
    const root = createMockElement('div');
    const tableEl = createMockElement('table');
    tableEl.setAttribute('data-results', '');
    const tbody = createMockElement('tbody');

    for (const id of resultIds) {
        const tr = createMockElement('tr');
        tr.setAttribute('data-result-id', id);

        const rangeTd = createMockElement('td');
        rangeTd.textContent = '1-2';
        tr.appendChild(rangeTd);

        const detailsTd = createMockElement('td');
        detailsTd.className = 'details';
        detailsTd.textContent = `Entry ${id}`;
        tr.appendChild(detailsTd);

        const controlsTd = createMockElement('td');
        controlsTd.className = 'controls';
        const editBtn = createMockElement('button');
        editBtn.setAttribute('data-action', 'openResultSheet');
        controlsTd.appendChild(editBtn);
        tr.appendChild(controlsTd);

        tbody.appendChild(tr);
    }

    tableEl.appendChild(tbody);
    root.appendChild(tableEl);
    return root;
}

describe('RollTableSheet & TableResultConfig UI Integration', () => {
    beforeEach(() => {
        resetMockEnvironment({ isGM: true });
        registerModuleSettings();
        adapter.init();
    });

    it('injects macro buttons into every row in Edit mode with correct unlinked, linked, and missing states', async () => {
        const rUnlinked = { id: 'r1', name: 'Unlinked Entry', range: [1, 2], ...createMockFlaggedDoc() };
        const rLinked = { id: 'r2', name: 'Linked Entry', range: [3, 4], ...createMockFlaggedDoc() };
        const rMissing = { id: 'r3', name: 'Missing Macro Entry', range: [5, 6], ...createMockFlaggedDoc() };
        const table = new RollTable({ id: 'tbl-ui', name: 'UI Test Table', results: [rUnlinked, rLinked, rMissing] });

        await createMacroForResult(table, rLinked);
        await setResultMacroUuid(rMissing, 'Compendium.world.bakana-enhanced-tables-macros.Macro.deleted123');

        const element = buildMockSheetDom(['r1', 'r2', 'r3']);
        const app = { document: table, isEditMode: true, mode: 'edit' };

        onRenderRollTableSheet(app, element);

        const buttons = element.querySelectorAll('.bet-macro-btn');
        assert.equal(buttons.length, 3);

        // r1: unlinked
        assert.equal(buttons[0].classList.contains('bet-macro-linked'), false);
        assert.equal(buttons[0].classList.contains('bet-macro-missing'), false);

        // r2: linked & found
        assert.equal(buttons[1].classList.contains('bet-macro-linked'), true);

        // r3: linked but missing
        assert.equal(buttons[2].classList.contains('bet-macro-missing'), true);

        // Re-rendering does not duplicate buttons
        onRenderRollTableSheet(app, element);
        assert.equal(element.querySelectorAll('.bet-macro-btn').length, 3);
    });

    it('shows subtle macro indicator pill only for linked entries in View mode and hides edit buttons for non-GMs', async () => {
        const rUnlinked = { id: 'r1', name: 'Plain', range: [1, 2], ...createMockFlaggedDoc() };
        const rLinked = { id: 'r2', name: 'Has Macro', range: [3, 4], ...createMockFlaggedDoc() };
        const table = new RollTable({ id: 'tbl-view', name: 'View Table', results: [rUnlinked, rLinked] });
        await createMacroForResult(table, rLinked);

        const element = buildMockSheetDom(['r1', 'r2']);
        const viewApp = { document: table, isEditMode: false, mode: 'view' };

        onRenderRollTableSheet(viewApp, element);
        assert.equal(element.querySelectorAll('.bet-macro-btn').length, 0);
        assert.equal(element.querySelectorAll('.bet-macro-view-indicator').length, 1);

        // Non-GM in edit mode gets no edit button
        game.user = game.users.get('user-player');
        const playerElement = buildMockSheetDom(['r1', 'r2']);
        onRenderRollTableSheet({ document: table, isEditMode: true, mode: 'edit' }, playerElement);
        assert.equal(playerElement.querySelectorAll('.bet-macro-btn').length, 0);
    });

    it('injects streamlined macro display and Unlink control into TableResultConfig for GM users', async () => {
        const rLinked = { id: 'r2', name: 'Linked Entry', range: [3, 4], ...createMockFlaggedDoc() };
        const table = new RollTable({ id: 'tbl-cfg', name: 'Cfg Table', results: [rLinked] });
        await createMacroForResult(table, rLinked);

        const root = createMockElement('div');
        const form = createMockElement('form');
        const footer = createMockElement('footer');
        form.appendChild(footer);
        root.appendChild(form);

        onRenderTableResultConfig({ document: rLinked, render: () => {} }, root);

        const group = root.querySelector('.bet-result-config-group');
        assert.ok(group);
        const btns = group.querySelectorAll('.bet-result-config-btn');
        assert.equal(btns.length, 1); // Unlink only (no redundant Configure/Edit buttons)
    });

    it('passes an attribute-less root DIV to DialogV2.wait and omits redundant Open Macro Editor button', async () => {
        const rEntry = { id: 'r1', name: 'Wild Surge', range: [1, 2], ...createMockFlaggedDoc() };
        const table = new RollTable({ id: 'tbl-dlg', name: 'Dialog Table', results: [rEntry] });
        await createMacroForResult(table, rEntry);

        let capturedConfig = null;
        globalThis.__mockDialogHandler = (cfg) => {
            capturedConfig = cfg;
            return null;
        };

        try {
            await openMacroManagerDialog(table, rEntry);
        } finally {
            delete globalThis.__mockDialogHandler;
        }

        assert.ok(capturedConfig);
        assert.equal(capturedConfig.content.tagName, 'DIV');
        assert.equal(capturedConfig.content.attributes.length, 0);
        assert.equal(capturedConfig.content.children.length, 1);
        assert.equal(capturedConfig.content.children[0].classList.contains('bet-macro-dialog-body'), true);
        const actions = capturedConfig.buttons.map((b) => b.action);
        assert.deepEqual(actions, ['create', 'link', 'unlink', 'cancel']);
    });

    it('compiles separate world-scripts and misc-scripts LevelDB packs with paired Faerzress macro names', async () => {
        const readPackEntries = async (packDir) => {
            const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'bet-pack-test-'));
            try {
                await fs.cp(packDir, tmpDir, { recursive: true });
                const db = new ClassicLevel(tmpDir, { keyEncoding: 'utf8', valueEncoding: 'utf8' });
                await db.open();
                const docs = [];
                try {
                    for await (const [key, value] of db.iterator()) {
                        docs.push({ key, doc: JSON.parse(value) });
                    }
                } finally {
                    await db.close();
                }
                return docs;
            } finally {
                await fs.rm(tmpDir, { recursive: true, force: true });
            }
        };

        const worldEntries = await readPackEntries(path.join(ROOT_DIR, 'packs', 'world-scripts'));
        const miscEntries = await readPackEntries(path.join(ROOT_DIR, 'packs', 'misc-scripts'));
        const actionEntries = await readPackEntries(path.join(ROOT_DIR, 'packs', 'action-macros'));
        const tableEntries = await readPackEntries(path.join(ROOT_DIR, 'packs', 'tables'));
        const actorEntries = await readPackEntries(path.join(ROOT_DIR, 'packs', 'actors'));

        assert.equal(worldEntries.length, 1);
        assert.equal(worldEntries[0].key, '!macros!BETWldFaerzSurge');
        assert.equal(worldEntries[0].doc.name, '[Faerzress] Wild Magic Surge (World Script)');
        assert.ok(worldEntries[0].doc.command.includes('isRunningTableMacro'));
        assert.ok(worldEntries[0].doc.command.includes('faerzressThreshold'));

        const validationFolder = miscEntries.find((e) => e.key === '!folders!BETFldValScrp000');
        assert.ok(validationFolder);
        assert.equal(validationFolder.doc.name, 'Validation Scripts');
        assert.equal(validationFolder.doc.type, 'Macro');

        const miscMacros = miscEntries.filter((e) => e.key.startsWith('!macros!'));
        assert.equal(miscMacros.length, 3);
        const thresholdMacro = miscMacros.find((e) => e.doc._id === 'BETMscFaerzThres');
        assert.ok(thresholdMacro);
        assert.equal(thresholdMacro.doc.name, '[Faerzress] Wild Magic Surge - Threshold Adjuster');
        assert.ok(thresholdMacro.doc.command.includes('faerzressThreshold'));
        assert.ok(thresholdMacro.doc.command.includes('DialogV2.wait'));

        const walkthroughMacro = miscMacros.find((e) => e.doc._id === 'BETMscValWalk000');
        assert.ok(walkthroughMacro);
        assert.equal(walkthroughMacro.doc.name, '[Enhanced Tables] Validate Table Effects Walkthrough');
        assert.equal(walkthroughMacro.doc.folder, 'BETFldValScrp000');
        assert.ok(walkthroughMacro.doc.command.includes('DialogV2.wait'));
        assert.ok(walkthroughMacro.doc.command.includes('bet.rollTable'));

        const moduleManifest = JSON.parse(await fs.readFile(path.join(ROOT_DIR, 'module.json'), 'utf8'));
        assert.ok(Array.isArray(moduleManifest.packFolders));
        const betPackFolder = moduleManifest.packFolders.find((f) => f.name === "Bakana's Enhanced Tables");
        assert.ok(betPackFolder);
        assert.deepEqual(
            [...betPackFolder.packs].sort(),
            ['action-macros', 'actors', 'misc-scripts', 'tables', 'world-scripts']
        );

        const actorFolder = actorEntries.find((e) => e.key === '!folders!BETFldWmsAct0000');
        assert.ok(actorFolder);
        assert.equal(actorFolder.doc.name, 'Wild Magic Surge');
        assert.equal(actorFolder.doc.type, 'Actor');

        const actors = actorEntries.filter((e) => e.key.startsWith('!actors!'));
        const actorItems = actorEntries.filter((e) => e.key.startsWith('!actors.items!'));
        assert.equal(actors.length, 6);

        const actorMap = new Map(actors.map((e) => [e.doc._id, e.doc]));
        const actorItemKeySet = new Set(actorItems.map((e) => e.key));
        assert.deepEqual(
            actors.map((e) => e.doc.name).sort(),
            ['Flumph', 'Goat', 'Modron Duodrone', 'Modron Monodrone', 'Potted Plant', 'Unicorn']
        );
        for (const actorEntry of actors) {
            assert.equal(actorEntry.doc.type, 'npc');
            assert.equal(actorEntry.doc.folder, 'BETFldWmsAct0000');
            assert.ok(actorEntry.doc.items.length > 0, `Actor ${actorEntry.doc.name} has no items`);
            for (const itemId of actorEntry.doc.items) {
                assert.ok(
                    actorItemKeySet.has(`!actors.items!${actorEntry.doc._id}.${itemId}`),
                    `Missing embedded item ${itemId} for actor ${actorEntry.doc.name}`
                );
            }
        }

        const actionFolder = actionEntries.find((e) => e.key === '!folders!BETFldWildMagic0');
        assert.ok(actionFolder);
        assert.equal(actionFolder.doc.name, 'Wild Magic Surge');
        assert.equal(actionFolder.doc.type, 'Macro');
        assert.equal(actionFolder.doc.folder, null);

        const callbacksFolder = actionEntries.find((e) => e.key === '!folders!BETFldWmsCb00000');
        assert.ok(callbacksFolder);
        assert.equal(callbacksFolder.doc.name, 'Effect Callbacks');
        assert.equal(callbacksFolder.doc.type, 'Macro');
        assert.equal(callbacksFolder.doc.folder, 'BETFldWildMagic0');

        const actionMacros = actionEntries.filter((e) => e.key.startsWith('!macros!'));
        assert.equal(actionMacros.length, 34);
        const primaryMacros = actionMacros.filter((e) => e.doc.folder === 'BETFldWildMagic0');
        const callbackMacros = actionMacros.filter((e) => e.doc.folder === 'BETFldWmsCb00000');
        assert.equal(primaryMacros.length, 25);
        assert.equal(callbackMacros.length, 9);

        const actionMacroMap = new Map(actionMacros.map((e) => [e.doc._id, e.doc]));
        const tableMap = new Map(
            tableEntries.filter((e) => e.key.startsWith('!tables!')).map((e) => [e.doc._id, e.doc])
        );

        const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
        const actionUuidPattern = /Compendium\.bakana-enhanced-tables\.action-macros\.Macro\.([A-Za-z0-9]+)/g;
        const tableUuidPattern = /Compendium\.bakana-enhanced-tables\.tables\.RollTable\.([A-Za-z0-9]+)/g;
        const actorUuidPattern = /Compendium\.bakana-enhanced-tables\.actors\.Actor\.([A-Za-z0-9]+)/g;
        const actorIdPattern = /actorId:\s*"([A-Za-z0-9]{16})"/g;

        const verifyMacroReferences = (macroEntry, scopeArgs) => {
            assert.doesNotThrow(
                () => new AsyncFunction(...scopeArgs, macroEntry.doc.command),
                `Syntax error in macro ${macroEntry.doc.name}`
            );
            for (const match of macroEntry.doc.command.matchAll(actionUuidPattern)) {
                assert.ok(
                    actionMacroMap.has(match[1]),
                    `Macro ${macroEntry.doc.name} references missing action macro ID ${match[1]}`
                );
            }
            for (const match of macroEntry.doc.command.matchAll(tableUuidPattern)) {
                assert.ok(
                    tableMap.has(match[1]),
                    `Macro ${macroEntry.doc.name} references missing RollTable ID ${match[1]}`
                );
            }
            for (const match of macroEntry.doc.command.matchAll(actorUuidPattern)) {
                assert.ok(
                    actorMap.has(match[1]),
                    `Macro ${macroEntry.doc.name} references missing Actor ID ${match[1]}`
                );
            }
            for (const match of macroEntry.doc.command.matchAll(actorIdPattern)) {
                assert.ok(
                    actorMap.has(match[1]),
                    `Macro ${macroEntry.doc.name} references missing Actor ID ${match[1]}`
                );
            }
        };

        for (const macroEntry of primaryMacros) {
            verifyMacroReferences(macroEntry, ['token', 'actor', 'speaker', 'bet', 'args']);
            // Enforce Foundry v14 ActiveEffects V2 (no legacy CONST.ACTIVE_EFFECT_MODES)
            assert.equal(
                macroEntry.doc.command.includes('ACTIVE_EFFECT_MODES'),
                false,
                `Macro ${macroEntry.doc.name} still uses legacy v13 CONST.ACTIVE_EFFECT_MODES`
            );
        }
        for (const macroEntry of callbackMacros) {
            // Verify every callback compiles cleanly under both MidiQOL's executeMacroWithScope and DAE's daeMacro scopes
            verifyMacroReferences(macroEntry, [
                'workflow',
                'rolledActivity',
                'macroActivity',
                'item',
                'rolledItem',
                'macroItem',
                'args',
                'options',
                'actor',
                'token',
                'midiData'
            ]);
            verifyMacroReferences(macroEntry, ['speaker', 'actor', 'token', 'character', 'item', 'args', 'scope']);
            assert.equal(
                macroEntry.doc.command.includes('ACTIVE_EFFECT_MODES'),
                false,
                `Callback macro ${macroEntry.doc.name} still uses legacy v13 CONST.ACTIVE_EFFECT_MODES`
            );
        }
        for (const macroEntry of [...worldEntries, ...miscMacros]) {
            verifyMacroReferences(macroEntry, ['speaker', 'actor', 'token', 'character', 'scope']);
        }

        const wmsTable = tableEntries.find((e) => e.key === '!tables!BETTblWildMagic0');
        assert.ok(wmsTable);
        assert.equal(wmsTable.doc.name, 'Wild Magic Surge');
        assert.equal(wmsTable.doc.formula, '1d100');
        assert.equal(wmsTable.doc.results.length, 25);

        const wmsResults = tableEntries
            .filter((e) => e.key.startsWith('!tables.results!BETTblWildMagic0.'))
            .sort((a, b) => a.doc.range[0] - b.doc.range[0]);
        assert.equal(wmsResults.length, 25);

        let expectedStart = 1;
        for (const resEntry of wmsResults) {
            const [low, high] = resEntry.doc.range;
            assert.equal(low, expectedStart);
            assert.equal(high, expectedStart + 3);
            expectedStart = high + 1;

            const linkedUuid = resEntry.doc.flags?.['bakana-enhanced-tables']?.macroUuid ?? '';
            assert.ok(linkedUuid.startsWith('Compendium.bakana-enhanced-tables.action-macros.Macro.'));
            const linkedId = linkedUuid.split('.').pop();
            assert.ok(actionMacroMap.has(linkedId), `Missing linked action macro ${linkedId}`);
            assert.equal(actionMacroMap.get(linkedId).folder, 'BETFldWildMagic0');
        }
        assert.equal(expectedStart, 101);
    });
});
