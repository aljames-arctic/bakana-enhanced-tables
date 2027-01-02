/**
 * Wild Magic Surge [49-52] — Spectral Shield (Foundry v14 ActiveEffect V2)
 * Applies a 1-minute (10-round) ActiveEffect granting +2 AC and wiring MidiQOL OnUse (isTargeted)
 * to automatically block Magic Missile targeting the caster.
 */

const COMPENDIUM_MACRO_UUID = "Compendium.bakana-enhanced-tables.action-macros.Macro.BETWmsCb13Shield";

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
const targetToken = token ?? bet?.caster?.object ?? targetActor?.getActiveTokens?.(true, false)?.[0] ?? null;
if (!targetActor) {
    ui.notifications.warn("Wild Magic [49-52]: No valid actor found to apply the effect.");
    return;
}

const inCombat = Boolean(game.combat?.started);
const effectName = "Wild Magic: Spectral Shield";
const existing = targetActor.effects.find((e) => e.name === effectName);

const changes = [
    {
        key: "system.attributes.ac.bonus",
        type: "add",
        priority: 20,
        value: "+2"
    },
    {
        key: "flags.midi-qol.onUseMacroName",
        type: "custom",
        value: `${COMPENDIUM_MACRO_UUID},isTargeted`,
        priority: 20
    }
];

const effectData = {
    name: effectName,
    img: "icons/magic/defensive/shield-barrier-deflect-teal.webp",
    description: "<p>A hovering spectral shield grants +2 AC and immunity to <em>Magic Missile</em> for 1 minute.</p>",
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
            wildMagicSpectralShield: true
        },
        dae: {
            stackable: "noneName",
            transfer: false
        },
        "bakana-enhanced-tables": { wildMagicSurge: "49-52" }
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

const fxFile = "jb2a.shield.01.complete.01.blue";
if (game.modules.get("sequencer")?.active && targetToken && Sequencer?.Database?.entryExists?.(fxFile)) {
    new Sequence()
        .effect()
        .file(fxFile)
        .attachTo(targetToken)
        .scaleToObject(1.5)
        .fadeOut(500)
        .play();
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: targetToken?.document }),
    content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [49-52]:</strong> A spectral shield protects ${foundry.utils.escapeHTML(targetActor.name)} for 1 minute (<strong>+2 AC</strong> and automatic immunity to <em>Magic Missile</em>).</p></div>`
});
