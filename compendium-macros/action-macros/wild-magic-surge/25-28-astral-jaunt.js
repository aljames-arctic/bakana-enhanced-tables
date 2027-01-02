/**
 * Wild Magic Surge [25-28] — Astral Jaunt (Foundry v14 ActiveEffect V2)
 * Hides the caster token and applies an ActiveEffect expiring at targetEnd
 * wired to DAE macro.execute that restores the token's saved position and visibility on expiration.
 */

const RETURN_MACRO_UUID = "Compendium.bakana-enhanced-tables.action-macros.Macro.BETWmsCb07Astral";

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
const targetToken = token ?? bet?.caster?.object ?? targetActor?.getActiveTokens?.(true, false)?.[0] ?? null;
if (!targetActor) return;

const savedPos = targetToken?.document
    ? {
        x: targetToken.document.x,
        y: targetToken.document.y,
        hidden: targetToken.document.hidden
    }
    : null;

const inCombat = Boolean(game.combat?.started);
const effectName = "Wild Magic: Astral Jaunt";
const existing = targetActor.effects.find((e) => e.name === effectName);

const changes = targetToken?.document
    ? [
        {
            key: "macro.execute",
            type: "custom",
            value: RETURN_MACRO_UUID,
            priority: 20
        }
    ]
    : [];

const effectData = {
    name: effectName,
    img: "icons/magic/control/debuff-energy-hold-pink.webp",
    description: "<p>Transported to the Astral Plane until the end of your next turn, then return to your previous space (or the nearest unoccupied space).</p>",
    origin: bet?.table?.uuid ?? targetActor.uuid,
    duration: inCombat
        ? { value: 1, units: "rounds", expiry: "targetEnd" }
        : { value: 6, units: "seconds" },
    start: {
        round: game.combat?.round ?? null,
        turn: game.combat?.turn ?? null,
        time: game.time.worldTime
    },
    system: { changes },
    flags: {
        world: {
            savedPos,
            tokenUuid: targetToken?.document?.uuid ?? null
        },
        dae: {
            stackable: "noneName",
            transfer: false
        },
        "bakana-enhanced-tables": { wildMagicSurge: "25-28" }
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

if (targetToken?.document) {
    await targetToken.document.update({ hidden: true });
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: targetToken?.document }),
    content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [25-28]:</strong> ${foundry.utils.escapeHTML(targetActor.name)} shifts to the <strong>Astral Plane</strong> until the end of their next turn (token hidden; auto-restores on expiration).</p></div>`
});
