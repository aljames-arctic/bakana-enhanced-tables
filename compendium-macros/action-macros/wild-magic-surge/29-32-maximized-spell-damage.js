/**
 * Wild Magic Surge [29-32] — Maximized Spell (Foundry v14 ActiveEffect V2)
 * Applies a 1-minute (10-round) ActiveEffect wired to MidiQOL OnUse (postDamageRoll)
 * maximizing every damage die on the caster's next damaging spell.
 */

const COMPENDIUM_MACRO_UUID = "Compendium.bakana-enhanced-tables.action-macros.Macro.BETWmsCb08MaxDmg";

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
if (!targetActor) {
    ui.notifications.warn("Wild Magic [29-32]: No valid actor found to apply the effect.");
    return;
}

const inCombat = Boolean(game.combat?.started);
const effectName = "Wild Magic: Maximized Spell";
const existing = targetActor.effects.find((e) => e.name === effectName);

const changes = [
    {
        key: "flags.midi-qol.onUseMacroName",
        type: "custom",
        value: `${COMPENDIUM_MACRO_UUID},postDamageRoll`,
        priority: 20
    }
];

const effectData = {
    name: effectName,
    img: "icons/magic/fire/explosion-fireball-large-orange.webp",
    description: "<p>Your next damaging spell cast within 1 minute deals maximum possible damage on every damage die.</p>",
    origin: bet?.table?.uuid ?? targetActor.uuid,
    duration: inCombat ? { value: 10, units: "rounds" } : { value: 60, units: "seconds" },
    start: {
        round: game.combat?.round ?? null,
        turn: game.combat?.turn ?? null,
        time: game.time.worldTime
    },
    system: { changes },
    flags: {
        world: {
            wildMagicMaxDamage: true
        },
        dae: {
            stackable: "noneName",
            transfer: false
        },
        "bakana-enhanced-tables": { wildMagicSurge: "29-32" }
    }
};

if (existing) {
    await existing.update({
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
    content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [29-32]:</strong> Raw destructive energy coils around ${foundry.utils.escapeHTML(targetActor.name)}. The next damaging spell cast within 1 minute deals <strong>maximum damage</strong> on every damage die.</p></div>`
});
