import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { resetMockEnvironment } from '../setup.js';
import { registerModuleSettings } from '../../src/settings.js';
import { ExecutionStackTracker } from '../../src/tables/execution-stack.js';

describe('ExecutionStackTracker', () => {
    let tracker;

    beforeEach(() => {
        resetMockEnvironment();
        registerModuleSettings();
        tracker = new ExecutionStackTracker();
    });

    it('tracks nested frames and restores stack cleanly even after errors', async () => {
        assert.equal(tracker.isRunning(), false);
        assert.equal(tracker.getDepth(), 0);

        await tracker.withFrame(
            {
                tableUuid: 'RollTable.t1',
                tableName: 'Wild Magic Surge',
                resultId: 'r1',
                resultName: 'Fireball',
                macroUuid: 'Macro.m1',
                macroName: 'Cast Fireball',
                triggeringUserId: 'user-player'
            },
            async (stack1) => {
                assert.equal(tracker.isRunning(), true);
                assert.equal(tracker.getDepth(), 1);
                assert.equal(stack1[0].depth, 1);
                assert.equal(tracker.isTableOnStack('Wild Magic Surge'), true);
                assert.equal(tracker.isTableOnStack('RollTable.t1'), true);
                assert.equal(tracker.isMacroOnStack('Macro.m1'), true);

                await assert.rejects(
                    tracker.withFrame(
                        {
                            tableUuid: 'RollTable.t2',
                            tableName: 'Secondary Effects',
                            resultId: 'r2',
                            resultName: 'Spark',
                            macroUuid: 'Macro.m2',
                            macroName: 'Spark FX',
                            triggeringUserId: 'user-player'
                        },
                        async (stack2) => {
                            assert.equal(tracker.getDepth(), 2);
                            assert.equal(stack2.length, 2);
                            assert.equal(stack2[1].depth, 2);
                            throw new Error('boom');
                        }
                    ),
                    /boom/
                );

                // Inner failure popped back to depth 1
                assert.equal(tracker.getDepth(), 1);
                assert.equal(tracker.isMacroOnStack('Macro.m2'), false);
            }
        );

        assert.equal(tracker.isRunning(), false);
        assert.equal(tracker.getDepth(), 0);
    });

    it('blocks execution when maxStackDepth is reached', async () => {
        await game.settings.set('bakana-enhanced-tables', 'maxStackDepth', 2);

        const ancestorStack = [
            { tableUuid: 'RollTable.a', tableName: 'A', resultId: 'r1', resultName: '1', macroUuid: 'Macro.1', macroName: 'M1', depth: 1, triggeringUserId: 'u', timestamp: 1 },
            { tableUuid: 'RollTable.b', tableName: 'B', resultId: 'r2', resultName: '2', macroUuid: 'Macro.2', macroName: 'M2', depth: 2, triggeringUserId: 'u', timestamp: 2 }
        ];

        const violation = tracker.checkGuard(
            { tableUuid: 'RollTable.c', resultId: 'r3', macroUuid: 'Macro.3' },
            ancestorStack
        );
        assert.equal(violation, 'max-depth');
    });

    it('detects direct cycles by macroUuid or tableUuid+resultId when detectCycles is enabled', async () => {
        const ancestorStack = [
            { tableUuid: 'RollTable.wms', tableName: 'Wild Magic Surge', resultId: 'res1', resultName: 'Surge', macroUuid: 'Macro.m1', macroName: 'M1', depth: 1, triggeringUserId: 'u', timestamp: 1 }
        ];

        // Same macro UUID
        assert.equal(
            tracker.checkGuard({ tableUuid: 'RollTable.other', resultId: 'res9', macroUuid: 'Macro.m1' }, ancestorStack),
            'cycle-detected'
        );

        // Same table + result ID
        assert.equal(
            tracker.checkGuard({ tableUuid: 'RollTable.wms', resultId: 'res1', macroUuid: 'Macro.other' }, ancestorStack),
            'cycle-detected'
        );

        // Different entry & macro on same table is allowed
        assert.equal(
            tracker.checkGuard({ tableUuid: 'RollTable.wms', resultId: 'res2', macroUuid: 'Macro.m2' }, ancestorStack),
            null
        );

        // Disabling cycle detection allows repeat until maxStackDepth
        await game.settings.set('bakana-enhanced-tables', 'detectCycles', false);
        assert.equal(
            tracker.checkGuard({ tableUuid: 'RollTable.wms', resultId: 'res1', macroUuid: 'Macro.m1' }, ancestorStack),
            null
        );
    });
});
