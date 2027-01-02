/**
 * Wild Magic Surge [73-76] — Phase Shift (Instant Teleport)
 * Applies a turn-end reminder ActiveEffect and notifies the table that the caster
 * may immediately teleport up to 60 feet to a visible unoccupied space.
 */

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
const targetToken = token ?? bet?.caster?.object ?? targetActor?.getActiveTokens?.(true, false)?.[0] ?? null;
if (!targetActor) return;

const effectName = "Wild Magic: Phase Shift";
const existing = targetActor.effects.find((e) => e.name === effectName);

const effectData = {
    name: effectName,
    img: "icons/magic/air/air-burst-spiral-large-pink.webp",
    description: "<p>Immediately teleport up to 60 feet to an unoccupied space you can see.</p>",
    origin: bet?.table?.uuid ?? targetActor.uuid,
    duration: {
        turns: 1,
        startRound: game.combat?.round ?? null,
        startTurn: game.combat?.turn ?? null,
        startTime: game.time.worldTime
    },
    changes: [],
    flags: {
        dae: {
            stackable: "noneName",
            specialDuration: ["turnEnd"],
            transfer: false
        },
        "bakana-enhanced-tables": { wildMagicSurge: "73-76" }
    }
};

if (existing) {
    await existing.update({ description: effectData.description, duration: effectData.duration });
} else {
    await targetActor.createEmbeddedDocuments("ActiveEffect", [effectData]);
}

ui.notifications.info(`Wild Magic Surge: ${targetActor.name} may teleport up to 60 feet!`);

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: targetToken?.document }),
    content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [73-76]:</strong> ${foundry.utils.escapeHTML(targetActor.name)} may immediately teleport up to <strong>60 feet</strong> to a visible unoccupied space${targetToken ? "" : " (move token manually)"}.</p></div>`
});
