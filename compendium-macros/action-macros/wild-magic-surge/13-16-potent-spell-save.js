/**
 * Wild Magic Surge [13-16] — Potent Spell Save
 * Applies a 1-minute (10-round) ActiveEffect wired to MidiQOL OnUse (preCheckSaves)
 * forcing Disadvantage on saves against the caster's next saving-throw spell.
 */

const ONUSE_MACRO_UUID = "Compendium.bakana-enhanced-tables.action-macros.Macro.BETWmsCb04Potent";
const casterActor = actor ?? token?.actor ?? null;
const casterName = foundry.utils.escapeHTML(casterActor?.name ?? bet?.caster?.name ?? "The caster");

if (casterActor) {
    await casterActor.createEmbeddedDocuments("ActiveEffect", [
        {
            name: "Wild Magic: Potent Surge",
            img: "icons/svg/target.svg",
            description: "<p>Creatures have Disadvantage on saving throws against the next saving-throw spell you cast within 1 minute.</p>",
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
                    value: `${ONUSE_MACRO_UUID}, preCheckSaves`
                }
            ],
            flags: {
                world: { wildMagicDisadvSave: true },
                dae: {
                    stackable: "noneName",
                    transfer: false
                },
                "bakana-enhanced-tables": { wildMagicSurge: "13-16" }
            }
        }
    ]);
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document }),
    content: `<p><strong>Wild Magic Surge [13-16]:</strong> Targets have <strong>Disadvantage</strong> on saving throws against the next saving-throw spell ${casterName} casts within 1 minute.</p>`
});
