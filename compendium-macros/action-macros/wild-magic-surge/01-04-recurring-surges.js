/**
 * Wild Magic Surge [01-04] — Recurring Surges
 * Applies a 1-minute (10-round) ActiveEffect with MidiQOL OverTime (turn=start)
 * triggering the Surge Loop callback macro each turn (ignoring 01-04).
 */

const LOOP_MACRO_UUID = "Compendium.bakana-enhanced-tables.action-macros.Macro.BETWmsCb01Loop00";
const casterActor = actor ?? token?.actor ?? null;
const casterName = foundry.utils.escapeHTML(casterActor?.name ?? bet?.caster?.name ?? "The caster");

if (casterActor) {
    await casterActor.createEmbeddedDocuments("ActiveEffect", [
        {
            name: "Wild Magic: Surge Loop",
            img: "icons/svg/aura.svg",
            description: "<p>Roll on the Wild Magic Surge table at the start of each of your turns for 1 minute, ignoring results of 01-04.</p>",
            duration: {
                rounds: 10,
                seconds: 60,
                startRound: game.combat?.round,
                startTurn: game.combat?.turn,
                startTime: game.time.worldTime
            },
            changes: [
                {
                    key: "flags.midi-qol.OverTime",
                    mode: CONST.ACTIVE_EFFECT_MODES.OVERRIDE,
                    value: `turn=start, label=Wild Magic Surge Loop, macro=${LOOP_MACRO_UUID}`
                }
            ],
            flags: {
                dae: {
                    stackable: "noneName",
                    transfer: false
                },
                "bakana-enhanced-tables": { wildMagicSurge: "01-04" }
            }
        }
    ]);
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document }),
    content: `<p><strong>Wild Magic Surge [01-04]:</strong> ${casterName} must roll on the Wild Magic Surge table at the start of each turn for 1 minute (ignoring 01-04).</p>`
});
