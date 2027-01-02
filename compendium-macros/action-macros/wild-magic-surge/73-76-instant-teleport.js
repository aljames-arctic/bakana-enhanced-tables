/**
 * Wild Magic Surge [73-76] — Instant Teleport
 * Allows the caster to immediately teleport up to 60 feet to a visible unoccupied space.
 */

const casterActor = actor ?? token?.actor ?? null;
const casterName = foundry.utils.escapeHTML(casterActor?.name ?? bet?.caster?.name ?? "The caster");

ui.notifications.info(`Wild Magic Surge: ${casterActor?.name ?? "Caster"} may teleport up to 60 feet!`);

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document }),
    content: `<p><strong>Wild Magic Surge [73-76]:</strong> ${casterName} immediately teleports up to <strong>60 feet</strong> to an unoccupied space they can see.</p>`
});
