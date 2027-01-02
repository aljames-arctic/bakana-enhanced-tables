/**
 * Wild Magic Surge [61-64] — Pyre Touch (Fiery Touch)
 * Applies a 1-minute (10-round) timer effect igniting unattended flammable nonmagical objects on touch.
 */

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
if (!targetActor) return;

const effectName = "Wild Magic: Pyre Touch";
const existing = targetActor.effects.find((e) => e.name === effectName);

const effectData = {
    name: effectName,
    img: "icons/magic/fire/flame-burning-hand-orange.webp",
    description: "<p>For 1 minute, unattended flammable nonmagical objects you touch ignite, taking 1d4 Fire damage and burning.</p>",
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
        "bakana-enhanced-tables": { wildMagicSurge: "61-64" }
    }
};

if (existing) {
    await existing.update({ description: effectData.description, duration: effectData.duration });
} else {
    await targetActor.createEmbeddedDocuments("ActiveEffect", [effectData]);
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: token?.document }),
    content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [61-64]:</strong> For 1 minute, unattended nonmagical flammable objects ${foundry.utils.escapeHTML(targetActor.name)} touches ignite (<strong>1d4 Fire</strong> damage, burning).</p></div>`
});
