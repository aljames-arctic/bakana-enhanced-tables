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

        assert.equal(worldEntries.length, 1);
        assert.equal(worldEntries[0].key, '!macros!BETWldFaerzSurge');
        assert.equal(worldEntries[0].doc.name, '[Faerzress] Wild Magic Surge (World Script)');
        assert.ok(worldEntries[0].doc.command.includes('isRunningTableMacro'));
        assert.ok(worldEntries[0].doc.command.includes('faerzressThreshold'));

        assert.equal(miscEntries.length, 2);
        const thresholdMacro = miscEntries.find((e) => e.doc._id === 'BETMscFaerzThres');
        assert.ok(thresholdMacro);
        assert.equal(thresholdMacro.doc.name, '[Faerzress] Wild Magic Surge - Threshold Adjuster');
        assert.ok(thresholdMacro.doc.command.includes('faerzressThreshold'));
        assert.ok(thresholdMacro.doc.command.includes('DialogV2.wait'));

        assert.ok(Array.isArray(actionEntries));
        assert.ok(Array.isArray(tableEntries));
    });
});
