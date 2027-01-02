/**
 * Wild Magic Surge [69-72] — Sudden Dread (Frightened)
 * Applies the Frightened condition until the end of the caster's next turn
 * with combat-aware turn/round tracking and optional JB2A visual polish.
 */

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
const targetToken = token ?? bet?.caster?.object ?? targetActor?.getActiveTokens?.(true, false)?.[0] ?? null;
if (!targetActor) {
    ui.notifications.warn("Wild Magic [69-72]: No valid actor found to apply the effect.");
    return;
}

const effectName = "Wild Magic: Frightened";
const existing = targetActor.effects.find((e) => e.name === effectName);

const inCombat = Boolean(game.combat?.started);
const isTargetsTurn = inCombat && game.combat.combatant?.actor?.id === targetActor.id;

const duration = inCombat
    ? {
        rounds: 1,
        turns: isTargetsTurn ? 1 : 0,
        startRound: game.combat.round,
        startTurn: game.combat.turn,
        startTime: game.time.worldTime
    }
    : {
        rounds: 1,
        seconds: 6,
        startTime: game.time.worldTime
    };

const effectData = {
    name: effectName,
    img: "icons/magic/control/fear-fright-white.webp",
    description: "<p>Frightened until the end of your next turn (GM determines the source of fear).</p>",
    origin: bet?.table?.uuid ?? targetActor.uuid,
    statuses: ["frightened"],
    duration,
    changes: [],
    flags: {
        core: {
            statusId: "frightened"
        },
        dae: {
            stackable: "noneName",
            specialDuration: ["turnEnd"],
            transfer: false
        },
        "bakana-enhanced-tables": { wildMagicSurge: "69-72" }
    }
};

if (existing) {
    await existing.update({
        description: effectData.description,
        duration: effectData.duration,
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
