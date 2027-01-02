/**
 * Wild Magic Surge [01-04] — Recurring Surges
 * Applies a 1-minute (10-round) ActiveEffect with MidiQOL OverTime (turn=start)
 * invoking the bundled Surge Loop callback macro each turn (ignoring 01-04).
 */

const COMPENDIUM_MACRO_UUID = "Compendium.bakana-enhanced-tables.action-macros.Macro.BETWmsCb01Loop00";

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
if (!targetActor) {
    ui.notifications.warn("Wild Magic [01-04]: No valid actor found to apply the effect.");
    return;
}

const effectName = "Wild Magic: Surge Loop";
const existing = targetActor.effects.find((e) => e.name === effectName);

const effectData = {
    name: effectName,
    img: "icons/magic/symbols/runes-star-magenta.webp",
    description: "<p>Roll on the <em>Wild Magic Surge</em> table at the start of each of your turns for 1 minute, ignoring results of 01-04.</p>",
    origin: bet?.table?.uuid ?? targetActor.uuid,
    duration: {
        rounds: 10,
        seconds: 60,
        startRound: game.combat?.round ?? null,
        startTurn: game.combat?.turn ?? null,
        startTime: game.time.worldTime
    },
    changes: [
        {
            key: "flags.midi-qol.OverTime",
            mode: CONST.ACTIVE_EFFECT_MODES.OVERRIDE,
            value: `turn=start,label=Wild Magic Surge Loop,macro=${COMPENDIUM_MACRO_UUID}`,
            priority: 20
        }
    ],
    flags: {
        world: {
            wildMagicSurgeLoop: true
        },
        dae: {
            stackable: "noneName",
            specialDuration: [],
            transfer: false
        },
        "bakana-enhanced-tables": { wildMagicSurge: "01-04" }
    }
};

if (existing) {
    await existing.update({
        description: effectData.description,
        duration: effectData.duration,
        changes: effectData.changes
    });
} else {
    await targetActor.createEmbeddedDocuments("ActiveEffect", [effectData]);
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: token?.document }),
    content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [01-04]:</strong> Unstable magic clings to ${foundry.utils.escapeHTML(targetActor.name)}! They roll on the <em>Wild Magic Surge</em> table at the start of each turn for 1 minute (ignoring 01-04).</p></div>`
});
