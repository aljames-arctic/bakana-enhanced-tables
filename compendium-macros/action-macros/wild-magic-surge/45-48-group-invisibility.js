/**
 * Wild Magic Surge [45-48] — Group Invisibility (Vanishing Mist)
 * Applies "Wild Magic: Vanishing Mist" (Invisible, 1 minute) to the caster and up to 3 targeted
 * creatures within 30 feet, wired to DAE specialDuration + MidiQOL OnUse so attacking, dealing
 * damage, or casting a spell automatically ends invisibility for that creature.
 */

const BREAK_MACRO_UUID = "Compendium.bakana-enhanced-tables.action-macros.Macro.BETWmsCb12Invis0";
const casterActor = actor ?? token?.actor ?? null;
const casterName = foundry.utils.escapeHTML(casterActor?.name ?? bet?.caster?.name ?? "The caster");

const isWithin30Feet = (otherToken) => {
    if (!token?.center || !otherToken?.center || !canvas?.grid?.measurePath) return true;
    const result = canvas.grid.measurePath([token.center, otherToken.center]);
    return (result?.distance ?? 0) <= 30;
};

const affectedActors = [];
const seenActorIds = new Set();

if (casterActor) {
    affectedActors.push(casterActor);
    seenActorIds.add(casterActor.id);
}

const extraTargets = (bet?.targets ?? [])
    .filter((t) => t?.actor && !seenActorIds.has(t.actor.id) && isWithin30Feet(t))
    .slice(0, 3);

for (const targetToken of extraTargets) {
    affectedActors.push(targetToken.actor);
    seenActorIds.add(targetToken.actor.id);
}

for (const targetActor of affectedActors) {
    await targetActor.createEmbeddedDocuments("ActiveEffect", [
        {
            name: "Wild Magic: Vanishing Mist",
            img: "icons/svg/cowled.svg",
            description: "<p>Invisible for 1 minute. Ends immediately after you make an attack roll, deal damage, or cast a spell.</p>",
            duration: {
                rounds: 10,
                seconds: 60,
                startRound: game.combat?.round,
                startTurn: game.combat?.turn,
                startTime: game.time.worldTime
            },
            statuses: ["invisible"],
            changes: [
                {
                    key: "flags.midi-qol.onUseMacroName",
                    mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM,
                    value: `${BREAK_MACRO_UUID}, postAttackRoll`
                },
                {
                    key: "flags.midi-qol.onUseMacroName",
                    mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM,
                    value: `${BREAK_MACRO_UUID}, postDamageRoll`
                },
                {
                    key: "flags.midi-qol.onUseMacroName",
                    mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM,
                    value: `${BREAK_MACRO_UUID}, postActiveEffects`
                }
            ],
            flags: {
                dae: {
                    stackable: "noneName",
                    specialDuration: ["1Attack", "1Spell"],
                    transfer: false
                },
                "bakana-enhanced-tables": { wildMagicSurge: "45-48" }
            }
        }
    ]);
}

const namesList = affectedActors.map((a) => foundry.utils.escapeHTML(a.name)).join(", ");
const note = extraTargets.length < 3
    ? ` (You may also choose up to ${3 - extraTargets.length} additional creature(s) within 30 feet.)`
    : "";

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document }),
    content: `<p><strong>Wild Magic Surge [45-48]:</strong> Applied <strong>Invisible</strong> (1 minute, ends on attack/damage/spell) to ${namesList ? namesList : casterName}.${note}</p>`
});
