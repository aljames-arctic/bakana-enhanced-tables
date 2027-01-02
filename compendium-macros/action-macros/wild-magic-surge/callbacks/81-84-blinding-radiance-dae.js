/**
 * Wild Magic: Blinding Radiance (DAE)
 * Lifecycle via DAE macro.execute:
 *   - "on": Updates token light to 30 ft bright and attaches scoped turn-end hook.
 *   - "off": Restores original token light and removes the turn-end hook when no actors remain radiant.
 */

const mode = args?.[0];
const lastArg = args?.[args.length - 1];
const EFFECT_FLAG_KEY = "wildMagicBrightLight";

const targetActor = actor ?? (lastArg?.actorUuid ? await foundry.utils.fromUuid(lastArg.actorUuid) : null);
const effect = targetActor?.effects?.find((e) => e.getFlag("world", EFFECT_FLAG_KEY));

window._wildMagicRadianceHooks ??= new Map();
const radianceHooks = window._wildMagicRadianceHooks;

async function checkBlindingRadiance(combat) {
    if (!game.user.isActiveGM || !combat?.started || !canvas.scene) return;

    const prevCombatantId = combat.previous?.combatantId;
    const endingCombatant = prevCombatantId ? combat.combatants.get(prevCombatantId) : null;
    if (!endingCombatant?.actor) return;

    const endingToken = endingCombatant.token?.object ?? endingCombatant.actor.getActiveTokens(true, false)?.[0];
    if (!endingToken) return;

    const radiantTokens = canvas.tokens.placeables.filter((t) => {
        if (!t.actor || t.id === endingToken.id) return false;
        return t.actor.effects.some((e) => !e.disabled && e.getFlag("world", EFFECT_FLAG_KEY));
    });
    if (!radiantTokens.length) return;

    const isWithin5Ft = radiantTokens.some((rToken) => {
        const dist = canvas.grid.measurePath([endingToken.center, rToken.center]).distance;
        return dist <= 5;
    });
    if (!isWithin5Ft) return;

    const blindActor = endingCombatant.actor;
    const blindName = "Wild Magic: Blinded (Radiance)";
    const existingBlind = blindActor.effects.find((e) => e.name === blindName);

    const blindData = {
        name: blindName,
        img: "icons/magic/light/explosion-star-large-orange.webp",
        statuses: ["blinded"],
        duration: {
            value: 1,
            units: "rounds",
            expiry: "targetEnd"
        },
        start: {
            round: combat.round,
            turn: combat.turn,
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

    if (existingBlind) {
        await existingBlind.update({
            duration: blindData.duration,
            start: blindData.start,
            flags: blindData.flags
        });
    } else {
        await blindActor.createEmbeddedDocuments("ActiveEffect", [blindData]);
    }

    await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: blindActor }),
        content: `<div style="font-size: 0.9em; opacity: 0.85;"><em>Wild Magic (Blinding Radiance):</em> <b>${foundry.utils.escapeHTML(endingToken.name)}</b> ended its turn within 5 feet of the dazzling light and is <strong>Blinded</strong> until the end of its next turn!</div>`
    });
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

    if (!radianceHooks.has("combatTurn")) {
        const turnId = Hooks.on("combatTurn", async (combat) => checkBlindingRadiance(combat));
        const roundId = Hooks.on("combatRound", async (combat) => checkBlindingRadiance(combat));
        radianceHooks.set("combatTurn", turnId);
        radianceHooks.set("combatRound", roundId);
    }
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

    const anyWorldActorActive = game.actors.some((a) =>
        a.effects.some((e) => !e.disabled && e.getFlag("world", EFFECT_FLAG_KEY))
    );
    const anyCanvasTokenActive = Boolean(
        canvas?.tokens?.placeables?.some((t) =>
            t.actor?.effects?.some((e) => !e.disabled && e.getFlag("world", EFFECT_FLAG_KEY))
        )
    );
    if (!anyWorldActorActive && !anyCanvasTokenActive) {
        const turnId = radianceHooks.get("combatTurn");
        const roundId = radianceHooks.get("combatRound");
        if (turnId !== undefined) Hooks.off("combatTurn", turnId);
        if (roundId !== undefined) Hooks.off("combatRound", roundId);
        radianceHooks.clear();
    }
}
