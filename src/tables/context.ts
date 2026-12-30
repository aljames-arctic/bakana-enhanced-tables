import { adapter } from '../adapter/index.js';
import { isObjectRecord } from '../lib/utils.js';
import type {
    ExecutionFrame,
    ResolvedTableMacroContext,
    SerializedDocumentRef,
    SerializedTableMacroContext,
    TableMacroContextInput
} from '../types/global.d.js';

const MAX_SERIALIZE_DEPTH = 6;

export interface LocalLiveContext {
    table: RollTable;
    result: TableResult;
    roll: Roll.Any | null;
    caster: Token | Actor | null;
    token: Token | null;
    actor: Actor | null;
    targets: Token[];
    args: Record<string, unknown>;
}

function isSerializedDocumentRef(value: unknown): value is SerializedDocumentRef {
    return isObjectRecord(value) && Boolean(value.__betDocUuid) && Boolean(value.__betDocType);
}

/**
 * Extracts a Foundry Document UUID from a placeable or document if applicable.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractDocumentRef(value: any): SerializedDocumentRef | null {
    if (!value || Object(value) !== value) return null;
    const docName = adapter.getDocumentName(value);
    if (!docName) return null;
    const uuid = value.document?.uuid ?? value.uuid;
    if (!uuid) return null;
    return {
        __betDocUuid: String(uuid),
        __betDocType: docName
    };
}

/**
 * Recursively serializes custom macro arguments into a socket-safe plain structure,
 * converting Foundry Documents and Placeables into UUID references for GM-side rehydration.
 */
export function serializeArgValue(value: unknown, depth: number = 0): unknown {
    if (value === null || value === undefined) return value;
    if (Object(value) !== value) return value;
    if (depth >= MAX_SERIALIZE_DEPTH) return null;

    const docRef = extractDocumentRef(value);
    if (docRef) return docRef;

    if (Array.isArray(value)) {
        return value.map((item) => serializeArgValue(item, depth + 1));
    }

    if (isObjectRecord(value)) {
        const result: Record<string, unknown> = {};
        for (const [key, entry] of Object.entries(value)) {
            if (entry === undefined) continue;
            // Skip functions that cannot cross WebSockets
            if (Object.prototype.toString.call(entry) === '[object Function]') continue;
            result[key] = serializeArgValue(entry, depth + 1);
        }
        return result;
    }

    return null;
}

/**
 * Recursively rehydrates serialized macro arguments on the GM client,
 * restoring Foundry UUID references back into live Document / Token instances.
 */
export async function rehydrateArgValue(value: unknown, depth: number = 0): Promise<unknown> {
    if (value === null || value === undefined) return value;
    if (Object(value) !== value) return value;
    if (depth >= MAX_SERIALIZE_DEPTH) return null;

    if (isSerializedDocumentRef(value)) {
        const doc = await adapter.fromUuid(value.__betDocUuid);
        if (!doc) return null;
        if (value.__betDocType === 'Token') {
            return adapter.resolveCanvasToken(doc as unknown as TokenDocument) ?? doc;
        }
        return doc;
    }

    if (Array.isArray(value)) {
        const output: unknown[] = [];
        for (const item of value) {
            output.push(await rehydrateArgValue(item, depth + 1));
        }
        return output;
    }

    if (isObjectRecord(value)) {
        const output: Record<string, unknown> = {};
        for (const [key, entry] of Object.entries(value)) {
            output[key] = await rehydrateArgValue(entry, depth + 1);
        }
        return output;
    }

    return value;
}

/**
 * Captures and serializes runtime context on the triggering client before routing to the GM.
 * Normalizes polymorphic caller input (`caster`, `token`, `actor`, `targets`) once at this entry boundary.
 */
export function buildSerializedMacroContext(
    table: RollTable,
    result: TableResult,
    macroUuid: string,
    roll: Roll.Any | null,
    contextInput: TableMacroContextInput | undefined,
    currentStack: ExecutionFrame[]
): { serialized: SerializedTableMacroContext; live: LocalLiveContext } {
    const hasExplicitProtagonist = Boolean(
        contextInput?.caster || contextInput?.token || contextInput?.actor
    );

    let resolvedToken: Token | null = null;
    let resolvedActor: Actor | null = null;
    let resolvedCaster: Token | Actor | null = null;
    let casterTokenUuid: string | null = null;
    let casterActorUuid: string | null = null;

    if (hasExplicitProtagonist) {
        if (contextInput?.token) {
            resolvedToken = adapter.resolveCanvasToken(contextInput.token);
        }

        if (contextInput?.caster) {
            if (adapter.isDocumentOfType(contextInput.caster, 'Token')) {
                const casterToken = adapter.resolveCanvasToken(contextInput.caster as Token | TokenDocument);
                resolvedCaster = casterToken;
                casterTokenUuid = casterToken?.document?.uuid
                    ?? (contextInput.caster as TokenDocument).uuid
                    ?? null;
                if (!resolvedToken) {
                    resolvedToken = casterToken;
                }
                if (casterToken?.actor) {
                    casterActorUuid = casterToken.actor.uuid;
                    if (!resolvedActor) {
                        resolvedActor = casterToken.actor;
                    }
                }
            } else if (adapter.isDocumentOfType(contextInput.caster, 'Actor')) {
                const casterActor = contextInput.caster as Actor;
                resolvedCaster = casterActor;
                casterActorUuid = casterActor.uuid;
                if (!resolvedActor) {
                    resolvedActor = casterActor;
                }
            }
        }

        if (contextInput?.actor) {
            resolvedActor = contextInput.actor;
        }
        if (!resolvedActor && resolvedToken?.actor) {
            resolvedActor = resolvedToken.actor;
        }
        if (!resolvedCaster) {
            resolvedCaster = resolvedToken ?? resolvedActor;
            if (resolvedToken) {
                casterTokenUuid = resolvedToken.document.uuid;
            }
            if (resolvedActor) {
                casterActorUuid = resolvedActor.uuid;
            }
        }
    } else {
        // Automatic client capture when rolled manually from UI / chat links
        const controlled = adapter.getControlledTokens();
        resolvedToken = controlled[0] ?? adapter.getUserCharacterToken() ?? null;
        resolvedActor = resolvedToken?.actor ?? game.user?.character ?? null;
        resolvedCaster = resolvedToken ?? resolvedActor;
        casterTokenUuid = resolvedToken?.document?.uuid ?? null;
        casterActorUuid = resolvedActor?.uuid ?? null;
    }

    const rawTargets = contextInput?.targets ?? adapter.getUserTargets();
    const resolvedTargets: Token[] = [];
    const targetTokenUuids: string[] = [];

    for (const targetEntry of rawTargets) {
        const canvasToken = adapter.resolveCanvasToken(targetEntry);
        if (canvasToken) {
            resolvedTargets.push(canvasToken);
            if (canvasToken.document?.uuid) {
                targetTokenUuids.push(canvasToken.document.uuid);
            }
        } else if (adapter.isDocumentOfType(targetEntry, 'Token')) {
            const docUuid = (targetEntry as TokenDocument).uuid;
            if (docUuid) {
                targetTokenUuids.push(docUuid);
            }
        }
    }

    const rawArgs = contextInput?.args ?? {};
    const serializedArgs = serializeArgValue(rawArgs) as Record<string, unknown>;
    const rollJson = roll?.toJSON ? (roll.toJSON() as unknown as Record<string, unknown>) : null;
    const triggeringUserId = contextInput?.triggeringUserId ?? game.user?.id ?? null;

    const serialized: SerializedTableMacroContext = {
        tableUuid: table.uuid ?? '',
        resultId: result.id ?? '',
        macroUuid,
        casterTokenUuid,
        casterActorUuid,
        tokenUuid: resolvedToken?.document?.uuid ?? null,
        actorUuid: resolvedActor?.uuid ?? null,
        targetTokenUuids,
        triggeringUserId,
        rollJson,
        args: serializedArgs ?? {},
        stack: currentStack
    };

    const live: LocalLiveContext = {
        table,
        result,
        roll,
        caster: resolvedCaster,
        token: resolvedToken,
        actor: resolvedActor,
        targets: resolvedTargets,
        args: rawArgs
    };

    return { serialized, live };
}

/**
 * Rehydrates a serialized socket payload into concrete Foundry objects on the GM client.
 */
export async function rehydrateMacroContext(
    payload: SerializedTableMacroContext,
    activeStack: readonly ExecutionFrame[],
    localLive?: LocalLiveContext
): Promise<ResolvedTableMacroContext | null> {
    let table: RollTable | null = localLive?.table ?? null;
    if (!table && payload.tableUuid) {
        const fetchedTable = await adapter.fromUuid(payload.tableUuid);
        if (fetchedTable && adapter.isDocumentOfType(fetchedTable, 'RollTable')) {
            table = fetchedTable as unknown as RollTable;
        }
    }
    if (!table) return null;

    const result: TableResult | null = localLive?.result
        ?? (table.results?.get(payload.resultId) as TableResult | undefined)
        ?? null;
    if (!result) return null;

    const roll: Roll.Any | null = localLive?.roll ?? adapter.reconstructRoll(payload.rollJson);

    let token: Token | null = localLive?.token ?? null;
    if (!token && payload.tokenUuid) {
        const tokenDoc = await adapter.fromUuid(payload.tokenUuid);
        if (tokenDoc) {
            token = adapter.resolveCanvasToken(tokenDoc as unknown as TokenDocument);
        }
    }

    let actor: Actor | null = localLive?.actor ?? null;
    if (!actor && payload.actorUuid) {
        const actorDoc = await adapter.fromUuid(payload.actorUuid);
        if (actorDoc && adapter.isDocumentOfType(actorDoc, 'Actor')) {
            actor = actorDoc as unknown as Actor;
        }
    }
    if (!actor && token?.actor) {
        actor = token.actor;
    }

    let caster: Token | Actor | null = localLive?.caster ?? null;
    if (!caster) {
        if (payload.casterTokenUuid) {
            const casterTokenDoc = await adapter.fromUuid(payload.casterTokenUuid);
            if (casterTokenDoc) {
                caster = adapter.resolveCanvasToken(casterTokenDoc as unknown as TokenDocument)
                    ?? actor;
            }
        }
        if (!caster && payload.casterActorUuid) {
            const casterActorDoc = await adapter.fromUuid(payload.casterActorUuid);
            if (casterActorDoc && adapter.isDocumentOfType(casterActorDoc, 'Actor')) {
                caster = casterActorDoc as unknown as Actor;
            }
        }
        if (!caster) {
            caster = token ?? actor;
        }
    }

    let targets: Token[] = localLive?.targets ? [...localLive.targets] : [];
    if (!localLive && payload.targetTokenUuids.length > 0) {
        targets = [];
        for (const uuid of payload.targetTokenUuids) {
            const doc = await adapter.fromUuid(uuid);
            if (!doc) continue;
            const canvasToken = adapter.resolveCanvasToken(doc as unknown as TokenDocument);
            if (canvasToken) {
                targets.push(canvasToken);
            }
        }
    }

    const args: Record<string, unknown> = localLive
        ? { ...localLive.args }
        : ((await rehydrateArgValue(payload.args)) as Record<string, unknown>) ?? {};

    const triggeringUser = payload.triggeringUserId
        ? (game.users?.get(payload.triggeringUserId) ?? null)
        : null;

    const speaker = adapter.getSpeaker({ token, actor });

    return {
        table,
        result,
        roll,
        caster,
        token,
        actor,
        speaker,
        targets,
        triggeringUser,
        args,
        stack: activeStack,
        depth: activeStack.length,
        fromRollTable: true
    };
}

/**
 * Builds the exact variable scope object passed to `macro.execute(scope)`.
 */
export function buildMacroExecutionScope(context: ResolvedTableMacroContext): Record<string, unknown> {
    return {
        token: context.token,
        actor: context.actor,
        speaker: context.speaker,
        caster: context.caster,
        targets: context.targets,
        table: context.table,
        result: context.result,
        roll: context.roll,
        triggeringUser: context.triggeringUser,
        args: context.args,
        tableMacroContext: context,
        tableMacroStack: context.stack,
        fromRollTable: true
    };
}
