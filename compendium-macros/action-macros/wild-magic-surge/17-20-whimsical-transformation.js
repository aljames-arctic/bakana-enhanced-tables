/**
 * Wild Magic Surge [17-20] — Whimsical Transformation
 * Rolls 1d8 to apply a quirky 1-minute (or 24-hour blue skin) timed ActiveEffect.
 * Uses MidiQOL advantage flags for Perception (roll 6) and size override for Enlarged (roll 2).
 * Supports `bet.args.applyAll === true` (invoked by [97-100] roll 6) to apply all 8 simultaneously.
 */

const casterActor = actor ?? token?.actor ?? null;
const casterName = foundry.utils.escapeHTML(casterActor?.name ?? bet?.caster?.name ?? "The caster");
const applyAll = Boolean(bet?.args?.applyAll);

const SIZE_ORDER = ["tiny", "sm", "med", "lg", "huge", "grg"];
const currentSize = casterActor?.system?.traits?.size ?? "med";
const currentSizeIdx = SIZE_ORDER.indexOf(currentSize);
const enlargedSize = currentSizeIdx >= 0 && currentSizeIdx < SIZE_ORDER.length - 1
    ? SIZE_ORDER[currentSizeIdx + 1]
    : currentSize;

const baseTiming = {
    startRound: game.combat?.round,
    startTurn: game.combat?.turn,
    startTime: game.time.worldTime
};

const quirks = {
    1: {
        name: "Wild Magic: Ethereal Music",
        img: "icons/svg/aura.svg",
        duration: { rounds: 10, seconds: 60, ...baseTiming },
        summary: "Faint ethereal music plays around you (audible within 5 feet) for 1 minute.",
        changes: []
    },
    2: {
        name: "Wild Magic: Enlarged Size",
        img: "icons/svg/aura.svg",
        duration: { rounds: 10, seconds: 60, ...baseTiming },
        summary: "Your size increases by one category for 1 minute.",
        changes: [
            {
                key: "system.traits.size",
                mode: CONST.ACTIVE_EFFECT_MODES.OVERRIDE,
                value: enlargedSize
            }
        ]
    },
    3: {
        name: "Wild Magic: Feather Beard",
        img: "icons/commodities/materials/feather-orange.webp",
        duration: {},
        summary: "You grow a long feather beard that bursts away the next time you sneeze.",
        changes: []
    },
    4: {
        name: "Wild Magic: Shouting Voice",
        img: "icons/svg/aura.svg",
        duration: { rounds: 10, seconds: 60, ...baseTiming },
        summary: "You must shout whenever you speak for 1 minute.",
        changes: []
    },
    5: {
        name: "Wild Magic: Illusory Butterflies",
        img: "icons/svg/aura.svg",
        duration: { rounds: 10, seconds: 60, ...baseTiming },
        summary: "Illusory butterflies flutter within 10 feet of you for 1 minute.",
        changes: []
    },
    6: {
        name: "Wild Magic: Forehead Eye",
        img: "icons/svg/target.svg",
        duration: { rounds: 10, seconds: 60, ...baseTiming },
        summary: "An extra eye opens on your forehead for 1 minute, granting Advantage on Wisdom (Perception) checks.",
        changes: [
            {
                key: "flags.midi-qol.advantage.skill.prc",
                mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM,
                value: "1"
            }
        ]
    },
    7: {
        name: "Wild Magic: Pink Speech Bubbles",
        img: "icons/magic/control/sleep-bubble-purple.webp",
        duration: { rounds: 10, seconds: 60, ...baseTiming },
        summary: "Pink bubbles drift from your mouth whenever you speak for 1 minute.",
        changes: []
    },
    8: {
        name: "Wild Magic: Vibrant Blue Skin",
        img: "icons/svg/aura.svg",
        duration: { seconds: 86400, startTime: game.time.worldTime },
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
        img: quirk.img,
        description: `<p>${quirk.summary}</p>`,
        duration: quirk.duration,
        changes: quirk.changes,
        flags: {
            dae: {
                stackable: "noneName",
                transfer: false
            },
            "bakana-enhanced-tables": { wildMagicSurge: `17-20.${key}` }
        }
    };
});

if (casterActor && effectData.length > 0) {
    await casterActor.createEmbeddedDocuments("ActiveEffect", effectData);
}

const chatSpeaker = speaker ?? ChatMessage.getSpeaker({ actor: casterActor, token: token?.document });
if (applyAll) {
    const listHtml = selectedKeys.map((k) => `<li><strong>${k}:</strong> ${quirks[k].summary}</li>`).join("");
    await ChatMessage.create({
        speaker: chatSpeaker,
        content: `<p><strong>Wild Magic Surge [17-20 — All Effects]:</strong> All eight whimsical effects hit ${casterName} simultaneously!</p><ul>${listHtml}</ul>`
    });
} else {
    const chosen = quirks[selectedKeys[0]];
    await roll.toMessage({
        speaker: chatSpeaker,
        flavor: `<strong>Wild Magic Surge [17-20]:</strong> ${casterName} — ${chosen.summary}`
    });
}
