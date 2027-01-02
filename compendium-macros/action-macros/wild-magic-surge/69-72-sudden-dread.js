/**
 * Wild Magic Surge [69-72] — Sudden Dread / Frightened (Foundry v14 ActiveEffect V2)
 * Applies the Frightened condition until the end of the caster's next turn (targetEnd)
 * with optional JB2A visual polish.
 */

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
const targetToken = token ?? bet?.caster?.object ?? targetActor?.getActiveTokens?.(true, false)?.[0] ?? null;
if (!targetActor) {
    ui.notifications.warn("Wild Magic [69-72]: No valid actor found to apply the effect.");
    return;
}

const inCombat = Boolean(game.combat?.started);
const effectName = "Wild Magic: Frightened";
const existing = targetActor.effects.find((e) => e.name === effectName);

const effectData = {
    name: effectName,
    img: "icons/magic/control/fear-fright-white.webp",
    description: "<p>Frightened until the end of your next turn (GM determines the source of fear).</p>",
    origin: bet?.table?.uuid ?? targetActor.uuid,
    statuses: ["frightened"],
    duration: inCombat
        ? { value: 1, units: "rounds", expiry: "targetEnd" }
        : { value: 6, units: "seconds" },
    start: {
        round: game.combat?.round ?? null,
        turn: game.combat?.turn ?? null,
        time: game.time.worldTime
    },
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
