/**
 * Wild Magic Surge [09-12] — Arcane Regeneration
 * Applies a 1-minute (10-round) ActiveEffect with MidiQOL OverTime automatically
 * restoring 5 HP at the start of each of the caster's turns.
 */

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
const targetToken = token ?? bet?.caster?.object ?? targetActor?.getActiveTokens?.(true, false)?.[0] ?? null;
if (!targetActor) {
    ui.notifications.warn("Wild Magic [09-12]: No valid actor found to apply the effect.");
    return;
}

const effectName = "Wild Magic: Regeneration";
const existing = targetActor.effects.find((e) => e.name === effectName);

const effectData = {
    name: effectName,
    img: "icons/magic/life/heart-glowing-red.webp",
    description: "<p>Regain <strong>5 Hit Points</strong> at the start of each of your turns for 1 minute.</p>",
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
            key: "flags.midi-qol.OverTime",
            mode: CONST.ACTIVE_EFFECT_MODES.OVERRIDE,
            priority: 20,
            value: [
                "turn=start",
                "applyCondition=true",
                "damageRoll=5",
                "damageType=healing",
                "label=Wild Magic Surge: Regenerate 5 HP",
                "fastForwardDamage=true"
            ].join(",")
        }
    ],
    flags: {
        dae: {
            stackable: "noneName",
            specialDuration: [],
            transfer: false
        },
        "bakana-enhanced-tables": { wildMagicSurge: "09-12" }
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

const fxFile = "jb2a.healing_generic.400px.green";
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
    content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [09-12]:</strong> ${foundry.utils.escapeHTML(targetActor.name)} regains <strong>5 Hit Points</strong> at the start of each turn for 1 minute.</p></div>`
});
