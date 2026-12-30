import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { resetMockEnvironment, createMockElement, createMockFlaggedDoc } from '../setup.js';
import { adapter } from '../../src/adapter/index.js';
import { MODULE_ID } from '../../src/constants.js';
import { injectSettingsHeaders, registerModuleSettings } from '../../src/settings.js';
import { createMacroForResult } from '../../src/tables/world-compendium.js';
import { onRenderRollTableSheet } from '../../src/ui/roll-table-sheet.js';

function buildSettingsForm(settingKeys) {
    const root = createMockElement('div');
    const section = createMockElement('section');

    for (const key of settingKeys) {
        const fg = createMockElement('div');
        fg.className = 'form-group';
        fg.setAttribute('data-setting-id', `${MODULE_ID}.${key}`);

        const input = createMockElement('input');
        input.name = `${MODULE_ID}.${key}`;
        fg.appendChild(input);
        section.appendChild(fg);
    }

    root.appendChild(section);
    return { root, section };
}

describe('Module Settings Section Headers (World / User / Client)', () => {
    beforeEach(() => {
        resetMockEnvironment({ isGM: true });
        registerModuleSettings();
        adapter.init();
    });

    it('injects World, User, and Client section headers in order without duplicates', () => {
        const { root, section } = buildSettingsForm([
            'worldCompendiumName',
            'organizeByTableFolder',
            'maxStackDepth',
            'detectCycles',
            'showViewModeIndicators',
            'logVerbosity'
        ]);

        injectSettingsHeaders(root);

        const headers = root.querySelectorAll('.bet-settings-section-header');
        assert.equal(headers.length, 3);
        assert.equal(headers[0].dataset.scope, 'world');
        assert.equal(headers[1].dataset.scope, 'user');
        assert.equal(headers[2].dataset.scope, 'client');

        assert.equal(headers[0].children[1].textContent, 'World Settings');
        assert.equal(headers[1].children[1].textContent, 'User Settings');
        assert.equal(headers[2].children[1].textContent, 'Client Settings');

        // Verify order inside section container
        assert.equal(section.children[0], headers[0]);
        assert.equal(section.children[5], headers[1]);
        assert.equal(section.children[7], headers[2]);

        // Re-running does not duplicate headers
        injectSettingsHeaders(root);
        assert.equal(root.querySelectorAll('.bet-settings-section-header').length, 3);
    });

    it('reorders logVerbosity after user settings if rendered earlier', () => {
        const { root, section } = buildSettingsForm([
            'worldCompendiumName',
            'logVerbosity',
            'showViewModeIndicators'
        ]);

        injectSettingsHeaders(root);

        const childScopesAndSettings = section.children.map(
            (el) => el.dataset.scope ?? el.getAttribute('data-setting-id')
        );
        assert.deepEqual(childScopesAndSettings, [
            'world',
            `${MODULE_ID}.worldCompendiumName`,
            'user',
            `${MODULE_ID}.showViewModeIndicators`,
            'client',
            `${MODULE_ID}.logVerbosity`
        ]);
    });

    it('honors showViewModeIndicators user setting in RollTableSheet view mode', async () => {
        await game.settings.set(MODULE_ID, 'showViewModeIndicators', false);

        const rLinked = { id: 'r1', name: 'Linked', range: [1, 2], ...createMockFlaggedDoc() };
        const table = new RollTable({ id: 'tbl-v', name: 'View Setting Table', results: [rLinked] });
        await createMacroForResult(table, rLinked);

        const root = createMockElement('div');
        const tableEl = createMockElement('table');
        tableEl.setAttribute('data-results', '');
        const tbody = createMockElement('tbody');
        const tr = createMockElement('tr');
        tr.setAttribute('data-result-id', 'r1');
        const detailsTd = createMockElement('td');
        detailsTd.className = 'details';
        tr.appendChild(detailsTd);
        tbody.appendChild(tr);
        tableEl.appendChild(tbody);
        root.appendChild(tableEl);

        onRenderRollTableSheet({ document: table, isEditMode: false, mode: 'view' }, root);
        assert.equal(root.querySelectorAll('.bet-macro-view-indicator').length, 0);
    });
});
