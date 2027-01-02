/**
 * Wild Magic Surge [25-28] — Astral Jaunt (Foundry v14 ActiveEffect V2)
 * Hides the caster token and applies an ActiveEffect lasting until the end of the caster's
 * next turn, wired to DAE macro.execute to restore the token's saved position and visibility.
 */

const RETURN_MACRO_UUID = "Compendium.bakana-enhanced-tables.action-macros.Macro.BETWmsCb07Astral";

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
const targetToken = token ?? bet?.caster?.object ?? targetActor?.getActiveTokens?.(true, false)?.[0] ?? null;
if (!targetActor) return;

const effectName = "Wild Magic: Astral Jaunt";
const existing = targetActor.effects.find((e) => e.name === effectName);

// Preserve original saved position/visibility if refreshing an already-active Astral Jaunt
const existingSavedPos = existing?.getFlag("world", "savedPos") ?? null;
const savedPos = existingSavedPos ?? (targetToken?.document
    ? {
        x: targetToken.document.x,
        y: targetToken.document.y,
        hidden: targetToken.document.hidden
    }
    : null);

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
    disabled: false,
    duration,
    start,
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
        disabled: false,
        description: effectData.description,
        duration: effectData.duration,
        start: effectData.start,
        "system.changes": changes,
        flags: effectData.flags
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
