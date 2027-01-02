/**
 * Wild Magic Surge [33-36] — All-Damage Resistance
 * Applies a 1-minute (10-round) ActiveEffect granting resistance to all standard D&D 5e damage types.
 */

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
            name: "Wild Magic: Resistance to All Damage",
            img: "icons/svg/aura.svg",
            description: "<p>You have Resistance to all damage for 1 minute.</p>",
            duration: {
                rounds: 10,
                seconds: 60,
                startRound: game.combat?.round,
                startTurn: game.combat?.turn,
                startTime: game.time.worldTime
            },
            changes: ALL_DAMAGE_TYPES.map((dmgType) => ({
                key: "system.traits.dr.value",
                mode: CONST.ACTIVE_EFFECT_MODES.ADD,
                value: dmgType
            })),
            flags: {
                dae: {
                    stackable: "noneName",
                    transfer: false
                },
                "bakana-enhanced-tables": { wildMagicSurge: "33-36" }
            }
        }
    ]);
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document }),
    content: `<p><strong>Wild Magic Surge [33-36]:</strong> ${casterName} gains <strong>Resistance to all damage</strong> for 1 minute.</p>`
});
