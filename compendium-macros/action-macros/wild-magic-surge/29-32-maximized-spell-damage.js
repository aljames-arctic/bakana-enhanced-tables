/**
 * Wild Magic Surge [29-32] — Maximized Spell
 * Applies a 1-minute (10-round) ActiveEffect wired to MidiQOL OnUse (postDamageRoll)
 * maximizing every damage die on the caster's next damaging spell.
 */

const COMPENDIUM_MACRO_UUID = "Compendium.bakana-enhanced-tables.action-macros.Macro.BETWmsCb08MaxDmg";

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
if (!targetActor) {
    ui.notifications.warn("Wild Magic [29-32]: No valid actor found to apply the effect.");
    return;
}

const effectName = "Wild Magic: Maximized Spell";
const existing = targetActor.effects.find((e) => e.name === effectName);

const effectData = {
    name: effectName,
    img: "icons/magic/fire/explosion-fireball-large-orange.webp",
    description: "<p>Your next damaging spell cast within 1 minute deals maximum possible damage on every damage die.</p>",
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
            value: `${COMPENDIUM_MACRO_UUID},postDamageRoll`,
            priority: 20
        }
    ],
    flags: {
        world: {
            wildMagicMaxDamage: true
        },
        dae: {
            stackable: "noneName",
            specialDuration: [],
            transfer: false
        },
        "bakana-enhanced-tables": { wildMagicSurge: "29-32" }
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
    content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [29-32]:</strong> Raw destructive energy coils around ${foundry.utils.escapeHTML(targetActor.name)}. The next damaging spell cast within 1 minute deals <strong>maximum damage</strong> on every damage die.</p></div>`
});
