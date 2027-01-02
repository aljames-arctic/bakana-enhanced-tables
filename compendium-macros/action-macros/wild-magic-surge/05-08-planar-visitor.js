/**
 * Wild Magic Surge [05-08] — Friendly Planar Visitor
 * Rolls 1d4 for a friendly GM-controlled creature within 60 feet for 1 minute.
 * If a matching Actor exists in the world, spawns its token on the active scene and attaches
 * a 1-minute DAE ActiveEffect that deletes the token automatically upon expiration.
 */

const CLEANUP_MACRO_UUID = "Compendium.bakana-enhanced-tables.action-macros.Macro.BETWmsCb02Desm00";
const casterActor = actor ?? token?.actor ?? null;
const casterName = foundry.utils.escapeHTML(casterActor?.name ?? bet?.caster?.name ?? "The caster");

const visitors = {
    1: "Modron Duodrone",
    2: "Flumph",
    3: "Modron Monodrone",
    4: "Unicorn"
};

const roll = await new Roll("1d4").evaluate();
const creatureName = visitors[roll.total] ?? "Planar Creature";

let spawnedTokenUuid = null;
const visitorActor = game.actors?.getName(creatureName) ?? null;

if (visitorActor && canvas?.scene && token?.center) {
    const gridSize = canvas.grid?.size ?? 100;
    const gridDist = canvas.scene.grid?.distance ?? 5;
    const maxCells = Math.max(1, Math.floor(60 / gridDist));
    const angle = Math.random() * Math.PI * 2;
    const cellOffset = 1 + Math.floor(Math.random() * Math.min(maxCells, 6));
    const x = Math.round((token.center.x + Math.cos(angle) * cellOffset * gridSize) / gridSize) * gridSize;
    const y = Math.round((token.center.y + Math.sin(angle) * cellOffset * gridSize) / gridSize) * gridSize;

    const tokenDocData = await visitorActor.getTokenDocument({
        x,
        y,
        disposition: CONST.TOKEN_DISPOSITIONS.FRIENDLY
    });
    const created = await canvas.scene.createEmbeddedDocuments("Token", [tokenDocData.toObject()]);
    spawnedTokenUuid = created?.[0]?.uuid ?? null;
}

if (casterActor) {
    await casterActor.createEmbeddedDocuments("ActiveEffect", [
        {
            name: `Wild Magic: ${creatureName}`,
            img: "icons/svg/mystery-man.svg",
            description: `<p>A friendly ${creatureName} remains for 1 minute before vanishing.</p>`,
            duration: {
                rounds: 10,
                seconds: 60,
                startRound: game.combat?.round,
                startTurn: game.combat?.turn,
                startTime: game.time.worldTime
            },
            changes: spawnedTokenUuid
                ? [
                    {
                        key: "macro.execute",
                        mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM,
                        value: CLEANUP_MACRO_UUID
                    }
                ]
                : [],
            flags: {
                world: spawnedTokenUuid ? { summonedTokenUuid: spawnedTokenUuid } : {},
                dae: {
                    stackable: "multi",
                    transfer: false
                },
                "bakana-enhanced-tables": { wildMagicSurge: "05-08" }
            }
        }
    ]);
}

const spawnNote = spawnedTokenUuid
    ? " (Spawned on canvas; will auto-dismiss after 1 minute.)"
    : " (No matching world Actor found to auto-spawn; 1-minute timer effect applied.)";

await roll.toMessage({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document }),
    flavor: `<strong>Wild Magic Surge [05-08]:</strong> A friendly <strong>${creatureName}</strong> appears in a random unoccupied space within 60 feet of ${casterName} for 1 minute.${spawnNote}`
});
