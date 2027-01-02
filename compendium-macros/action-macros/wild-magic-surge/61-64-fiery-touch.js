/**
 * Wild Magic Surge [61-64] — Pyre Touch / Fiery Touch (Foundry v14 ActiveEffect V2)
 * Applies a 1-minute (10-round) timer effect igniting unattended flammable nonmagical objects on touch.
 */

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
if (!targetActor) return;

const activeCombat = game.combat?.started ? game.combat : null;
const targetCombatant = activeCombat?.getCombatantsByActor?.(targetActor)?.[0] ?? null;
const effectName = "Wild Magic: Pyre Touch";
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
    img: "icons/magic/fire/flame-burning-hand-orange.webp",
    description: "<p>For 1 minute, unattended flammable nonmagical objects you touch ignite, taking 1d4 Fire damage and burning.</p>",
    origin: bet?.table?.uuid ?? targetActor.uuid,
    disabled: false,
    duration: activeCombat
        ? { value: 10, units: "rounds", expired: false }
        : { value: 60, units: "seconds", expired: false },
    start,
    system: { changes: [] },
    flags: {
        dae: {
            stackable: "noneName",
            transfer: false
        },
        "bakana-enhanced-tables": { wildMagicSurge: "61-64" }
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
    content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [61-64]:</strong> For 1 minute, unattended nonmagical flammable objects ${foundry.utils.escapeHTML(targetActor.name)} touches ignite (<strong>1d4 Fire</strong> damage, burning).</p></div>`
});
