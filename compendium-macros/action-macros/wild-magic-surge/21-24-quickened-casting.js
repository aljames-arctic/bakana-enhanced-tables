/**
 * Wild Magic Surge [21-24] — Quickened Casting
 * Applies a 1-minute (10-round) timer effect changing Action spells to Bonus Action casting time.
 */

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
if (!targetActor) return;

const effectName = "Wild Magic: Quickened Casting";
const existing = targetActor.effects.find((e) => e.name === effectName);

const effectData = {
    name: effectName,
    img: "icons/magic/time/hourglass-tilted-glowing-blue.webp",
    description: "<p>For 1 minute, your spells with a casting time of 1 Action have a casting time of 1 Bonus Action.</p>",
    origin: bet?.table?.uuid ?? targetActor.uuid,
    duration: {
        rounds: 10,
        seconds: 60,
        startRound: game.combat?.round ?? null,
        startTurn: game.combat?.turn ?? null,
        startTime: game.time.worldTime
    },
    changes: [],
    flags: {
        dae: {
            stackable: "noneName",
            transfer: false
        },
        "bakana-enhanced-tables": { wildMagicSurge: "21-24" }
    }
};

if (existing) {
    await existing.update({ description: effectData.description, duration: effectData.duration });
} else {
    await targetActor.createEmbeddedDocuments("ActiveEffect", [effectData]);
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: token?.document }),
    content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [21-24]:</strong> For 1 minute, ${foundry.utils.escapeHTML(targetActor.name)}'s Action spells have a casting time of <strong>1 Bonus Action</strong>.</p></div>`
});
