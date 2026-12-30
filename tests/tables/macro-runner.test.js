import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { resetMockEnvironment, createMockFlaggedDoc, registerMockUuid } from '../setup.js';
import { adapter } from '../../src/adapter/index.js';
import { registerModuleSettings } from '../../src/settings.js';
import { executionStack } from '../../src/tables/execution-stack.js';
import {
    executeResultMacro,
    getResultMacroUuid,
    registerMacroRunnerSockets,
    setResultMacroUuid
} from '../../src/tables/macro-runner.js';
import { createMacroForResult, getWorldCompendium } from '../../src/tables/world-compendium.js';

describe('GM-Routed Safe Macro Runner', () => {
    beforeEach(() => {
        resetMockEnvironment({ isGM: true });
        registerModuleSettings();
        adapter.init();
        adapter.socketlib.reset();
        executionStack.clear();
        registerMacroRunnerSockets();
        adapter.socketlib.register();
    });

    it('executes linked macro directly on GM client with caster, args, and active stack', async () => {
        const actor = { id: 'a1', uuid: 'Actor.a1', documentName: 'Actor', name: 'Nyx' };
        const tokenDoc = { id: 't1', uuid: 'Scene.s1.Token.t1', documentName: 'Token', name: 'Nyx' };
        const token = { id: 't1', name: 'Nyx', document: tokenDoc, actor };
        tokenDoc.object = token;
        registerMockUuid(actor.uuid, actor);
        canvas.tokens._add(token);

        const result = { id: 'r1', name: 'Surge', range: [1, 2], ...createMockFlaggedDoc() };
        const table = new RollTable({ id: 'tbl1', name: 'Wild Magic Surge', results: [result] });
        game.tables._add(table);

        const macro = await createMacroForResult(table, result);
        let capturedScope = null;
        let runningInside = false;
        macro._executeImpl = async (scope) => {
            capturedScope = scope;
            runningInside = executionStack.isRunning();
            return 'surge-done';
        };

        const outcome = await executeResultMacro(table, result, new Roll('1d100', 1), {
            caster: token,
            args: { triggerRoll: 1 }
        });

        assert.equal(outcome.executed, true);
        assert.equal(outcome.returnValue, 'surge-done');
        assert.equal(runningInside, true);
        assert.equal(executionStack.isRunning(), false);
        assert.equal(capturedScope.token, token);
        assert.equal(capturedScope.actor, actor);
        assert.equal(capturedScope.bet.caster, token);
        assert.equal(capturedScope.bet.user?.id, 'user-gm');
        assert.equal(capturedScope.bet.depth, 1);
        assert.equal(capturedScope.bet.stack.length, 1);
        assert.equal('roll' in capturedScope, false);
        assert.equal('result' in capturedScope, false);
        assert.deepEqual(capturedScope.bet.args, { triggerRoll: 1 });
    });

    it('routes macro execution through socketlib executeAsGM when triggered by a non-GM player', async () => {
        const actor = { id: 'a1', uuid: 'Actor.a1', documentName: 'Actor', name: 'Player Mage' };
        const tokenDoc = { id: 't1', uuid: 'Scene.s1.Token.t1', documentName: 'Token', name: 'Player Mage' };
        const token = { id: 't1', name: 'Player Mage', document: tokenDoc, actor };
        tokenDoc.object = token;
        registerMockUuid(actor.uuid, actor);
        canvas.tokens._add(token);

        const result = { id: 'r1', name: 'Player Surge', range: [5, 6], ...createMockFlaggedDoc() };
        const table = new RollTable({ id: 'tbl1', name: 'Wild Magic Surge', results: [result] });
        game.tables._add(table);

        // Create macro as GM first
        const macro = await createMacroForResult(table, result);
        let executedByGM = false;
        let receivedCaster = null;
        macro._executeImpl = async (scope) => {
            executedByGM = Boolean(game.user.isGM);
            receivedCaster = scope.bet.caster;
            return 'gm-handled';
        };

        // Switch active client to non-GM player
        game.user = game.users.get('user-player');
        assert.equal(game.user.isGM, false);

        const outcome = await executeResultMacro(table, result, new Roll('1d100', 5), {
            caster: token,
            args: { spellName: 'Shield' }
        });

        assert.equal(outcome.executed, true);
        assert.equal(outcome.returnValue, 'gm-handled');
        assert.equal(executedByGM, true);
        assert.equal(receivedCaster, token);
        assert.equal(socketlib._calls.length, 1);
        assert.equal(socketlib._calls[0].name, 'executeTableMacro');
    });

    it('blocks non-GM execution gracefully when no active GM is connected', async () => {
        const result = { id: 'r1', name: 'Surge', range: [1, 2], ...createMockFlaggedDoc() };
        const table = new RollTable({ id: 'tbl1', name: 'Wild Magic Surge', results: [result] });
        await createMacroForResult(table, result);

        game.user = game.users.get('user-player');
        game.users.activeGM = null;
        game.users.contents[0].active = false;

        const outcome = await executeResultMacro(table, result);
        assert.equal(outcome.executed, false);
        assert.equal(outcome.blockedReason, 'no-gm');
    });

    it('handles missing linked macro safely without throwing', async () => {
        const result = { id: 'r1', name: 'Broken Link', range: [1, 1], ...createMockFlaggedDoc() };
        const table = new RollTable({ id: 'tbl1', name: 'Wild Magic Surge', results: [result] });
        await setResultMacroUuid(result, 'Compendium.world.bakana-enhanced-tables-macros.Macro.doesNotExist');

        const outcome = await executeResultMacro(table, result);
        assert.equal(outcome.executed, false);
        assert.equal(outcome.blockedReason, 'missing-macro');
    });

    it('blocks recursive cycle when a table macro attempts to re-run itself', async () => {
        const result = { id: 'r1', name: 'Infinite Loop', range: [1, 1], ...createMockFlaggedDoc() };
        const table = new RollTable({ id: 'tbl1', name: 'Loop Table', results: [result] });
        game.tables._add(table);

        const macro = await createMacroForResult(table, result);
        let nestedOutcome = null;
        macro._executeImpl = async () => {
            nestedOutcome = await executeResultMacro(table, result);
            return 'outer-ok';
        };

        const outerOutcome = await executeResultMacro(table, result);
        assert.equal(outerOutcome.executed, true);
        assert.equal(nestedOutcome.executed, false);
        assert.equal(nestedOutcome.blockedReason, 'cycle-detected');
        assert.equal(executionStack.isRunning(), false);
    });

    it('catches macro exceptions and still restores execution stack cleanly', async () => {
        const result = { id: 'r1', name: 'Throwing Macro', range: [1, 1], ...createMockFlaggedDoc() };
        const table = new RollTable({ id: 'tbl1', name: 'Error Table', results: [result] });
        game.tables._add(table);

        const macro = await createMacroForResult(table, result);
        macro._executeImpl = async () => {
            throw new Error('Spell failed!');
        };

        const outcome = await executeResultMacro(table, result);
        assert.equal(outcome.executed, false);
        assert.equal(outcome.blockedReason, 'error');
        assert.equal(outcome.errorMessage, 'Spell failed!');
        assert.equal(executionStack.isRunning(), false);
    });

    it('keeps macro intact in world compendium when unlinked from table entry', async () => {
        const result = { id: 'r1', name: 'Shared Effect', range: [1, 1], ...createMockFlaggedDoc() };
        const table = new RollTable({ id: 'tbl1', name: 'Shared Table', results: [result] });

        const macro = await createMacroForResult(table, result);
        assert.equal(getResultMacroUuid(result), macro.uuid);

        await setResultMacroUuid(result, null);
        assert.equal(getResultMacroUuid(result), null);

        // Macro still exists in the world compendium
        const pack = getWorldCompendium();
        const stored = await pack.getDocument(macro.id);
        assert.equal(stored, macro);
    });
});
