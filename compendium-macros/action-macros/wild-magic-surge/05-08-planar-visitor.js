/**
 * Wild Magic Surge [05-08] — Friendly Planar Visitor (Foundry v14 ActiveEffect V2)
 * Rolls 1d4 for a friendly GM-controlled creature within 60 feet for 1 minute.
 * Prefers an existing World Actor (or imports from BET - Actors on first summon), spawns its token
 * in an unoccupied grid space, and attaches a 1-minute DAE macro.execute effect for auto-cleanup.
 */

const CLEANUP_MACRO_UUID = "Compendium.bakana-enhanced-tables.action-macros.Macro.BETWmsCb02Desm00";
const ACTORS_PACK_ID = "bakana-enhanced-tables.actors";

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
const casterToken = token ?? bet?.caster?.object ?? targetActor?.getActiveTokens?.(true, false)?.[0] ?? null;
if (!targetActor || !canvas?.scene) {
    ui.notifications.warn("Wild Magic [05-08]: Missing actor or active scene.");
    return;
}

const roll = await new Roll("1d4").evaluate();
const visitors = {
    1: { name: "Modron Duodrone", actorId: "BETActWmsDuodron" },
    2: { name: "Flumph", actorId: "BETActWmsFlumph0" },
    3: { name: "Modron Monodrone", actorId: "BETActWmsMonodro" },
    4: { name: "Unicorn", actorId: "BETActWmsUnicorn" }
};
const visitor = visitors[roll.total] ?? visitors[1];
const creatureName = visitor.name;

let sourceActor = game.actors?.getName(creatureName) ?? null;
if (!sourceActor) {
    const actorsPack = game.packs?.get(ACTORS_PACK_ID);
    if (actorsPack && game.actors?.importFromCompendium) {
        sourceActor = await game.actors.importFromCompendium(actorsPack, visitor.actorId);
    }
}

const origin = casterToken?.center ?? {
    x: (canvas.dimensions?.width ?? 1000) / 2,
    y: (canvas.dimensions?.height ?? 1000) / 2
};
const gridDistance = canvas.dimensions?.distance ?? 5;
const gridSize = canvas.grid?.size ?? 100;
const radiusPx = (60 / gridDistance) * gridSize;

let spawnPos = { x: origin.x + gridSize, y: origin.y };
for (let i = 0; i < 25; i++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.random() * radiusPx;
    const rawPoint = {
        x: origin.x + Math.cos(angle) * dist,
        y: origin.y + Math.sin(angle) * dist
    };
    const candidate = canvas.grid?.getTopLeftPoint
        ? canvas.grid.getTopLeftPoint(rawPoint)
        : {
            x: Math.round(rawPoint.x / gridSize) * gridSize,
            y: Math.round(rawPoint.y / gridSize) * gridSize
        };
    const occupied = canvas.tokens.placeables.some(
        (t) => Math.hypot(t.x - candidate.x, t.y - candidate.y) < gridSize * 0.5
    );
    if (!occupied) {
        spawnPos = candidate;
        break;
    }
}

let spawnedTokenDoc = null;
if (sourceActor) {
    const tokenData = await sourceActor.getTokenDocument({
        x: spawnPos.x,
        y: spawnPos.y,
        disposition: CONST.TOKEN_DISPOSITIONS.FRIENDLY
    });
    const created = await canvas.scene.createEmbeddedDocuments("Token", [tokenData.toObject()]);
    spawnedTokenDoc = created?.[0] ?? null;
}

const activeCombat = game.combat?.started ? game.combat : null;
const targetCombatant = activeCombat?.getCombatantsByActor?.(targetActor)?.[0] ?? null;
const changes = spawnedTokenDoc
    ? [
        {
            key: "macro.execute",
            type: "custom",
            value: CLEANUP_MACRO_UUID,
            priority: 20
        }
    ]
    : [];

const start = activeCombat
    ? {
        combat: activeCombat.id,
        combatant: targetCombatant?.id ?? activeCombat.combatant?.id ?? null,
        round: activeCombat.round,
        turn: activeCombat.turn,
        time: game.time.worldTime
    }
    : {
        combat: null,
        combatant: null,
        round: null,
        turn: null,
        time: game.time.worldTime
    };

await targetActor.createEmbeddedDocuments("ActiveEffect", [
    {
        name: `Wild Magic: Friendly ${creatureName}`,
        img: "icons/creatures/abilities/wings-birdlike-blue.webp",
        description: `<p>A friendly <strong>${creatureName}</strong> (GM-controlled) appears in a random unoccupied space within 60 feet and vanishes after 1 minute.</p>`,
        origin: bet?.table?.uuid ?? targetActor.uuid,
        disabled: false,
        duration: activeCombat
            ? { value: 10, units: "rounds", expired: false }
            : { value: 60, units: "seconds", expired: false },
        start,
        system: { changes },
        flags: {
            world: { summonedTokenUuid: spawnedTokenDoc?.uuid ?? null },
            dae: {
                stackable: "multi",
                transfer: false
            },
            "bakana-enhanced-tables": { wildMagicSurge: "05-08" }
        }
    }
]);

const spawnNote = spawnedTokenDoc
    ? " (Spawned on canvas; auto-dismisses after 1 minute.)"
    : " (No matching Actor found to spawn; 1-minute timer effect applied.)";

await roll.toMessage({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: casterToken?.document }),
    flavor: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [05-08] (1d4 = ${roll.total}):</strong> A friendly <strong>${creatureName}</strong> appears within 60 feet of ${foundry.utils.escapeHTML(targetActor.name)} for 1 minute.${spawnNote}</p></div>`
});
