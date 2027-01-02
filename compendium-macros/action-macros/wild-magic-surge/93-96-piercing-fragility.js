/**
 * Wild Magic Surge [93-96] — Piercing Fragility
 * Grants Vulnerability to Piercing damage for 1 minute to the caster and all living creatures
 * within 30 feet, with optional JB2A visual polish.
 */

const casterActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
const casterToken = token ?? bet?.caster?.object ?? casterActor?.getActiveTokens?.(true, false)?.[0] ?? null;

if (!casterToken) {
    ui.notifications.warn("Wild Magic [93-96]: No triggering token found on the canvas to measure 30 feet.");
    return;
}

const affectedTokens = (canvas?.tokens?.placeables ?? []).filter((t) => {
    if (!t.actor) return false;
    if (t.actor.system?.attributes?.hp?.value === 0) return false;
    if (!canvas.grid?.measurePath) return true;

    const distance = canvas.grid.measurePath([casterToken.center, t.center])?.distance ?? Infinity;
    return distance <= 30;
});

const effectName = "Wild Magic: Piercing Vulnerability";
const description = "<p>Vulnerable to Piercing damage for 1 minute.</p>";
const duration = {
    rounds: 10,
    seconds: 60,
    startRound: game.combat?.round ?? null,
    startTurn: game.combat?.turn ?? null,
    startTime: game.time.worldTime
};

const affectedNames = [];
const seenActorIds = new Set();

for (const targetToken of affectedTokens) {
    const targetActor = targetToken.actor;
    if (seenActorIds.has(targetActor.id)) continue;
    seenActorIds.add(targetActor.id);

    const existing = targetActor.effects.find((e) => e.name === effectName);
    const effectData = {
        name: effectName,
        img: "icons/weapons/daggers/dagger-straight-blue.webp",
        description,
        origin: bet?.table?.uuid ?? casterActor?.uuid,
        duration,
        changes: [
            {
                key: "system.traits.dv.value",
                mode: CONST.ACTIVE_EFFECT_MODES.ADD,
                priority: 20,
                value: "piercing"
            }
        ],
        flags: {
            dae: {
                stackable: "noneName",
                specialDuration: [],
                transfer: false
            },
            "bakana-enhanced-tables": { wildMagicSurge: "93-96" }
        }
    };

    if (existing) {
        await existing.update({ description, duration, changes: effectData.changes });
    } else {
        await targetActor.createEmbeddedDocuments("ActiveEffect", [effectData]);
    }

    affectedNames.push(targetToken.name);
}

const fxFile = "jb2a.explosion.04.dark_purple";
if (game.modules.get("sequencer")?.active && Sequencer?.Database?.entryExists?.(fxFile)) {
    new Sequence()
        .effect()
        .file(fxFile)
        .atLocation(casterToken)
        .scale(1.5)
        .fadeOut(500)
        .play();
}

const listHtml = affectedNames.length > 0
    ? foundry.utils.escapeHTML(affectedNames.join(", "))
    : foundry.utils.escapeHTML(casterActor?.name ?? casterToken.name);

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: casterToken.document }),
    content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [93-96]:</strong> A brittle shimmer ripples outward from ${foundry.utils.escapeHTML(casterActor?.name ?? casterToken.name)}! For 1 minute, these creatures have <strong>Vulnerability to Piercing damage</strong>: <em>${listHtml}</em>.</p></div>`
});
