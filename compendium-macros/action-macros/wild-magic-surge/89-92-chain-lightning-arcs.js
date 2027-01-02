/**
 * Wild Magic Surge [89-92] — Chain Lightning Arcs
 * Deals 4d10 Lightning damage to up to 3 visible targeted creatures within 30 feet
 * (applying automatically via MidiQOL.applyTokenDamage when MidiQOL is active).
 */

const casterActor = actor ?? token?.actor ?? null;
const casterName = foundry.utils.escapeHTML(casterActor?.name ?? bet?.caster?.name ?? "The caster");

const isWithin30Feet = (otherToken) => {
    if (!token?.center || !otherToken?.center || !canvas?.grid?.measurePath) return true;
    return (canvas.grid.measurePath([token.center, otherToken.center])?.distance ?? 0) <= 30;
};

const targets = (bet?.targets ?? [])
    .filter((t) => t?.actor && (!token || t.id !== token.id) && isWithin30Feet(t))
    .slice(0, 3);

const damageRoll = await new Roll("4d10").evaluate();

if (targets.length > 0 && game.modules.get("midi-qol")?.active && MidiQOL?.applyTokenDamage) {
    await MidiQOL.applyTokenDamage(
        [{ damage: damageRoll.total, type: "lightning" }],
        damageRoll.total,
        new Set(targets),
        null,
        new Set()
    );
}

const targetNote = targets.length > 0
    ? `Targeted creatures within 30 feet: <strong>${targets.map((t) => foundry.utils.escapeHTML(t.name)).join(", ")}</strong>.`
    : `Choose up to 3 visible creatures within 30 feet of ${casterName}.`;

await damageRoll.toMessage({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document }),
    flavor: `<strong>Wild Magic Surge [89-92] — Lightning Arcs:</strong> Deals <strong>${damageRoll.total} Lightning</strong> damage. ${targetNote}`
});
