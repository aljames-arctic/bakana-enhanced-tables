/**
 * Wild Magic Surge [89-92] — Chain Lightning Arcs
 * Deals 4d10 Lightning damage to up to 3 visible targeted creatures within 30 feet
 * (applying automatically via MidiQOL.applyTokenDamage when MidiQOL is active).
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

if (targets.length > 0) {
    const lines = [];
    for (const targetToken of targets) {
        const dmgRoll = await new Roll("4d10").evaluate();
        lines.push(`${foundry.utils.escapeHTML(targetToken.name)}: <strong>${dmgRoll.total}</strong>`);
        if (isMidiActive && MidiQOL?.applyTokenDamage) {
            await MidiQOL.applyTokenDamage(
                [{ damage: dmgRoll.total, type: "lightning" }],
                dmgRoll.total,
                new Set([targetToken]),
                null,
                new Set()
            );
        }
    }

    await ChatMessage.create({
        speaker: speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: casterToken?.document }),
        content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [89-92]:</strong> Lightning arcs strike — 4d10 Lightning damage: ${lines.join(", ")}.</p></div>`
    });
} else {
    const damageRoll = await new Roll("4d10").evaluate();
    await damageRoll.toMessage({
        speaker: speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: casterToken?.document }),
        flavor: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [89-92]:</strong> Up to 3 visible creatures within 30 feet of ${casterName} take <strong>${damageRoll.total} Lightning</strong> damage (target tokens before rolling to auto-apply).</p></div>`
    });
}
