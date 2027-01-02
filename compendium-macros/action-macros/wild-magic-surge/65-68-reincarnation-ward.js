/**
 * Wild Magic Surge [65-68] — Reincarnation Ward
 * Applies a 1-hour ActiveEffect reviving the caster as if by Reincarnate if they die.
 */

const casterActor = actor ?? token?.actor ?? null;
const casterName = foundry.utils.escapeHTML(casterActor?.name ?? bet?.caster?.name ?? "The caster");

if (casterActor) {
    await casterActor.createEmbeddedDocuments("ActiveEffect", [
        {
            name: "Wild Magic: Reincarnation Ward",
            img: "icons/svg/aura.svg",
            description: "<p>If you die within 1 hour, you immediately return to life as if by the Reincarnate spell.</p>",
            duration: {
                seconds: 3600,
                startTime: game.time.worldTime
            },
            flags: {
                dae: {
                    stackable: "noneName",
                    transfer: false
                },
                "bakana-enhanced-tables": { wildMagicSurge: "65-68" }
            }
        }
    ]);
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document }),
    content: `<p><strong>Wild Magic Surge [65-68]:</strong> If ${casterName} dies within the next hour, they immediately revive as if by <em>Reincarnate</em>.</p>`
});
