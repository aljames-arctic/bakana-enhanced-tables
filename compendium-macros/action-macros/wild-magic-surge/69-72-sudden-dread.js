/**
 * Wild Magic Surge [69-72] — Sudden Dread / Frightened (Foundry v14 ActiveEffect V2)
 * Applies the Frightened condition until the end of the caster's next turn
 * with optional JB2A visual polish.
 */

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
const targetToken = token ?? bet?.caster?.object ?? targetActor?.getActiveTokens?.(true, false)?.[0] ?? null;
if (!targetActor) {
    ui.notifications.warn("Wild Magic [69-72]: No valid actor found to apply the effect.");
    return;
}

const activeCombat = game.combat?.started ? game.combat : null;
const targetCombatant = activeCombat?.getCombatantsByActor?.(targetActor)?.[0] ?? null;
const targetTurnIdx = targetCombatant
    ? activeCombat.turns.findIndex((c) => c.id === targetCombatant.id)
    : -1;
const hasUpcomingTurnThisRound = Boolean(
    activeCombat && targetTurnIdx >= 0 && targetTurnIdx > (activeCombat.turn ?? -1)
);

const duration = activeCombat
    ? (hasUpcomingTurnThisRound
        ? { value: null, units: "turns", expiry: "targetEnd", expired: false }
        : { value: 1, units: "rounds", expiry: "turnEnd", expired: false })
    : { value: 6, units: "seconds", expired: false };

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

const effectName = "Wild Magic: Frightened";
const existing = targetActor.effects.find((e) => e.name === effectName);

const effectData = {
    name: effectName,
    img: "icons/magic/control/fear-fright-white.webp",
    description: "<p>Frightened until the end of your next turn (GM determines the source of fear).</p>",
    origin: bet?.table?.uuid ?? targetActor.uuid,
    statuses: ["frightened"],
    disabled: false,
    duration,
    start,
    system: { changes: [] },
    flags: {
        core: {
            statusId: "frightened"
        },
        dae: {
            stackable: "noneName",
            transfer: false
        },
        "bakana-enhanced-tables": { wildMagicSurge: "69-72" }
    }
};

if (existing) {
    await existing.update({
        disabled: false,
        description: effectData.description,
        duration: effectData.duration,
        start: effectData.start,
        flags: effectData.flags
    });
} else {
    await targetActor.createEmbeddedDocuments("ActiveEffect", [effectData]);
}

const fxFile = "jb2a.icon.fear.orange";
if (game.modules.get("sequencer")?.active && targetToken && Sequencer?.Database?.entryExists?.(fxFile)) {
    new Sequence()
        .effect()
        .file(fxFile)
        .attachTo(targetToken)
        .scaleToObject(1.4)
        .fadeOut(400)
        .play();
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: targetToken?.document }),
    content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [69-72]:</strong> Shadows lash out from ${foundry.utils.escapeHTML(targetActor.name)}'s own magic — they have the <strong>Frightened</strong> condition until the end of their next turn.</p></div>`
});
