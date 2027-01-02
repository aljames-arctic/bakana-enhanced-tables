/**
 * Wild Magic Surge [53-56] — Surge Haste / Extra Action (Foundry v14 ActiveEffect V2)
 * Applies a turn-end reminder ActiveEffect and announces one additional Action on this turn.
 */

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
if (!targetActor) return;

const activeCombat = game.combat?.started ? game.combat : null;
const targetCombatant = activeCombat?.getCombatantsByActor?.(targetActor)?.[0] ?? null;
const effectName = "Wild Magic: Surge Haste";
const existing = targetActor.effects.find((e) => e.name === effectName);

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

const effectData = {
    name: effectName,
    img: "icons/magic/control/buff-flight-wings-runes-purple.webp",
    description: "<p>You may take one additional Action on this turn.</p>",
    origin: bet?.table?.uuid ?? targetActor.uuid,
    disabled: false,
    duration: activeCombat
        ? { value: null, units: "turns", expiry: "targetEnd", expired: false }
        : { value: 6, units: "seconds", expired: false },
    start,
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
        disabled: false,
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
