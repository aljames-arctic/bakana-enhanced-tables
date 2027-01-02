/**
 * Wild Magic Surge [65-68] — Reincarnation Ward (Foundry v14 ActiveEffect V2)
 * Applies a 1-hour ActiveEffect reviving the caster as if by Reincarnate if they die.
 */

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
if (!targetActor) return;

const effectName = "Wild Magic: Reincarnation Ward";
const existing = targetActor.effects.find((e) => e.name === effectName);

const effectData = {
    name: effectName,
    img: "icons/magic/life/heart-glowing-red.webp",
    description: "<p>If you die within 1 hour, you immediately return to life as if by the <em>Reincarnate</em> spell.</p>",
    origin: bet?.table?.uuid ?? targetActor.uuid,
    disabled: false,
    duration: { value: 3600, units: "seconds", expired: false },
    start: {
        combat: null,
        combatant: null,
        round: null,
        turn: null,
        time: game.time.worldTime
    },
    system: { changes: [] },
    flags: {
        dae: {
            stackable: "noneName",
            transfer: false
        },
        "bakana-enhanced-tables": { wildMagicSurge: "65-68" }
    }
};

if (existing) {
    await existing.update({
        disabled: false,
        description: effectData.description,
        duration: effectData.duration,
        start: effectData.start
    });
} else {
    await targetActor.createEmbeddedDocuments("ActiveEffect", [effectData]);
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: token?.document }),
    content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [65-68]:</strong> If ${foundry.utils.escapeHTML(targetActor.name)} dies within 1 hour, they immediately revive as if by <em>Reincarnate</em>.</p></div>`
});
