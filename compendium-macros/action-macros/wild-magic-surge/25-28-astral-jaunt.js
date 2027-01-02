/**
 * Wild Magic Surge [25-28] — Astral Jaunt
 * Hides the caster token and applies a DAE ActiveEffect (specialDuration: turnEnd)
 * that automatically restores the token's saved position and visibility on expiration.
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

const effectName = "Wild Magic: Astral Jaunt";
const existing = targetActor.effects.find((e) => e.name === effectName);

const effectData = {
    name: effectName,
    img: "icons/magic/air/fog-gas-smoke-swirling-purple.webp",
    description: "<p>Transported to the Astral Plane until the end of your next turn, then return to your previous space (or the nearest unoccupied space).</p>",
    origin: bet?.table?.uuid ?? targetActor.uuid,
    duration: {
        turns: 1,
        startRound: game.combat?.round ?? null,
        startTurn: game.combat?.turn ?? null,
        startTime: game.time.worldTime
    },
    changes: targetToken?.document
        ? [
            {
                key: "macro.execute",
                mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM,
                value: RETURN_MACRO_UUID,
                priority: 20
            }
        ]
        : [],
    flags: {
        world: {
            savedPos,
            tokenUuid: targetToken?.document?.uuid ?? null
        },
        dae: {
            stackable: "noneName",
            specialDuration: ["turnEnd"],
            transfer: false
        },
        "bakana-enhanced-tables": { wildMagicSurge: "25-28" }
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

if (targetToken?.document) {
    await targetToken.document.update({ hidden: true });
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: targetToken?.document }),
    content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [25-28]:</strong> ${foundry.utils.escapeHTML(targetActor.name)} shifts to the <strong>Astral Plane</strong> until the end of their next turn (token hidden; auto-restores on expiration).</p></div>`
});
