/**
 * Wild Magic Surge [53-56] — Extra Action
 * Applies a turn-end reminder ActiveEffect and announces one additional Action on this turn.
 */

const casterActor = actor ?? token?.actor ?? null;
const casterName = foundry.utils.escapeHTML(casterActor?.name ?? bet?.caster?.name ?? "The caster");

if (casterActor) {
    await casterActor.createEmbeddedDocuments("ActiveEffect", [
        {
            name: "Wild Magic: Extra Action",
            img: "icons/svg/lightning.svg",
            description: "<p>You may take one additional Action on this turn.</p>",
            duration: {
                turns: 1,
                startRound: game.combat?.round,
                startTurn: game.combat?.turn,
                startTime: game.time.worldTime
            },
            flags: {
                dae: {
                    stackable: "noneName",
                    specialDuration: ["turnEnd"],
                    transfer: false
                },
                "bakana-enhanced-tables": { wildMagicSurge: "53-56" }
            }
        }
    ]);
}

ui.notifications.info(`Wild Magic Surge: ${casterActor?.name ?? "Caster"} gains one extra Action this turn!`);

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document }),
    content: `<p><strong>Wild Magic Surge [53-56]:</strong> ${casterName} gains <strong>one extra Action</strong> on this turn!</p>`
});
