/**
 * Wild Magic Surge [85-88] — Necrotic Siphon
 * Deals 1d10 Necrotic damage to up to 3 visible targeted creatures within 30 feet
 * (via MidiQOL.applyTokenDamage when active) and heals the caster for the total damage dealt.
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

const damageRoll = await new Roll("1d10").evaluate();
const perTargetDamage = damageRoll.total;
let totalHealed = 0;

if (targets.length > 0) {
    if (game.modules.get("midi-qol")?.active && MidiQOL?.applyTokenDamage) {
        await MidiQOL.applyTokenDamage(
            [{ damage: perTargetDamage, type: "necrotic" }],
            perTargetDamage,
            new Set(targets),
            null,
            new Set()
        );
    }

    if (casterActor?.system?.attributes?.hp) {
        const totalDealt = perTargetDamage * targets.length;
        const hp = casterActor.system.attributes.hp;
        const currentHp = hp.value ?? 0;
        const maxHp = hp.max ?? currentHp;
        const nextHp = Math.min(maxHp, currentHp + totalDealt);
        totalHealed = Math.max(0, nextHp - currentHp);
        if (totalHealed > 0) {
            await casterActor.update({ "system.attributes.hp.value": nextHp });
        }
    }
}

const targetSummary = targets.length > 0
    ? `Targeted: <strong>${targets.map((t) => foundry.utils.escapeHTML(t.name)).join(", ")}</strong> (${perTargetDamage} Necrotic each; ${casterName} healed <strong>${totalHealed} HP</strong>).`
    : `Choose up to 3 visible creatures within 30 feet to take <strong>${perTargetDamage} Necrotic</strong> damage each; ${casterName} regains HP equal to total damage dealt.`;

await damageRoll.toMessage({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document }),
    flavor: `<strong>Wild Magic Surge [85-88] — Necrotic Siphon:</strong> ${targetSummary}`
});
