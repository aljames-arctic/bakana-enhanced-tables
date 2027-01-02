/**
 * Wild Magic Surge [77-80] — Random Poisoning (Foundry v14 ActiveEffect V2)
 * Picks a random living creature within 60 feet on the active canvas, rolls 1d4 hours,
 * and applies the Poisoned condition ActiveEffect with optional JB2A visual polish.
 */

const casterActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
const casterToken = token ?? bet?.caster?.object ?? casterActor?.getActiveTokens?.(true, false)?.[0] ?? null;

if (!casterToken) {
    ui.notifications.warn("Wild Magic [77-80]: No triggering token found on the canvas to measure 60 feet.");
    return;
}

const candidates = (canvas?.tokens?.placeables ?? []).filter((t) => {
    if (!t.actor) return false;
    if (t.id === casterToken.id) return false;
    if (t.actor.system?.attributes?.hp?.value === 0) return false;
    if (!canvas.grid?.measurePath) return true;

    const distance = canvas.grid.measurePath([casterToken.center, t.center])?.distance ?? Infinity;
    return distance <= 60;
});

if (candidates.length === 0) {
    await ChatMessage.create({
        speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: casterToken.document }),
        content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [77-80]:</strong> Toxic spores burst from ${foundry.utils.escapeHTML(casterActor?.name ?? casterToken.name)}, but no other creatures are within 60 feet.</p></div>`
    });
    return;
}

const targetToken = candidates[Math.floor(Math.random() * candidates.length)];
const targetActor = targetToken.actor;

const hourRoll = await new Roll("1d4").evaluate();
const hours = hourRoll.total;
const seconds = hours * 3600;

const effectName = "Wild Magic: Poisoned";
const existing = targetActor.effects.find((e) => e.name === effectName);

const effectData = {
    name: effectName,
    img: "icons/skills/toxins/poison-bottle-corked-fire-green.webp",
    description: `<p>Poisoned for ${hours} ${hours === 1 ? "hour" : "hours"} (1d4) from a Wild Magic Surge.</p>`,
    origin: bet?.table?.uuid ?? casterActor?.uuid,
    statuses: ["poisoned"],
    disabled: false,
    duration: { value: seconds, units: "seconds", expired: false },
    start: {
        combat: null,
        combatant: null,
        round: null,
        turn: null,
        time: game.time.worldTime
    },
    system: { changes: [] },
    flags: {
        core: {
            statusId: "poisoned"
        },
        dae: {
            stackable: "noneName",
            transfer: false
        },
        "bakana-enhanced-tables": { wildMagicSurge: "77-80" }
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

const fxFile = "jb2a.smoke.puff.centered.dark_green.0";
if (game.modules.get("sequencer")?.active && Sequencer?.Database?.entryExists?.(fxFile)) {
    new Sequence()
        .effect()
        .file(fxFile)
        .attachTo(targetToken)
        .scaleToObject(1.5)
        .fadeOut(500)
        .play();
}

await hourRoll.toMessage({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: casterToken.document }),
    flavor: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [77-80]:</strong> A noxious cloud lashes out from ${foundry.utils.escapeHTML(casterActor?.name ?? casterToken.name)}! <strong>${foundry.utils.escapeHTML(targetToken.name)}</strong> is <strong>Poisoned</strong> for <strong>${hours} ${hours === 1 ? "hour" : "hours"}</strong>.</p></div>`
});
