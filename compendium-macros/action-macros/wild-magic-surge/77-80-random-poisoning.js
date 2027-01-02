/**
 * Wild Magic Surge [77-80] — Random Poisoning
 * Rolls 1d4 hours and applies the Poisoned condition to a random creature within 60 feet.
 */

const casterActor = actor ?? token?.actor ?? null;
const casterName = foundry.utils.escapeHTML(casterActor?.name ?? bet?.caster?.name ?? "The caster");

const durationRoll = await new Roll("1d4").evaluate();
const hours = durationRoll.total;

let chosenToken = null;
if (canvas?.ready && canvas.tokens?.placeables?.length) {
    const within60 = canvas.tokens.placeables.filter((candidate) => {
        if (!candidate?.actor) return false;
        if (token && candidate.id === token.id) return false;
        if (!token?.center || !candidate.center || !canvas.grid?.measurePath) return true;
        const dist = canvas.grid.measurePath([token.center, candidate.center])?.distance ?? Infinity;
        return dist <= 60;
    });

    const pool = within60.length > 0 ? within60 : (token?.actor ? [token] : []);
    if (pool.length > 0) {
        chosenToken = pool[Math.floor(Math.random() * pool.length)] ?? null;
    }
}

if (chosenToken?.actor) {
    await chosenToken.actor.createEmbeddedDocuments("ActiveEffect", [
        {
            name: `Wild Magic: Poisoned (${hours}h)`,
            img: "icons/magic/acid/dissolve-drip-droplet-smoke.webp",
            description: `<p>Poisoned for ${hours} hour(s) by a Wild Magic Surge.</p>`,
            duration: {
                seconds: hours * 3600,
                startTime: game.time.worldTime
            },
            statuses: ["poisoned"],
            flags: {
                dae: {
                    stackable: "noneName",
                    transfer: false
                },
                "bakana-enhanced-tables": { wildMagicSurge: "77-80" }
            }
        }
    ]);
}

const victimLabel = chosenToken
    ? `<strong>${foundry.utils.escapeHTML(chosenToken.name)}</strong>`
    : `a random creature within 60 feet of ${casterName}`;

await durationRoll.toMessage({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document }),
    flavor: `<strong>Wild Magic Surge [77-80]:</strong> ${victimLabel} becomes <strong>Poisoned</strong> for <strong>${hours} hour(s)</strong>.`
});
