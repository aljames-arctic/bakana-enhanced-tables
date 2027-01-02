/**
 * Wild Magic Surge [09-12] — Arcane Regeneration (Foundry v14 ActiveEffect V2)
 * Applies a 1-minute (10-round) ActiveEffect with MidiQOL OverTime automatically
 * restoring 5 HP at the start of each of the caster's turns.
 */

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
const targetToken = token ?? bet?.caster?.object ?? targetActor?.getActiveTokens?.(true, false)?.[0] ?? null;
if (!targetActor) {
    ui.notifications.warn("Wild Magic [09-12]: No valid actor found to apply the effect.");
    return;
}

const activeCombat = game.combat?.started ? game.combat : null;
const targetCombatant = activeCombat?.getCombatantsByActor?.(targetActor)?.[0] ?? null;
const effectName = "Wild Magic: Regeneration";
const existing = targetActor.effects.find((e) => e.name === effectName);

const changes = [
    {
        key: "flags.midi-qol.OverTime",
        type: "override",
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
    img: "icons/magic/life/heart-glowing-red.webp",
    description: "<p>Regain <strong>5 Hit Points</strong> at the start of each of your turns for 1 minute.</p>",
    origin: bet?.table?.uuid ?? targetActor.uuid,
    disabled: false,
    duration: activeCombat
        ? { value: 10, units: "rounds", expired: false }
        : { value: 60, units: "seconds", expired: false },
    start,
    system: { changes },
    flags: {
        dae: {
            stackable: "noneName",
            transfer: false
        },
        "bakana-enhanced-tables": { wildMagicSurge: "09-12" }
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
