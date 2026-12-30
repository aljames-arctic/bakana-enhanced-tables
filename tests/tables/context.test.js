import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { resetMockEnvironment, createMockFlaggedDoc, registerMockUuid } from '../setup.js';
import { adapter } from '../../src/adapter/index.js';
import {
    buildMacroExecutionScope,
    buildSerializedMacroContext,
    rehydrateMacroContext,
    serializeArgValue,
    rehydrateArgValue
} from '../../src/tables/context.js';

describe('Table Macro Context Serialization & Rehydration', () => {
    beforeEach(() => {
        resetMockEnvironment();
        adapter.init();
    });

    it('serializes and rehydrates nested Foundry documents and tokens inside custom args', async () => {
        const actor = { id: 'actor-1', uuid: 'Actor.actor-1', documentName: 'Actor', name: 'Elara' };
        const item = { id: 'item-1', uuid: 'Actor.actor-1.Item.item-1', documentName: 'Item', name: 'Fireball' };
        const tokenDoc = { id: 'tok-1', uuid: 'Scene.s1.Token.tok-1', documentName: 'Token', name: 'Elara Token' };
        const token = { id: 'tok-1', name: 'Elara Token', document: tokenDoc, actor };
        tokenDoc.object = token;

        registerMockUuid(actor.uuid, actor);
        registerMockUuid(item.uuid, item);
        canvas.tokens._add(token);

        const raw = {
            spell: item,
            level: 3,
            nested: { caster: token, tags: ['faerzress', actor] },
            ignoredFn: () => 'nope'
        };

        const serialized = serializeArgValue(raw);
        assert.deepEqual(serialized.spell, { __betDocUuid: item.uuid, __betDocType: 'Item' });
        assert.equal(serialized.level, 3);
        assert.equal('ignoredFn' in serialized, false);

        const rehydrated = await rehydrateArgValue(serialized);
        assert.equal(rehydrated.spell, item);
        assert.equal(rehydrated.level, 3);
        assert.equal(rehydrated.nested.caster, token);
        assert.equal(rehydrated.nested.tags[0], 'faerzress');
        assert.equal(rehydrated.nested.tags[1], actor);
    });

    it('captures explicit caster token, targets, and custom args and rehydrates them over GM socket boundary', async () => {
        const actor = { id: 'a1', uuid: 'Actor.a1', documentName: 'Actor', name: 'Wizard' };
        const casterTokenDoc = { id: 't1', uuid: 'Scene.s1.Token.t1', documentName: 'Token', name: 'Wizard' };
        const casterToken = { id: 't1', name: 'Wizard', document: casterTokenDoc, actor };
        casterTokenDoc.object = casterToken;

        const targetTokenDoc = { id: 't2', uuid: 'Scene.s1.Token.t2', documentName: 'Token', name: 'Goblin' };
        const targetToken = { id: 't2', name: 'Goblin', document: targetTokenDoc, actor: null };
        targetTokenDoc.object = targetToken;

        registerMockUuid(actor.uuid, actor);
        canvas.tokens._add(casterToken);
        canvas.tokens._add(targetToken);

        const result = { id: 'res-1', name: 'Surge 1', range: [1, 2], ...createMockFlaggedDoc() };
        const table = new RollTable({ id: 'tbl-1', name: 'Wild Magic Surge', results: [result] });
        game.tables._add(table);

        const roll = new Roll('1d100', 1);

        const { serialized } = buildSerializedMacroContext(
            table,
            result,
            'Compendium.world.bakana-enhanced-tables-macros.Macro.m1',
            roll,
            {
                caster: casterToken,
                targets: [targetToken],
                args: { triggerRoll: 1, threshold: 2 }
            },
            []
        );

        assert.equal(serialized.casterTokenUuid, casterTokenDoc.uuid);
        assert.equal(serialized.actorUuid, actor.uuid);
        assert.deepEqual(serialized.targetTokenUuids, [targetTokenDoc.uuid]);

        // Rehydrate without localLive (simulating GM side after socket transmission)
        const resolved = await rehydrateMacroContext(serialized, []);
        assert.ok(resolved);
        assert.equal(resolved.caster, casterToken);
        assert.equal(resolved.token, casterToken);
        assert.equal(resolved.actor, actor);
        assert.deepEqual(resolved.targets, [targetToken]);
        assert.equal(resolved.roll?.total, 1);
        assert.deepEqual(resolved.args, { triggerRoll: 1, threshold: 2 });

        const scope = buildMacroExecutionScope(resolved);
        assert.deepEqual(Object.keys(scope).sort(), ['actor', 'bet', 'speaker', 'token']);
        assert.equal(scope.token, casterToken);
        assert.equal(scope.actor, actor);
        assert.equal(scope.bet, resolved);
        assert.equal(scope.bet.caster, casterToken);
        assert.equal(scope.bet.user?.id, 'user-gm');
        assert.equal(scope.bet.stack, resolved.stack);
        assert.equal(scope.bet.table, table);
        assert.equal(scope.bet.result, result);
        assert.deepEqual(scope.bet.args, { triggerRoll: 1, threshold: 2 });
    });

    it('falls back to controlled token and user targets when no explicit context is supplied', () => {
        const actor = { id: 'a2', uuid: 'Actor.a2', documentName: 'Actor', name: 'Sorcerer' };
        const controlledDoc = { id: 't3', uuid: 'Scene.s1.Token.t3', documentName: 'Token', name: 'Sorcerer' };
        const controlledToken = { id: 't3', name: 'Sorcerer', document: controlledDoc, actor };
        controlledDoc.object = controlledToken;
        canvas.tokens._add(controlledToken);
        canvas.tokens.controlled.push(controlledToken);

        const result = { id: 'res-2', name: 'Surge 2', range: [3, 4], ...createMockFlaggedDoc() };
        const table = new RollTable({ id: 'tbl-2', name: 'Wild Magic Surge', results: [result] });

        const { serialized, live } = buildSerializedMacroContext(table, result, 'Macro.m2', null, undefined, []);
        assert.equal(live.caster, controlledToken);
        assert.equal(live.actor, actor);
        assert.equal(serialized.casterTokenUuid, controlledDoc.uuid);
    });
});
