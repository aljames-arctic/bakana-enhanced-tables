/**
 * Wild Magic Surge [49-52] — Spectral Shield
 * Applies a 1-minute (10-round) ActiveEffect granting +2 AC and wiring MidiQOL OnUse (isTargeted)
 * to automatically block Magic Missile targeting the caster.
 */

const SHIELD_MACRO_UUID = "Compendium.bakana-enhanced-tables.action-macros.Macro.BETWmsCb13Shield";
const casterActor = actor ?? token?.actor ?? null;
const casterName = foundry.utils.escapeHTML(casterActor?.name ?? bet?.caster?.name ?? "The caster");

if (casterActor) {
    await casterActor.createEmbeddedDocuments("ActiveEffect", [
        {
            name: "Wild Magic: Spectral Shield",
            img: "icons/skills/melee/swords-parry-block-blue.webp",
            description: "<p>A floating spectral shield grants +2 AC and immunity to Magic Missile for 1 minute.</p>",
            duration: {
                rounds: 10,
                seconds: 60,
                startRound: game.combat?.round,
                startTurn: game.combat?.turn,
                startTime: game.time.worldTime
            },
            changes: [
                {
                    key: "system.attributes.ac.bonus",
                    mode: CONST.ACTIVE_EFFECT_MODES.ADD,
                    value: "2"
                },
                {
                    key: "flags.midi-qol.onUseMacroName",
                    mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM,
                    value: `${SHIELD_MACRO_UUID}, isTargeted`
                }
            ],
            flags: {
                dae: {
                    stackable: "noneName",
                    transfer: false
                },
                "bakana-enhanced-tables": { wildMagicSurge: "49-52" }
            }
        }
    ]);
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document }),
    content: `<p><strong>Wild Magic Surge [49-52]:</strong> A spectral shield protects ${casterName} for 1 minute (<strong>+2 AC</strong> and automatic immunity to <em>Magic Missile</em>).</p>`
});
