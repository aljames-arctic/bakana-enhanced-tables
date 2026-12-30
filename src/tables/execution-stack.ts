import { getMaxStackDepth, isCycleDetectionEnabled } from '../settings.js';
import { log } from '../lib/logger.js';
import type { ExecutionFrame } from '../types/global.d.js';

export type GuardViolation = 'max-depth' | 'cycle-detected' | null;

export interface GuardCandidate {
    tableUuid: string;
    resultId: string;
    macroUuid: string;
}

export interface FrameInput {
    tableUuid: string;
    tableName: string;
    resultId: string;
    resultName: string;
    macroUuid: string;
    macroName: string;
    triggeringUserId: string | null;
}

/**
 * Tracks the active RollTable macro execution stack to:
 * 1. Expose to world scripts and macros whether execution originated from a RollTable macro.
 * 2. Guard against accidental infinite recursion via configurable max depth and cycle detection.
 * 3. Propagate stack ancestry cleanly across GM socket calls.
 */
export class ExecutionStackTracker {
    private _frames: ExecutionFrame[];

    constructor() {
        this._frames = [];
    }

    isRunning(): boolean {
        return this._frames.length > 0;
    }

    getDepth(): number {
        return this._frames.length;
    }

    getStack(): readonly ExecutionFrame[] {
        return Object.freeze(this._frames.map((frame) => Object.freeze({ ...frame })));
    }

    serialize(): ExecutionFrame[] {
        return this._frames.map((frame) => ({ ...frame }));
    }

    isTableOnStack(tableOrIdentifier: RollTable | string): boolean {
        if (!tableOrIdentifier) return false;
        const targetUuid = isRollTableObject(tableOrIdentifier)
            ? tableOrIdentifier.uuid
            : tableOrIdentifier;
        const targetName = isRollTableObject(tableOrIdentifier)
            ? tableOrIdentifier.name
            : tableOrIdentifier;

        return this._frames.some(
            (frame) => frame.tableUuid === targetUuid || frame.tableName === targetName
        );
    }

    isMacroOnStack(macroUuid: string): boolean {
        if (!macroUuid) return false;
        return this._frames.some((frame) => frame.macroUuid === macroUuid);
    }

    /**
     * Evaluates whether pushing the candidate frame would violate recursion depth or cycle rules.
     */
    checkGuard(
        candidate: GuardCandidate,
        ancestorStack?: ExecutionFrame[],
        overrides?: { maxDepth?: number; detectCycles?: boolean }
    ): GuardViolation {
        const effectiveStack = ancestorStack !== undefined ? ancestorStack : this._frames;
        const maxDepth = overrides?.maxDepth ?? getMaxStackDepth();
        const detectCycles = overrides?.detectCycles ?? isCycleDetectionEnabled();

        if (effectiveStack.length >= maxDepth) {
            log.debug('Execution stack guard hit max depth', {
                depth: effectiveStack.length,
                maxDepth,
                macroUuid: candidate.macroUuid
            });
            return 'max-depth';
        }

        if (detectCycles) {
            const hasCycle = effectiveStack.some(
                (frame) =>
                    frame.macroUuid === candidate.macroUuid ||
                    (frame.tableUuid === candidate.tableUuid && frame.resultId === candidate.resultId)
            );
            if (hasCycle) {
                log.debug('Execution stack guard detected cycle', {
                    tableUuid: candidate.tableUuid,
                    resultId: candidate.resultId,
                    macroUuid: candidate.macroUuid
                });
                return 'cycle-detected';
            }
        }

        return null;
    }

    /**
     * Executes an async callback with a new frame pushed onto the execution stack,
     * guaranteeing stack restoration even if the callback throws.
     */
    async withFrame<T>(
        frameInput: FrameInput,
        fn: (activeStack: readonly ExecutionFrame[]) => Promise<T>,
        ancestorStack?: ExecutionFrame[]
    ): Promise<T> {
        const previousFrames = [...this._frames];
        const baseFrames = ancestorStack !== undefined ? [...ancestorStack] : previousFrames;

        const nextFrame: ExecutionFrame = {
            ...frameInput,
            depth: baseFrames.length + 1,
            timestamp: Date.now()
        };

        this._frames = [...baseFrames, nextFrame];
        log.debug(`Pushed table macro frame [depth=${nextFrame.depth}]`, {
            tableName: nextFrame.tableName,
            resultName: nextFrame.resultName,
            macroName: nextFrame.macroName
        });

        try {
            return await fn(this.getStack());
        } finally {
            this._frames = previousFrames;
            log.debug(`Popped table macro frame [restoredDepth=${this._frames.length}]`, {
                macroName: nextFrame.macroName
            });
        }
    }

    clear(): void {
        this._frames = [];
    }
}

function isRollTableObject(value: RollTable | string): value is RollTable {
    return Object(value) === value;
}

export const executionStack = new ExecutionStackTracker();
