/**
 * Wild Magic Surge [81-84] — Blinding Radiance (Foundry v14 ActiveEffect V2)
 * Applies a 1-minute (10-round) ActiveEffect driven by DAE macro.execute ("on"/"off" lifecycle)
 * to illuminate a 30-ft bright light aura and blind creatures ending their turn within 5 feet,
 * restoring original lighting and removing hooks cleanly upon expiration.
 */

const COMPENDIUM_MACRO_UUID = "Compendium.bakana-enhanced-tables.action-macros.Macro.BETWmsCb21Light0";

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
const targetToken = token ?? bet?.caster?.object ?? targetActor?.getActiveTokens?.(true, false)?.[0] ?? null;

if (!targetActor) {
    ui.notifications.warn("Wild Magic [81-84]: No valid actor found to apply the effect.");
    return;
}

const activeCombat = game.combat?.started ? game.combat : null;
const targetCombatant = activeCombat?.getCombatantsByActor?.(targetActor)?.[0] ?? null;
const effectName = "Wild Magic: Blinding Radiance";
const existing = targetActor.effects.find((e) => e.name === effectName);

// Preserve original pre-radiance lighting if refreshing an already-active effect
const existingOriginalLight = existing?.getFlag("world", "originalLight") ?? null;
const originalLight = existingOriginalLight ?? (targetToken?.document?.light?.toObject
    ? targetToken.document.light.toObject()
    : (targetToken?.document?.light ? foundry.utils.deepClone(targetToken.document.light) : null));

const changes = [
    {
        key: "macro.execute",
        type: "custom",
        value: COMPENDIUM_MACRO_UUID,
        priority: 20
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
    img: "icons/magic/light/explosion-star-large-orange.webp",
    description: "<p>You radiate 30-foot Bright Light for 1 minute. Any creature ending its turn within 5 feet of you is Blinded until the end of its next turn.</p>",
    origin: bet?.table?.uuid ?? targetActor.uuid,
    disabled: false,
    duration: activeCombat
        ? { value: 10, units: "rounds", expired: false }
        : { value: 60, units: "seconds", expired: false },
    start,
    system: { changes },
    flags: {
        world: {
            wildMagicBrightLight: true,
            originalLight,
            tokenId: targetToken?.id ?? null,
            sceneId: targetToken?.scene?.id ?? canvas?.scene?.id ?? null
        },
        dae: {
            stackable: "noneName",
            transfer: false
        },
        "bakana-enhanced-tables": { wildMagicSurge: "81-84" }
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

// Graceful lighting fallback if DAE is not active to run macro.execute("on")
if (!game.modules.get("dae")?.active && targetToken?.document) {
    await targetToken.document.update({
        light: {
            bright: 30,
            dim: Math.max(targetToken.document.light?.dim ?? 0, 30),
            color: "#fff5cc",
            alpha: 0.45,
            animation: { type: "pulse", speed: 3, intensity: 3 }
        }
    });
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: targetToken?.document }),
    content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [81-84]:</strong> ${foundry.utils.escapeHTML(targetActor.name)} erupts with dazzling radiance! For 1 minute they shed <strong>30-foot Bright Light</strong>, and any creature ending its turn within <strong>5 feet</strong> is <strong>Blinded</strong> until the end of its next turn.</p></div>`
});
