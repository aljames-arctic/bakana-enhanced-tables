/**
 * Wild Magic Surge [61-64] — Fiery Touch
 * Applies a 1-minute (10-round) effect igniting unattended flammable nonmagical objects on touch (1d4 Fire).
 */

const casterActor = actor ?? token?.actor ?? null;
const casterName = foundry.utils.escapeHTML(casterActor?.name ?? bet?.caster?.name ?? "The caster");

if (casterActor) {
    await casterActor.createEmbeddedDocuments("ActiveEffect", [
        {
            name: "Wild Magic: Fiery Touch",
            img: "icons/svg/fire.svg",
            description: "<p>For 1 minute, unattended flammable nonmagical objects you touch ignite, taking 1d4 Fire damage and burning.</p>",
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
                "bakana-enhanced-tables": { wildMagicSurge: "61-64" }
            }
        }
    ]);
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document }),
    content: `<p><strong>Wild Magic Surge [61-64]:</strong> For 1 minute, unattended nonmagical flammable objects ${casterName} touches ignite (<strong>1d4 Fire</strong> damage, burning).</p>`
});
