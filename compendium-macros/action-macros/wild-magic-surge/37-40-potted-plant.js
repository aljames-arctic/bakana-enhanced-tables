/**
 * Wild Magic Surge [37-40] — Potted Plant
 * Applies "Wild Magic: Potted Plant" until the start of the caster's next turn
 * (Incapacitated + Vulnerability to all damage), wired to MidiQOL OnUse (isDamaged)
 * so dropping to 0 HP breaks the pot and reverts immediately.
 */

const BREAK_MACRO_UUID = "Compendium.bakana-enhanced-tables.action-macros.Macro.BETWmsCb10Plant0";

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
if (!targetActor) return;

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
            mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM,
            priority: 20,
            value: "1"
        }
    ]
    : ALL_DAMAGE_TYPES.map((dmgType) => ({
        key: "system.traits.dv.value",
        mode: CONST.ACTIVE_EFFECT_MODES.ADD,
        priority: 20,
        value: dmgType
    }));

const effectName = "Wild Magic: Potted Plant";
const existing = targetActor.effects.find((e) => e.name === effectName);

const effectData = {
    name: effectName,
    img: "icons/consumables/plants/leaf-sprout-green.webp",
    description: "<p>Transformed into a potted plant until the start of your next turn: Incapacitated and Vulnerable to all damage. Dropping to 0 HP breaks the pot and reverts your form.</p>",
    origin: bet?.table?.uuid ?? targetActor.uuid,
    statuses: ["incapacitated"],
    duration: {
        turns: 1,
        startRound: game.combat?.round ?? null,
        startTurn: game.combat?.turn ?? null,
        startTime: game.time.worldTime
    },
    changes: [
        ...vulnChanges,
        {
            key: "flags.midi-qol.onUseMacroName",
            mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM,
            value: `${BREAK_MACRO_UUID},isDamaged`,
            priority: 20
        }
    ],
    flags: {
        core: { statusId: "incapacitated" },
        dae: {
            stackable: "noneName",
            specialDuration: ["turnStart"],
            transfer: false
        },
        "bakana-enhanced-tables": { wildMagicSurge: "37-40" }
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

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: token?.document }),
    content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [37-40]:</strong> ${foundry.utils.escapeHTML(targetActor.name)} turns into a <strong>potted plant</strong> until the start of their next turn (Incapacitated, Vulnerable to all damage; reverts at 0 HP).</p></div>`
});
