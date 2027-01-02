/**
 * Wild Magic Surge [57-60] — Spontaneous Spell
 * Rolls 1d10 to determine a random spell cast without requiring Concentration.
 * For roll 4 (Fly), automatically picks a random creature within 60 feet on the canvas when available.
 */

const casterActor = actor ?? token?.actor ?? null;
const casterName = foundry.utils.escapeHTML(casterActor?.name ?? bet?.caster?.name ?? "The caster");

const pickRandomTokenWithin60Feet = () => {
    if (!canvas?.ready || !canvas.tokens?.placeables?.length) return null;
    const candidates = canvas.tokens.placeables.filter((candidate) => {
        if (!candidate?.actor) return false;
        if (!token?.center || !candidate.center || !canvas.grid?.measurePath) return true;
        const dist = canvas.grid.measurePath([token.center, candidate.center])?.distance ?? Infinity;
        return dist <= 60;
    });
    if (candidates.length === 0) return null;
    const index = Math.floor(Math.random() * candidates.length);
    return candidates[index] ?? null;
};

const roll = await new Roll("1d10").evaluate();

let description = "";
switch (roll.total) {
    case 1:
        description = "<strong>Confusion</strong> (centered on self; no Concentration required).";
        break;
    case 2:
        description = "<strong>Fireball</strong> (centered on self).";
        break;
    case 3:
        description = "<strong>Fog Cloud</strong> (centered on self; no Concentration required).";
        break;
    case 4: {
        const flyTarget = pickRandomTokenWithin60Feet();
        const targetLabel = flyTarget
            ? foundry.utils.escapeHTML(flyTarget.name)
            : "a random creature within 60 feet";
        description = `<strong>Fly</strong> cast on <strong>${targetLabel}</strong> (no Concentration required).`;
        break;
    }
    case 5:
        description = "<strong>Grease</strong> (centered on self).";
        break;
    case 6:
        description = `<strong>Levitate</strong> cast on ${casterName} (no Concentration required).`;
        break;
    case 7:
        description = "<strong>Magic Missile</strong> cast as a 5th-level spell.";
        break;
    case 8:
        description = `<strong>Mirror Image</strong> cast on ${casterName}.`;
        break;
    case 9:
        description = `<strong>Polymorph</strong> cast on ${casterName} (failed save transforms into a Goat; no Concentration required).`;
        break;
    case 10:
        description = `<strong>See Invisibility</strong> cast on ${casterName}.`;
        break;
    default:
        description = "A spontaneous spell erupts (no Concentration required).";
        break;
}

await roll.toMessage({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document }),
    flavor: `<strong>Wild Magic Surge [57-60]:</strong> ${casterName} immediately casts ${description}`
});
