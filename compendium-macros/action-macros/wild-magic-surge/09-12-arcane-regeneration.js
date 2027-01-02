/**
 * Wild Magic Surge [09-12] — Arcane Regeneration
 * Applies a 1-minute (10-round) ActiveEffect with MidiQOL OverTime automatically
 * healing 5 HP at the start of each of the caster's turns.
 */

const casterActor = actor ?? token?.actor ?? null;
const casterName = foundry.utils.escapeHTML(casterActor?.name ?? bet?.caster?.name ?? "The caster");

if (casterActor) {
    await casterActor.createEmbeddedDocuments("ActiveEffect", [
        {
            name: "Wild Magic: Arcane Regeneration",
            img: "icons/svg/aura.svg",
            description: "<p>Regain 5 Hit Points at the start of each of your turns for 1 minute.</p>",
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
                    value: "turn=start, damageRoll=5, damageType=healing, label=Wild Magic Regeneration"
                }
            ],
            flags: {
                dae: {
                    stackable: "noneName",
                    transfer: false
                },
                "bakana-enhanced-tables": { wildMagicSurge: "09-12" }
            }
        }
    ]);
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document }),
    content: `<p><strong>Wild Magic Surge [09-12]:</strong> ${casterName} regains <strong>5 Hit Points</strong> at the start of each turn for 1 minute.</p>`
});
