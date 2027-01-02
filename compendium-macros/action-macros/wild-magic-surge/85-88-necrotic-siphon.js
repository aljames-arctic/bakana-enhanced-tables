/**
 * Wild Magic Surge [85-88] — Necrotic Siphon
 * Deals 1d10 Necrotic damage to up to 3 visible targeted creatures within 30 feet
 * (via MidiQOL.applyTokenDamage when MidiQOL is active, or native Actor5e#applyDamage otherwise)
 * and heals the caster for the actual post-resistance/immunity/vulnerability damage dealt.
 */

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
const casterToken = token ?? bet?.caster?.object ?? targetActor?.getActiveTokens?.(true, false)?.[0] ?? null;
if (!targetActor) return;

const casterName = foundry.utils.escapeHTML(targetActor.name);

const isWithin30Feet = (otherToken) => {
    if (!casterToken?.center || !otherToken?.center || !canvas?.grid?.measurePath) return true;
    return (canvas.grid.measurePath([casterToken.center, otherToken.center])?.distance ?? 0) <= 30;
};

const rawTargets = bet?.targets?.length ? bet.targets : Array.from(game.user?.targets ?? []);
const targets = rawTargets
    .filter((t) => t?.actor && (!casterToken || t.id !== casterToken.id) && isWithin30Feet(t))
    .slice(0, 3);

const isMidiActive = Boolean(game.modules.get("midi-qol")?.active);
const breakdown = [];
let totalDealt = 0;

if (targets.length > 0) {
    for (const targetToken of targets) {
        const dmgRoll = await new Roll("1d10").evaluate();
        const calculated = targetToken.actor.calculateDamage?.([{ value: dmgRoll.total, type: "necrotic" }]);
        const effectiveDamage = calculated ? Math.max(0, calculated.amount ?? 0) : dmgRoll.total;

        totalDealt += effectiveDamage;
        const targetLabel = foundry.utils.escapeHTML(targetToken.name);
        breakdown.push(
            effectiveDamage !== dmgRoll.total
                ? `${targetLabel}: ${effectiveDamage} (rolled ${dmgRoll.total})`
                : `${targetLabel}: ${effectiveDamage}`
        );

        if (isMidiActive && MidiQOL?.applyTokenDamage) {
            await MidiQOL.applyTokenDamage(
                [{ damage: dmgRoll.total, type: "necrotic" }],
                dmgRoll.total,
                new Set([targetToken]),
                null,
                new Set()
            );
        } else if (targetToken.actor.applyDamage) {
            await targetToken.actor.applyDamage([{ value: dmgRoll.total, type: "necrotic" }]);
        }
    }

    if (totalDealt > 0 && targetActor.system?.attributes?.hp) {
        const hp = targetActor.system.attributes.hp;
        const maxHp = hp.effectiveMax ?? hp.max ?? hp.value;
        const nextHp = Math.min(maxHp, (hp.value ?? 0) + totalDealt);
        await targetActor.update({ "system.attributes.hp.value": nextHp });
    }

    const healText = totalDealt > 0
        ? `${casterName} regains <strong>${totalDealt} HP</strong>.`
        : `${casterName} regains <strong>0 HP</strong>.`;

    await ChatMessage.create({
        speaker: speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: casterToken?.document }),
        content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [85-88]:</strong> Drained <strong>${totalDealt} Necrotic</strong> damage across ${targets.length} target(s) (${breakdown.join(", ")}); ${healText}</p></div>`
    });
} else {
    const sampleRoll = await new Roll("1d10").evaluate();
    await sampleRoll.toMessage({
        speaker: speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: casterToken?.document }),
        flavor: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [85-88]:</strong> Choose up to 3 visible creatures within 30 feet to take <strong>1d10 Necrotic</strong> damage (rolled ${sampleRoll.total}); ${casterName} regains HP equal to the total damage dealt.</p></div>`
    });
}
