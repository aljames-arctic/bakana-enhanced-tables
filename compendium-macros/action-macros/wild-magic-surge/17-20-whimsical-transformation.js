/**
 * Wild Magic Surge [17-20] — Whimsical Transformation (Foundry v14 ActiveEffect V2)
 * Rolls 1d8 to apply a quirky 1-minute (or 24-hour blue skin) timed ActiveEffect.
 * Automates size increase (roll 2) and Perception Advantage via MidiQOL (roll 6).
 * Supports `bet.args.applyAll === true` (invoked by [97-100] roll 6) to apply all 8 simultaneously.
 */

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
if (!targetActor) return;

const casterName = foundry.utils.escapeHTML(targetActor.name);
const applyAll = Boolean(bet?.args?.applyAll);
const activeCombat = game.combat?.started ? game.combat : null;
const targetCombatant = activeCombat?.getCombatantsByActor?.(targetActor)?.[0] ?? null;

const SIZE_ORDER = ["tiny", "sm", "med", "lg", "huge", "grg"];
const currentSize = targetActor.system?.traits?.size ?? "med";
const currentSizeIdx = SIZE_ORDER.indexOf(currentSize);
const enlargedSize = currentSizeIdx >= 0 && currentSizeIdx < SIZE_ORDER.length - 1
    ? SIZE_ORDER[currentSizeIdx + 1]
    : currentSize;

const oneMinDuration = activeCombat
    ? { value: 10, units: "rounds", expired: false }
    : { value: 60, units: "seconds", expired: false };
const startData = activeCombat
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

const quirks = {
    1: {
        name: "Wild Magic: Ethereal Music",
        duration: oneMinDuration,
        summary: "Faint ethereal music surrounds you (audible within 5 feet) for 1 minute.",
        changes: []
    },
    2: {
        name: "Wild Magic: Enlarged",
        duration: oneMinDuration,
        summary: "Your size increases by one category for 1 minute.",
        changes: [
            {
                key: "system.traits.size",
                type: "override",
                value: enlargedSize,
                priority: 20
            }
        ]
    },
    3: {
        name: "Wild Magic: Feather Beard",
        duration: { value: null, units: "seconds" },
        summary: "You sprout a long feather beard that bursts away the next time you sneeze.",
        changes: []
    },
    4: {
        name: "Wild Magic: Booming Voice",
        duration: oneMinDuration,
        summary: "You must shout whenever you speak for 1 minute.",
        changes: []
    },
    5: {
        name: "Wild Magic: Illusory Butterflies",
        duration: oneMinDuration,
        summary: "Illusory butterflies flutter within 10 feet of you for 1 minute.",
        changes: []
    },
    6: {
        name: "Wild Magic: Forehead Eye",
        duration: oneMinDuration,
        summary: "An extra eye opens on your forehead for 1 minute, granting Advantage on Wisdom (Perception) checks.",
        changes: [
            {
                key: "flags.midi-qol.advantage.skill.prc",
                type: "override",
                value: "1",
                priority: 20
            }
        ]
    },
    7: {
        name: "Wild Magic: Pink Bubbles",
        duration: oneMinDuration,
        summary: "Pink bubbles drift from your mouth whenever you speak for 1 minute.",
        changes: []
    },
    8: {
        name: "Wild Magic: Blue Skin",
        duration: { value: 86400, units: "seconds" },
        summary: "Your skin turns vibrant blue for 24 hours (or until Remove Curse).",
        changes: []
    }
};

let selectedKeys = [];
let roll = null;

if (applyAll) {
    selectedKeys = [1, 2, 3, 4, 5, 6, 7, 8];
} else {
    roll = await new Roll("1d8").evaluate();
    selectedKeys = [roll.total];
}

const effectData = selectedKeys.map((key) => {
    const quirk = quirks[key];
    return {
        name: quirk.name,
        img: "icons/magic/symbols/runes-star-magenta.webp",
        description: `<p>${quirk.summary}</p>`,
        origin: bet?.table?.uuid ?? targetActor.uuid,
        disabled: false,
        duration: quirk.duration,
        start: startData,
        system: { changes: quirk.changes },
        flags: {
            dae: {
                stackable: "multi",
                transfer: false
            },
            "bakana-enhanced-tables": { wildMagicSurge: `17-20.${key}` }
        }
    };
});

await targetActor.createEmbeddedDocuments("ActiveEffect", effectData);

const chatSpeaker = speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: token?.document });
if (applyAll) {
    const listHtml = selectedKeys.map((k) => `<li><strong>${k}:</strong> ${quirks[k].summary}</li>`).join("");
    await ChatMessage.create({
        speaker: chatSpeaker,
        content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [17-20 — All Effects]:</strong> All eight whimsical effects hit ${casterName} simultaneously!</p><ul>${listHtml}</ul></div>`
    });
} else {
    const chosen = quirks[selectedKeys[0]];
    await roll.toMessage({
        speaker: chatSpeaker,
        flavor: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [17-20] (1d8 = ${roll.total}):</strong> <strong>${chosen.name}</strong> applied to ${casterName} — ${chosen.summary}</p></div>`
    });
}
