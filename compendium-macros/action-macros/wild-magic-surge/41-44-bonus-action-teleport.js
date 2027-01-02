/**
 * Wild Magic Surge [41-44] — Bonus Action Teleport
 * Applies a 1-minute (10-round) effect allowing a 20-foot teleport as a Bonus Action each turn.
 */

const casterActor = actor ?? token?.actor ?? null;
const casterName = foundry.utils.escapeHTML(casterActor?.name ?? bet?.caster?.name ?? "The caster");

if (casterActor) {
    await casterActor.createEmbeddedDocuments("ActiveEffect", [
        {
            name: "Wild Magic: Bonus Action Teleport",
            img: "icons/magic/movement/trail-streak-zigzag-teal.webp",
            description: "<p>For 1 minute, you can teleport up to 20 feet as a Bonus Action on each of your turns.</p>",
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
                "bakana-enhanced-tables": { wildMagicSurge: "41-44" }
            }
        }
    ]);
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document }),
    content: `<p><strong>Wild Magic Surge [41-44]:</strong> For 1 minute, ${casterName} can teleport up to <strong>20 feet as a Bonus Action</strong> on each turn.</p>`
});
