/**
 * Wild Magic Surge [13-16] — Potent Surge (Foundry v14 ActiveEffect V2)
 * Applies a 1-minute (10-round) ActiveEffect wired to MidiQOL OnUse (preCheckSaves)
 * forcing Disadvantage on target saves against the caster's next saving-throw spell.
 */

const COMPENDIUM_MACRO_UUID = "Compendium.bakana-enhanced-tables.action-macros.Macro.BETWmsCb04Potent";

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
if (!targetActor) {
    ui.notifications.warn("Wild Magic [13-16]: No valid actor found to apply the effect.");
    return;
}

const activeCombat = game.combat?.started ? game.combat : null;
const targetCombatant = activeCombat?.getCombatantsByActor?.(targetActor)?.[0] ?? null;
const effectName = "Wild Magic: Potent Surge";
const existing = targetActor.effects.find((e) => e.name === effectName);

const changes = [
    {
        key: "flags.midi-qol.onUseMacroName",
        type: "custom",
        value: `${COMPENDIUM_MACRO_UUID},preCheckSaves`,
        priority: 20
    }
];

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
    img: "icons/magic/unholy/strike-beam-blood-red-purple.webp",
    description: "<p>Targets have Disadvantage on saving throws against the next saving-throw spell you cast within 1 minute.</p>",
    origin: bet?.table?.uuid ?? targetActor.uuid,
    disabled: false,
    duration: activeCombat
        ? { value: 10, units: "rounds", expired: false }
        : { value: 60, units: "seconds", expired: false },
    start,
    system: { changes },
    flags: {
        world: {
            wildMagicDisadvSave: true
        },
        dae: {
            stackable: "noneName",
            transfer: false
        },
        "bakana-enhanced-tables": { wildMagicSurge: "13-16" }
    }
};

if (existing) {
    await existing.update({
        disabled: false,
        description: effectData.description,
        duration: effectData.duration,
        start: effectData.start,
        "system.changes": changes
    });
} else {
    await targetActor.createEmbeddedDocuments("ActiveEffect", [effectData]);
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: token?.document }),
    content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [13-16]:</strong> Arcana crackles around ${foundry.utils.escapeHTML(targetActor.name)}. Targets have <strong>Disadvantage</strong> on saving throws against the next saving-throw spell cast within 1 minute.</p></div>`
});
