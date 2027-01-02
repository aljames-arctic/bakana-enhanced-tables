/**
 * Wild Magic Surge [21-24] — Quickened Casting
 * Applies a 1-minute (10-round) effect changing Action spells to Bonus Action casting time.
 */

const casterActor = actor ?? token?.actor ?? null;
const casterName = foundry.utils.escapeHTML(casterActor?.name ?? bet?.caster?.name ?? "The caster");

if (casterActor) {
    await casterActor.createEmbeddedDocuments("ActiveEffect", [
        {
            name: "Wild Magic: Quickened Spells",
            img: "icons/svg/lightning.svg",
            description: "<p>For 1 minute, your spells with a casting time of 1 Action have a casting time of 1 Bonus Action.</p>",
            duration: {
                rounds: 10,
                seconds: 60,
                startRound: game.combat?.round,
                startTurn: game.combat?.turn,
                startTime: game.time.worldTime
            },
            flags: {
                dae: {
                    stackable: "noneName",
                    transfer: false
                },
                "bakana-enhanced-tables": { wildMagicSurge: "21-24" }
            }
        }
    ]);
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document }),
    content: `<p><strong>Wild Magic Surge [21-24]:</strong> For 1 minute, ${casterName}'s Action spells have a casting time of <strong>1 Bonus Action</strong>.</p>`
});
