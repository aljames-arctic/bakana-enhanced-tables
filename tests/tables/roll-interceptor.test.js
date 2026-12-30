import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { resetMockEnvironment, createMockFlaggedDoc, registerMockUuid } from '../setup.js';
import { adapter } from '../../src/adapter/index.js';
import { registerModuleSettings } from '../../src/settings.js';
import { executionStack } from '../../src/tables/execution-stack.js';
import { registerMacroRunnerSockets } from '../../src/tables/macro-runner.js';
import {
    installRollTableInterceptor,
    rollTable,
    uninstallRollTableInterceptor
} from '../../src/tables/roll-interceptor.js';
import { createMacroForResult } from '../../src/tables/world-compendium.js';

describe('RollTable Interceptor & Faerzress Surge Workflow', () => {
    beforeEach(() => {
        resetMockEnvironment({ isGM: true });
        registerModuleSettings();
        adapter.init();
        adapter.socketlib.reset();
        executionStack.clear();
        registerMacroRunnerSockets();
        adapter.socketlib.register();
        installRollTableInterceptor();
    });

    afterEach(() => {
        uninstallRollTableInterceptor();
    });

    it('runs entry macro on table.draw() even when displayChat is false', async () => {
        const result = { id: 'r1', name: 'Silent Effect', range: [1, 1], ...createMockFlaggedDoc() };
        const table = new RollTable({ id: 'tbl1', name: 'Hidden Table', results: [result] });
        game.tables._add(table);

        const macro = await createMacroForResult(table, result);
        let ran = false;
        macro._executeImpl = async () => {
            ran = true;
        };

        await table.draw({ displayChat: false, context: { args: { check: 1 } } });
        assert.equal(ran, true);
        assert.equal(table.lastDrawOptions.displayChat, false);
        assert.equal('context' in table.lastDrawOptions, false);
    });

    it('respects runMacros: false option to suppress macro execution', async () => {
        const result = { id: 'r1', name: 'Suppressed', range: [1, 1], ...createMockFlaggedDoc() };
        const table = new RollTable({ id: 'tbl1', name: 'Quiet Table', results: [result] });
        game.tables._add(table);

        const macro = await createMacroForResult(table, result);
        let ran = false;
        macro._executeImpl = async () => {
            ran = true;
        };

        await table.draw({ displayChat: true, runMacros: false });
        assert.equal(ran, false);
    });

    it('runs macros for all results drawn via drawMany without double execution', async () => {
        const r1 = { id: 'r1', name: 'First', range: [1, 1], ...createMockFlaggedDoc() };
        const r2 = { id: 'r2', name: 'Second', range: [2, 2], ...createMockFlaggedDoc() };
        const table = new RollTable({ id: 'tbl2', name: 'Multi Table', results: [r1, r2] });
        game.tables._add(table);

        const m1 = await createMacroForResult(table, r1);
        const m2 = await createMacroForResult(table, r2);
        const order = [];
        m1._executeImpl = async () => { order.push('first'); };
        m2._executeImpl = async () => { order.push('second'); };

        await table.drawMany(2, { displayChat: true });
        assert.deepEqual(order, ['first', 'second']);
    });

    it('supports end-to-end Faerzress Wild Magic Surge preventing recursive spell-cast triggers', async () => {
        const actor = { id: 'a1', uuid: 'Actor.a1', documentName: 'Actor', name: 'Gale' };
        const tokenDoc = { id: 't1', uuid: 'Scene.s1.Token.t1', documentName: 'Token', name: 'Gale' };
        const casterToken = { id: 't1', name: 'Gale', document: tokenDoc, actor };
        tokenDoc.object = casterToken;
        registerMockUuid(actor.uuid, actor);
        canvas.tokens._add(casterToken);

        const fireballEntry = { id: 'r7', name: 'Cast Fireball Centered on Self', range: [7, 8], ...createMockFlaggedDoc() };
        const surgeTable = new RollTable({ id: 'tbl-wms', name: 'Wild Magic Surge', results: [fireballEntry] });
        game.tables._add(surgeTable);

        let surgeTriggerChecks = 0;
        let surgeRollsExecuted = 0;
        let macroReceivedCaster = null;
        let macroReceivedSpellName = null;

        // Simulated Faerzress world script hook listener
        async function onSpellCast(spellName) {
            surgeTriggerChecks += 1;
            if (executionStack.isRunning()) {
                return;
            }
            surgeRollsExecuted += 1;
            await rollTable('Wild Magic Surge', {
                caster: casterToken,
                actor,
                args: { itemName: spellName, triggerRoll: 1 }
            });
        }

        const fireballMacro = await createMacroForResult(surgeTable, fireballEntry);
        fireballMacro._executeImpl = async (scope) => {
            macroReceivedCaster = scope.bet.caster;
            macroReceivedSpellName = scope.bet.args.itemName;
            // Casting Fireball inside the Wild Magic Surge macro fires the spell-cast hook again!
            await onSpellCast('Fireball (Surge)');
        };

        // Initial player spell cast triggers Faerzress Surge
        await onSpellCast('Misty Step');

        assert.equal(surgeTriggerChecks, 2);
        assert.equal(surgeRollsExecuted, 1);
        assert.equal(macroReceivedCaster, casterToken);
        assert.equal(macroReceivedSpellName, 'Misty Step');
        assert.equal(executionStack.isRunning(), false);
    });
});
