/**
 * Wild Magic Surge [53-56] — Surge Haste / Extra Action (Foundry v14 ActiveEffect V2)
 * Applies a turn-end reminder ActiveEffect and announces one additional Action on this turn.
 */

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
if (!targetActor) return;

const inCombat = Boolean(game.combat?.started);
const effectName = "Wild Magic: Surge Haste";
const existing = targetActor.effects.find((e) => e.name === effectName);

const effectData = {
    name: effectName,
    img: "icons/magic/control/buff-flight-wings-runes-purple.webp",
    description: "<p>You may take one additional Action on this turn.</p>",
    origin: bet?.table?.uuid ?? targetActor.uuid,
    duration: inCombat
        ? { value: 1, units: "turns", expiry: "turnEnd" }
        : { value: 6, units: "seconds" },
    start: {
        round: game.combat?.round ?? null,
        turn: game.combat?.turn ?? null,
        time: game.time.worldTime
    },
    system: { changes: [] },
    flags: {
        dae: {
            stackable: "noneName",
            transfer: false
        },
        "bakana-enhanced-tables": { wildMagicSurge: "53-56" }
    }
};

if (existing) {
    await existing.update({
        description: effectData.description,
        duration: effectData.duration,
        start: effectData.start
    });
} else {
    await targetActor.createEmbeddedDocuments("ActiveEffect", [effectData]);
}

ui.notifications.info(`Wild Magic Surge: ${targetActor.name} gains one extra Action this turn!`);

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: token?.document }),
    content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [53-56]:</strong> ${foundry.utils.escapeHTML(targetActor.name)} gains <strong>one extra Action</strong> on this turn!</p></div>`
});
