/**
 * Wild Magic Surge [57-60] — Spontaneous Spell (Foundry v14 ActiveEffect V2)
 * Rolls 1d10 to cast a spontaneous spell without Concentration (and at 5th level for Magic Missile).
 * Applies a timed reminder ActiveEffect, picks a random 60-ft creature for Fly (roll 4),
 * links the bundled Goat actor on roll 9, and triggers MidiQOL.completeItemUse automatically
 * if MidiQOL is active and the spell exists on the actor or in World Items.
 */

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
const casterToken = token ?? bet?.caster?.object ?? targetActor?.getActiveTokens?.(true, false)?.[0] ?? null;
if (!targetActor) return;

const casterName = foundry.utils.escapeHTML(targetActor.name);

const pickRandomTokenWithin60Feet = () => {
    if (!canvas?.ready || !canvas.tokens?.placeables?.length) return null;
    const candidates = canvas.tokens.placeables.filter((candidate) => {
        if (!candidate?.actor) return false;
        if (!casterToken?.center || !candidate.center || !canvas.grid?.measurePath) return true;
        const dist = canvas.grid.measurePath([casterToken.center, candidate.center])?.distance ?? Infinity;
        return dist <= 60;
    });
    if (candidates.length === 0) return null;
    return candidates[Math.floor(Math.random() * candidates.length)] ?? null;
};

const roll = await new Roll("1d10").evaluate();
const spells = {
    1: { name: "Confusion", detail: "centered on self; no Concentration required" },
    2: { name: "Fireball", detail: "centered on self" },
    3: { name: "Fog Cloud", detail: "centered on self; no Concentration required" },
    4: { name: "Fly", detail: "no Concentration required" },
    5: { name: "Grease", detail: "centered on self" },
    6: { name: "Levitate", detail: "on self; no Concentration required" },
    7: { name: "Magic Missile", detail: "cast as a 5th-level spell" },
    8: { name: "Mirror Image", detail: "on self" },
    9: { name: "Polymorph", detail: "on self; failed save transforms into a @UUID[Compendium.bakana-enhanced-tables.actors.Actor.BETActWmsGoat000]{Goat}; no Concentration required" },
    10: { name: "See Invisibility", detail: "on self" }
};
const chosen = spells[roll.total] ?? { name: "Spontaneous Spell", detail: "no Concentration required" };
const spellName = chosen.name;

let extraDetail = chosen.detail;
if (roll.total === 4) {
    const flyTarget = pickRandomTokenWithin60Feet();
    const targetLabel = flyTarget
        ? foundry.utils.escapeHTML(flyTarget.name)
        : "a random creature within 60 feet";
    extraDetail = `on <strong>${targetLabel}</strong>; no Concentration required`;
}

const activeCombat = game.combat?.started ? game.combat : null;
const targetCombatant = activeCombat?.getCombatantsByActor?.(targetActor)?.[0] ?? null;

const start = activeCombat
    ? {
        combat: activeCombat.id,
        combatant: targetCombatant?.id ?? activeCombat.combatant?.id ?? null,
        round: activeCombat.round,
        turn: activeCombat.turn,
        time: game.time.worldTime
    }
    : {
        combat: null,
        combatant: null,
        round: null,
        turn: null,
        time: game.time.worldTime
    };

await targetActor.createEmbeddedDocuments("ActiveEffect", [
    {
        name: `Wild Magic: Free ${spellName}`,
        img: "icons/magic/symbols/runes-star-magenta.webp",
        description: `<p>Spontaneously cast <strong>${spellName}</strong> (${extraDetail}).</p>`,
        origin: bet?.table?.uuid ?? targetActor.uuid,
        disabled: false,
        duration: activeCombat
            ? { value: 10, units: "rounds", expired: false }
            : { value: 60, units: "seconds", expired: false },
        start,
        system: { changes: [] },
        flags: {
            dae: {
                stackable: "multi",
                transfer: false
            },
            "bakana-enhanced-tables": { wildMagicSurge: `57-60.${roll.total}` }
        }
    }
]);

const spellItem =
    targetActor.items?.find((i) => i.type === "spell" && i.name.toLowerCase() === spellName.toLowerCase()) ??
    game.items?.find((i) => i.type === "spell" && i.name.toLowerCase() === spellName.toLowerCase()) ??
    null;

if (spellItem && game.modules.get("midi-qol")?.active && MidiQOL?.completeItemUse) {
    const opts = roll.total === 7
        ? { spellLevel: 5, checkConcentration: false }
        : { checkConcentration: false };
    await MidiQOL.completeItemUse(spellItem, {}, opts);
}

await roll.toMessage({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: casterToken?.document }),
    flavor: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [57-60] (1d10 = ${roll.total}):</strong> ${casterName} casts <strong>${spellName}</strong> (${extraDetail}).</p></div>`
});
