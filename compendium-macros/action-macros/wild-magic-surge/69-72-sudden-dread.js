/**
 * Wild Magic Surge [69-72] — Sudden Dread
 * Applies the Frightened condition until the end of the caster's next turn (DAE turnEnd).
 */

const casterActor = actor ?? token?.actor ?? null;
const casterName = foundry.utils.escapeHTML(casterActor?.name ?? bet?.caster?.name ?? "The caster");

if (casterActor) {
    await casterActor.createEmbeddedDocuments("ActiveEffect", [
        {
            name: "Wild Magic: Sudden Dread",
            img: "icons/svg/hazard.svg",
            description: "<p>Frightened until the end of your next turn (GM chooses the source of fear).</p>",
            duration: {
                rounds: 1,
                turns: 1,
                seconds: 6,
                startRound: game.combat?.round,
                startTurn: game.combat?.turn,
                startTime: game.time.worldTime
            },
            statuses: ["frightened"],
            flags: {
                dae: {
                    stackable: "noneName",
                    specialDuration: ["turnEnd"],
                    transfer: false
                },
                "bakana-enhanced-tables": { wildMagicSurge: "69-72" }
            }
        }
    ]);
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document }),
    content: `<p><strong>Wild Magic Surge [69-72]:</strong> ${casterName} is <strong>Frightened</strong> until the end of their next turn (GM determines the source of fear).</p>`
});
