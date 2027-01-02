/**
 * Wild Magic Surge [93-96] — Piercing Fragility
 * Grants Vulnerability to Piercing damage for 1 minute to the caster and all creatures within 30 feet.
 */

const casterActor = actor ?? token?.actor ?? null;
const casterName = foundry.utils.escapeHTML(casterActor?.name ?? bet?.caster?.name ?? "The caster");

const affectedActors = [];
const seenActorIds = new Set();

if (casterActor) {
    affectedActors.push(casterActor);
    seenActorIds.add(casterActor.id);
}

if (canvas?.ready && canvas.tokens?.placeables?.length) {
    for (const candidate of canvas.tokens.placeables) {
        if (!candidate?.actor || seenActorIds.has(candidate.actor.id)) continue;
        if (token?.center && candidate.center && canvas.grid?.measurePath) {
            const dist = canvas.grid.measurePath([token.center, candidate.center])?.distance ?? Infinity;
            if (dist > 30) continue;
        }
        affectedActors.push(candidate.actor);
        seenActorIds.add(candidate.actor.id);
    }
}

for (const targetActor of affectedActors) {
    await targetActor.createEmbeddedDocuments("ActiveEffect", [
        {
            name: "Wild Magic: Piercing Vulnerability",
            img: "icons/skills/melee/blade-tip-orange.webp",
            description: "<p>Vulnerable to Piercing damage for 1 minute.</p>",
            duration: {
                rounds: 10,
                seconds: 60,
                startRound: game.combat?.round,
                startTurn: game.combat?.turn,
                startTime: game.time.worldTime
            },
            changes: [
                {
                    key: "system.traits.dv.value",
                    mode: CONST.ACTIVE_EFFECT_MODES.ADD,
                    value: "piercing"
                }
            ],
            flags: {
                dae: {
                    stackable: "noneName",
                    transfer: false
                },
                "bakana-enhanced-tables": { wildMagicSurge: "93-96" }
            }
        }
    ]);
}

const namesList = affectedActors.map((a) => foundry.utils.escapeHTML(a.name)).join(", ");

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document }),
    content: `<p><strong>Wild Magic Surge [93-96]:</strong> Applied <strong>Piercing Vulnerability</strong> (1 minute) to ${namesList ? namesList : casterName}.</p>`
});
