/**
 * Wild Magic Surge [41-44] — Blink Step (Foundry v14 ActiveEffect V2)
 * Applies a 1-minute (10-round) timer effect allowing a 20-foot Bonus Action teleport each turn.
 */

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
if (!targetActor) return;

const inCombat = Boolean(game.combat?.started);
const effectName = "Wild Magic: Blink Step";
const existing = targetActor.effects.find((e) => e.name === effectName);

const effectData = {
    name: effectName,
    img: "icons/magic/control/debuff-energy-snare-brown.webp",
    description: "<p>For 1 minute, you can teleport up to 20 feet as a Bonus Action on each of your turns.</p>",
    origin: bet?.table?.uuid ?? targetActor.uuid,
    duration: inCombat ? { value: 10, units: "rounds" } : { value: 60, units: "seconds" },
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
        "bakana-enhanced-tables": { wildMagicSurge: "41-44" }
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

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: token?.document }),
    content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [41-44]:</strong> For 1 minute, ${foundry.utils.escapeHTML(targetActor.name)} can teleport up to <strong>20 feet as a Bonus Action</strong> on each turn.</p></div>`
});
