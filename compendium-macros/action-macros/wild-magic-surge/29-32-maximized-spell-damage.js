/**
 * Wild Magic Surge [29-32] — Maximized Spell Damage
 * Applies a 1-minute (10-round) ActiveEffect wired to MidiQOL OnUse (postDamageRoll)
 * maximizing every damage die on the caster's next damaging spell.
 */

const ONUSE_MACRO_UUID = "Compendium.bakana-enhanced-tables.action-macros.Macro.BETWmsCb08MaxDmg";
const casterActor = actor ?? token?.actor ?? null;
const casterName = foundry.utils.escapeHTML(casterActor?.name ?? bet?.caster?.name ?? "The caster");

if (casterActor) {
    await casterActor.createEmbeddedDocuments("ActiveEffect", [
        {
            name: "Wild Magic: Maximized Spell",
            img: "icons/svg/fire.svg",
            description: "<p>Your next damaging spell cast within 1 minute deals maximum possible damage on every damage die.</p>",
            duration: {
                rounds: 10,
                seconds: 60,
                startRound: game.combat?.round,
                startTurn: game.combat?.turn,
                startTime: game.time.worldTime
            },
            changes: [
                {
                    key: "flags.midi-qol.onUseMacroName",
                    mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM,
                    value: `${ONUSE_MACRO_UUID}, postDamageRoll`
                }
            ],
            flags: {
                world: { wildMagicMaxDamage: true },
                dae: {
                    stackable: "noneName",
                    transfer: false
                },
                "bakana-enhanced-tables": { wildMagicSurge: "29-32" }
            }
        }
    ]);
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document }),
    content: `<p><strong>Wild Magic Surge [29-32]:</strong> The next damaging spell ${casterName} casts within 1 minute deals <strong>maximum damage</strong> on all damage dice.</p>`
});
