/**
 * Wild Magic Surge [45-48] — Group Invisibility / Vanishing Mist (Foundry v14 ActiveEffect V2)
 * Applies "Wild Magic: Vanishing Mist" (Invisible, 1 minute) to the caster and up to 3
 * targeted creatures within 30 feet, wired to DAE specialDuration + MidiQOL OnUse so attacking,
 * dealing damage, or casting a spell automatically ends invisibility for that creature.
 */

const BREAK_MACRO_UUID = "Compendium.bakana-enhanced-tables.action-macros.Macro.BETWmsCb12Invis0";

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
const casterToken = token ?? bet?.caster?.object ?? targetActor?.getActiveTokens?.(true, false)?.[0] ?? null;
if (!targetActor) return;

const isWithin30Feet = (otherToken) => {
    if (!casterToken?.center || !otherToken?.center || !canvas?.grid?.measurePath) return true;
    const result = canvas.grid.measurePath([casterToken.center, otherToken.center]);
    return (result?.distance ?? 0) <= 30;
};

const rawTargets = bet?.targets?.length ? bet.targets : Array.from(game.user?.targets ?? []);
const recipients = [targetActor];
const seenActorIds = new Set([targetActor.id]);

for (const candidateToken of rawTargets) {
    if (recipients.length >= 4) break;
    if (!candidateToken?.actor || seenActorIds.has(candidateToken.actor.id)) continue;
    if (!isWithin30Feet(candidateToken)) continue;
    recipients.push(candidateToken.actor);
    seenActorIds.add(candidateToken.actor.id);
}

const activeCombat = game.combat?.started ? game.combat : null;
const effectName = "Wild Magic: Vanishing Mist";
const changes = [
    {
        key: "flags.midi-qol.onUseMacroName",
        type: "custom",
        value: `${BREAK_MACRO_UUID},preAttackRoll`,
        priority: 20
    },
    {
        key: "flags.midi-qol.onUseMacroName",
        type: "custom",
        value: `${BREAK_MACRO_UUID},postDamageRoll`,
        priority: 20
    },
    {
        key: "flags.midi-qol.onUseMacroName",
        type: "custom",
        value: `${BREAK_MACRO_UUID},preItemRoll`,
        priority: 20
    }
];

for (const rec of recipients) {
    const recCombatant = activeCombat?.getCombatantsByActor?.(rec)?.[0] ?? null;
    const start = activeCombat
        ? {
            combat: activeCombat.id,
            combatant: recCombatant?.id ?? activeCombat.combatant?.id ?? null,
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

    const existing = rec.effects.find((e) => e.name === effectName);
    const effectData = {
        name: effectName,
        img: "icons/magic/air/fog-gas-smoke-dense-gray.webp",
        description: "<p>Invisible for 1 minute. Ends immediately after you make an attack roll, deal damage, or cast a spell.</p>",
        origin: bet?.table?.uuid ?? targetActor.uuid,
        statuses: ["invisible"],
        disabled: false,
        duration: activeCombat
            ? { value: 10, units: "rounds", expired: false }
            : { value: 60, units: "seconds", expired: false },
        start,
        system: { changes },
        flags: {
            core: { statusId: "invisible" },
            dae: {
                stackable: "noneName",
                specialDuration: ["1Attack", "1Spell"],
                transfer: false
            },
            "bakana-enhanced-tables": { wildMagicSurge: "45-48" }
        }
    };

    if (existing) {
        await existing.update({
            disabled: false,
            description: effectData.description,
            duration: effectData.duration,
            start: effectData.start,
            "system.changes": changes
        });
    } else {
        await rec.createEmbeddedDocuments("ActiveEffect", [effectData]);
    }
}

const namesList = recipients.map((a) => foundry.utils.escapeHTML(a.name)).join(", ");
const remainingSlots = Math.max(0, 4 - recipients.length);
const note = remainingSlots > 0
    ? ` (May also include up to ${remainingSlots} additional creature(s) within 30 feet.)`
    : "";

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: casterToken?.document }),
    content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [45-48]:</strong> Applied <strong>Invisible</strong> (1 minute; ends on attack, damage, or spell) to ${namesList}.${note}</p></div>`
});
