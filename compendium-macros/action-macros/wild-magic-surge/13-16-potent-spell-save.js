/**
 * Wild Magic Surge [13-16] — Potent Surge
 * Applies a 1-minute (10-round) ActiveEffect wired to MidiQOL OnUse (preCheckSaves)
 * forcing Disadvantage on target saves against the caster's next saving-throw spell.
 */

const COMPENDIUM_MACRO_UUID = "Compendium.bakana-enhanced-tables.action-macros.Macro.BETWmsCb04Potent";

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
if (!targetActor) {
    ui.notifications.warn("Wild Magic [13-16]: No valid actor found to apply the effect.");
    return;
}

const effectName = "Wild Magic: Potent Surge";
const existing = targetActor.effects.find((e) => e.name === effectName);

const effectData = {
    name: effectName,
    img: "icons/magic/unholy/strike-beam-blood-red-purple.webp",
    description: "<p>Targets have Disadvantage on saving throws against the next saving-throw spell you cast within 1 minute.</p>",
    origin: bet?.table?.uuid ?? targetActor.uuid,
    duration: {
        rounds: 10,
        seconds: 60,
        startRound: game.combat?.round ?? null,
        startTurn: game.combat?.turn ?? null,
        startTime: game.time.worldTime
    },
    changes: [
        {
            key: "flags.midi-qol.onUseMacroName",
            mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM,
            value: `${COMPENDIUM_MACRO_UUID},preCheckSaves`,
            priority: 20
        }
    ],
    flags: {
        world: {
            wildMagicDisadvSave: true
        },
        dae: {
            stackable: "noneName",
            specialDuration: [],
            transfer: false
        },
        "bakana-enhanced-tables": { wildMagicSurge: "13-16" }
    }
};

if (existing) {
    await existing.update({
        description: effectData.description,
        duration: effectData.duration,
        changes: effectData.changes
    });
} else {
    await targetActor.createEmbeddedDocuments("ActiveEffect", [effectData]);
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: token?.document }),
    content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [13-16]:</strong> Arcana crackles around ${foundry.utils.escapeHTML(targetActor.name)}. Targets have <strong>Disadvantage</strong> on saving throws against the next saving-throw spell cast within 1 minute.</p></div>`
});
