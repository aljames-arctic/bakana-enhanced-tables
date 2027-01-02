/**
 * Wild Magic Surge [37-40] — Potted Plant
 * Applies "Wild Magic: Potted Plant" until start of next turn (Incapacitated + All-Damage Vulnerability),
 * wired to MidiQOL OnUse (isDamaged) so dropping to 0 HP breaks the pot and reverts immediately.
 */

const BREAK_MACRO_UUID = "Compendium.bakana-enhanced-tables.action-macros.Macro.BETWmsCb10Plant0";
const casterActor = actor ?? token?.actor ?? null;
const casterName = foundry.utils.escapeHTML(casterActor?.name ?? bet?.caster?.name ?? "The caster");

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

if (casterActor) {
    await casterActor.createEmbeddedDocuments("ActiveEffect", [
        {
            name: "Wild Magic: Potted Plant",
            img: "icons/svg/hazard.svg",
            description: "<p>Transformed into a potted plant until the start of your next turn: Incapacitated and Vulnerable to all damage. Dropping to 0 HP breaks the pot and restores your form.</p>",
            duration: {
                rounds: 1,
                turns: 1,
                seconds: 6,
                startRound: game.combat?.round,
                startTurn: game.combat?.turn,
                startTime: game.time.worldTime
            },
            statuses: ["incapacitated"],
            changes: [
                ...ALL_DAMAGE_TYPES.map((dmgType) => ({
                    key: "system.traits.dv.value",
                    mode: CONST.ACTIVE_EFFECT_MODES.ADD,
                    value: dmgType
                })),
                {
                    key: "flags.midi-qol.onUseMacroName",
                    mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM,
                    value: `${BREAK_MACRO_UUID}, isDamaged`
                }
            ],
            flags: {
                dae: {
                    stackable: "noneName",
                    specialDuration: ["turnStart"],
                    transfer: false
                },
                "bakana-enhanced-tables": { wildMagicSurge: "37-40" }
            }
        }
    ]);
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document }),
    content: `<p><strong>Wild Magic Surge [37-40]:</strong> ${casterName} turns into a <strong>potted plant</strong> until the start of their next turn (Incapacitated, Vulnerable to all damage; reverts immediately at 0 HP).</p>`
});
