/**
 * Wild Magic Surge [37-40] — Potted Plant (Foundry v14 ActiveEffect V2 + dnd5e transformInto)
 * Transforms the caster and active token into the bundled Potted Plant form using dnd5e's native
 * Actor5e#transformInto API while preserving HP/Temp HP, and applies "Wild Magic: Potted Plant"
 * until the start of the caster's next turn (or immediately if HP drops to 0).
 * On expiration or 0-HP break, the callback reverts the token back to its original form with the
 * exact HP the actor had as a potted plant right before reverting.
 */

const REVERT_MACRO_UUID = "Compendium.bakana-enhanced-tables.action-macros.Macro.BETWmsCb10Plant0";
const PLANT_ACTOR_UUID = "Compendium.bakana-enhanced-tables.actors.Actor.BETActWmsPlant00";
const PLANT_ACTOR_NAME = "Potted Plant";

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
const targetToken = token ?? bet?.caster?.object ?? targetActor?.getActiveTokens?.(true, false)?.[0] ?? null;
if (!targetActor) return;

const activeCombat = game.combat?.started ? game.combat : null;
const targetCombatant = activeCombat?.getCombatantsByActor?.(targetActor)?.[0] ?? null;
const targetTurnIdx = targetCombatant
    ? activeCombat.turns.findIndex((c) => c.id === targetCombatant.id)
    : -1;
const hasUpcomingTurnThisRound = Boolean(
    activeCombat && targetTurnIdx >= 0 && targetTurnIdx > (activeCombat.turn ?? -1)
);

const originalName = targetActor.name;
const originalActorId = targetActor.isPolymorphed
    ? (targetActor.getFlag("dnd5e", "originalActor") ?? targetActor.id)
    : targetActor.id;

// Transform the caster & placed token into a Potted Plant via dnd5e native transformation API
let effectiveActor = targetActor;
let didTransform = false;

if (!targetActor.isPolymorphed && targetActor.transformInto) {
    const plantSource = game.actors?.getName(PLANT_ACTOR_NAME) ?? await foundry.utils.fromUuid(PLANT_ACTOR_UUID);
    if (plantSource) {
        const TransformSettingClass = dnd5e?.dataModels?.settings?.TransformationSetting;
        const transformSettings = TransformSettingClass
            ? new TransformSettingClass({
                keep: new Set(["hp", "tempHP"]),
                merge: new Set(),
                effects: new Set(["origin", "otherOrigin", "spell"]),
                other: new Set(),
                transformTokens: true
            })
            : undefined;

        await targetActor.transformInto(plantSource, transformSettings, { renderSheet: false });
        didTransform = true;

        // Resolve the newly transformed Actor (token.document.actor updates for both linked PCs and unlinked NPCs)
        const liveTokenDoc = targetToken?.document?.id
            ? canvas?.scene?.tokens?.get(targetToken.document.id)
            : null;
        if (liveTokenDoc?.actor) {
            effectiveActor = liveTokenDoc.actor;
        } else if (!targetActor.isToken) {
            effectiveActor = game.actors.find(
                (a) => a.isPolymorphed && a.getFlag("dnd5e", "originalActor") === targetActor.id
            ) ?? targetActor;
        }
    }
}

const ALL_DAMAGE_TYPES = [
    "acid",
    "bludgeoning",
    "cold",
    "fire",
    "force",
    "lightning",
    "necrotic",
    "piercing",
    "poison",
    "psychic",
    "radiant",
    "slashing",
    "thunder"
];

const useDaeAllKey = Boolean(game.modules.get("dae")?.active || game.modules.get("midi-qol")?.active);
const vulnChanges = useDaeAllKey
    ? [
        {
            key: "system.traits.dv.all",
            type: "custom",
            priority: 20,
            value: "1"
        }
    ]
    : ALL_DAMAGE_TYPES.map((dmgType) => ({
        key: "system.traits.dv.value",
        type: "add",
        priority: 20,
        value: dmgType
    }));

const changes = [
    ...vulnChanges,
    {
        key: "macro.execute",
        type: "custom",
        value: REVERT_MACRO_UUID,
        priority: 20
    },
    {
        key: "flags.midi-qol.onUseMacroName",
        type: "custom",
        value: `${REVERT_MACRO_UUID},isDamaged`,
        priority: 20
    }
];

const effectName = "Wild Magic: Potted Plant";
const existing = effectiveActor.effects.find((e) => e.name === effectName);

const duration = activeCombat
    ? (hasUpcomingTurnThisRound
        ? { value: targetTurnIdx - activeCombat.turn, units: "turns", expiry: "turnStart", expired: false }
        : { value: 1, units: "rounds", expiry: "turnStart", expired: false })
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

const effectData = {
    name: effectName,
    img: "icons/magic/nature/plant-sprout-snow-green.webp",
    description: "<p>Transformed into a potted plant until the start of your next turn: Incapacitated and Vulnerable to all damage. Dropping to 0 HP breaks the pot and reverts your form with your current HP preserved.</p>",
    origin: bet?.table?.uuid ?? effectiveActor.uuid,
    statuses: ["incapacitated"],
    disabled: false,
    duration,
    start,
    system: { changes },
    flags: {
        core: { statusId: "incapacitated" },
        world: {
            wildMagicPottedPlant: true,
            originalActorId
        },
        dae: {
            stackable: "noneName",
            transfer: false
        },
        "bakana-enhanced-tables": { wildMagicSurge: "37-40" }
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
    await effectiveActor.createEmbeddedDocuments("ActiveEffect", [effectData]);
}

const formNote = didTransform
    ? "token transformed; auto-reverts with current HP preserved on turn start or at 0 HP"
    : "Incapacitated, Vulnerable to all damage; reverts at 0 HP";

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: effectiveActor, token: targetToken?.document }),
    content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [37-40]:</strong> ${foundry.utils.escapeHTML(originalName)} turns into a <strong>potted plant</strong> until the start of their next turn (${formNote}).</p></div>`
});
