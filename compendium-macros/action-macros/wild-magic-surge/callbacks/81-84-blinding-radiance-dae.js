/**
 * Wild Magic: Blinding Radiance (DAE)
 * Lifecycle via DAE macro.execute:
 *   - "on": Updates token light to 30 ft bright and attaches a post-update `updateCombat` hook
 *     so creatures ending their turn within 5 feet are freshly Blinded until the end of their
 *     next turn every round (running after core/DAE turnEnd expiry settles so re-application
 *     on round 2+ is never overwritten or left disabled).
 *   - "off": Restores original token light and removes hooks when no actors remain radiant.
 */

const mode = args?.[0];
const lastArg = args?.[args.length - 1];
const EFFECT_FLAG_KEY = "wildMagicBrightLight";
const BLIND_EFFECT_NAME = "Wild Magic: Blinded (Radiance)";

const targetActor = actor ?? (lastArg?.actorUuid ? await foundry.utils.fromUuid(lastArg.actorUuid) : null);
const effect = targetActor?.effects?.find((e) => e.getFlag("world", EFFECT_FLAG_KEY));

window._wildMagicRadianceHooks ??= new Map();
const radianceHooks = window._wildMagicRadianceHooks;

const isActiveRadianceEffect = (e) =>
    !e.disabled && !e.duration?.expired && Boolean(e.getFlag("world", EFFECT_FLAG_KEY));

function getEdgeDistanceFeet(tokenA, tokenB) {
    if (!tokenA?.center || !tokenB?.center || !canvas?.grid?.measurePath) return Infinity;
    const rawDist = canvas.grid.measurePath([tokenA.center, tokenB.center])?.distance ?? Infinity;
    const gridDistance = canvas.dimensions?.distance ?? 5;
    const sizeA = Math.max(tokenA.document?.width ?? 1, tokenA.document?.height ?? 1);
    const sizeB = Math.max(tokenB.document?.width ?? 1, tokenB.document?.height ?? 1);
    const sizeAdjust = Math.max(0, ((sizeA + sizeB) / 2) - 1) * gridDistance;
    return Math.max(0, rawDist - sizeAdjust);
}

function unhookAllRadianceListeners() {
    for (const [hookName, hookId] of radianceHooks.entries()) {
        if (hookId !== undefined) Hooks.off(hookName, hookId);
    }
    radianceHooks.clear();
}

function checkBlindingRadianceOnUpdate(combat, changed, options) {
    if (!game.user.isActiveGM || !combat?.started || !canvas?.scene) return;
    if (changed.round === undefined && changed.turn === undefined) return;
    if (options?.direction === -1) return;

    // On `updateCombat`, `combat.previous.combatantId` is guaranteed to be the combatant whose turn JUST ended
    const prevCombatantId = combat.previous?.combatantId;
    if (!prevCombatantId) return;

    // Snapshot the post-advance combat coordinates right now
    const postRound = combat.round;
    const postTurn = combat.turn;
    const combatId = combat.id;

    // Yield briefly so Foundry v14 / DAE finishes expiring the previous turn's Blinded effect first
    setTimeout(async () => {
        if (!game.user.isActiveGM || !canvas?.scene) return;
        const liveCombat = game.combats?.get(combatId);
        if (!liveCombat?.started) return;

        const endingCombatant = liveCombat.combatants.get(prevCombatantId);
        if (!endingCombatant?.actor) return;

        const endingToken = endingCombatant.token?.object ?? endingCombatant.actor.getActiveTokens(true, false)?.[0];
        if (!endingToken) return;

        const radiantTokens = canvas.tokens.placeables.filter((t) => {
            if (!t.actor || t.id === endingToken.id) return false;
            return t.actor.effects.some(isActiveRadianceEffect);
        });
        if (!radiantTokens.length) return;

        const isWithin5Ft = radiantTokens.some((rToken) => getEdgeDistanceFeet(endingToken, rToken) <= 5);
        if (!isWithin5Ft) return;

        const blindActor = endingCombatant.actor;

        // Remove any lingering or disabled/expired instance so a fresh ActiveEffect is registered cleanly
        const staleBlinds = blindActor.effects.filter((e) => e.name === BLIND_EFFECT_NAME).map((e) => e.id);
        if (staleBlinds.length > 0) {
            await blindActor.deleteEmbeddedDocuments("ActiveEffect", staleBlinds);
        }

        // Created on the turn AFTER the ending combatant's turn: `targetEnd` expires right when their NEXT turn ends
        const blindData = {
            name: BLIND_EFFECT_NAME,
            img: "icons/magic/light/explosion-star-large-orange.webp",
            description: "<p>Blinded by dazzling Wild Magic radiance until the end of your next turn.</p>",
            statuses: ["blinded"],
            disabled: false,
            duration: {
                value: null,
                units: "turns",
                expiry: "targetEnd",
                expired: false
            },
            start: {
                combat: combatId,
                combatant: endingCombatant.id,
                round: postRound,
                turn: postTurn,
                time: game.time.worldTime
            },
            system: { changes: [] },
            flags: {
                core: { statusId: "blinded" },
                dae: {
                    stackable: "noneName",
                    transfer: false
                }
            }
        };

        await blindActor.createEmbeddedDocuments("ActiveEffect", [blindData]);

        await ChatMessage.create({
            speaker: ChatMessage.getSpeaker({ actor: blindActor }),
            content: `<div style="font-size: 0.9em; opacity: 0.85;"><em>Wild Magic (Blinding Radiance):</em> <b>${foundry.utils.escapeHTML(endingToken.name)}</b> ended its turn within 5 feet of the dazzling light and is <strong>Blinded</strong> until the end of its next turn!</div>`
        });
    }, 150);
}

if (mode === "on") {
    const tokenId = effect?.getFlag("world", "tokenId");
    const sceneId = effect?.getFlag("world", "sceneId");
    const scene = sceneId ? game.scenes.get(sceneId) : canvas.scene;
    const tokenDoc = tokenId ? scene?.tokens.get(tokenId) : (token?.document ?? null);

    if (tokenDoc) {
        await tokenDoc.update({
            light: {
                bright: 30,
                dim: Math.max(tokenDoc.light.dim ?? 0, 30),
                color: "#fff5cc",
                alpha: 0.45,
                animation: { type: "pulse", speed: 3, intensity: 3 }
            }
        });
    }

    // Replace any prior or legacy pre-update combatTurn/combatRound hooks with our post-update hook
    unhookAllRadianceListeners();
    const updateId = Hooks.on("updateCombat", (combat, changed, options) => {
        checkBlindingRadianceOnUpdate(combat, changed, options);
    });
    radianceHooks.set("updateCombat", updateId);
}

if (mode === "off") {
    const originalLight = effect?.getFlag("world", "originalLight") ?? lastArg?.efData?.flags?.world?.originalLight;
    const tokenId = effect?.getFlag("world", "tokenId") ?? lastArg?.efData?.flags?.world?.tokenId;
    const sceneId = effect?.getFlag("world", "sceneId") ?? lastArg?.efData?.flags?.world?.sceneId;

    if (originalLight && tokenId && sceneId) {
        const tokenDoc = game.scenes.get(sceneId)?.tokens.get(tokenId);
        if (tokenDoc) {
            await tokenDoc.update({ light: originalLight });
        }
    }

    const anyWorldActorActive = game.actors.some((a) => a.effects.some(isActiveRadianceEffect));
    const anyCanvasTokenActive = Boolean(
        canvas?.tokens?.placeables?.some((t) => t.actor?.effects?.some(isActiveRadianceEffect))
    );
    if (!anyWorldActorActive && !anyCanvasTokenActive) {
        unhookAllRadianceListeners();
    }
}
