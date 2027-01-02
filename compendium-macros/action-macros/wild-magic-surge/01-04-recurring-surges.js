/**
 * Wild Magic Surge [01-04] — Recurring Surges (Foundry v14 ActiveEffect V2)
 * Applies a 1-minute (10-round) ActiveEffect that invokes the bundled Surge Loop callback
 * at the start of each of the caster's turns (ignoring 01-04).
 * Uses DAE v14 native `macroRepeat: "startEveryTurn"` + `macro.execute` when DAE is active
 * (no MidiQOL or Times-Up required), falling back to MidiQOL `OverTime` if only MidiQOL is active.
 */

const COMPENDIUM_MACRO_UUID = "Compendium.bakana-enhanced-tables.action-macros.Macro.BETWmsCb01Loop00";

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
if (!targetActor) {
    ui.notifications.warn("Wild Magic [01-04]: No valid actor found to apply the effect.");
    return;
}

const useDaeRepeat = Boolean(game.modules.get("dae")?.active);
const changes = useDaeRepeat
    ? [
        {
            key: "macro.execute",
            type: "custom",
            value: COMPENDIUM_MACRO_UUID,
            priority: 20
        }
    ]
    : [
        {
            key: "flags.midi-qol.OverTime",
            type: "override",
            value: `turn=start,label=Wild Magic Surge Loop,macro=${COMPENDIUM_MACRO_UUID}`,
            priority: 20
        }
    ];

const activeCombat = game.combat?.started ? game.combat : null;
const targetCombatant = activeCombat?.getCombatantsByActor?.(targetActor)?.[0] ?? null;
const effectName = "Wild Magic: Surge Loop";
const existing = targetActor.effects.find((e) => e.name === effectName);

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

const effectData = {
    name: effectName,
    img: "icons/magic/symbols/runes-star-magenta.webp",
    description: "<p>Roll on the <em>Wild Magic Surge</em> table at the start of each of your turns for 1 minute, ignoring results of 01-04.</p>",
    origin: bet?.table?.uuid ?? targetActor.uuid,
    disabled: false,
    duration: activeCombat
        ? { value: 10, units: "rounds", expired: false }
        : { value: 60, units: "seconds", expired: false },
    start,
    system: { changes },
    flags: {
        world: {
            wildMagicSurgeLoop: true
        },
        dae: {
            macroRepeat: useDaeRepeat ? "startEveryTurn" : "none",
            stackable: "noneName",
            transfer: false
        },
        "bakana-enhanced-tables": { wildMagicSurge: "01-04" }
    }
};

if (existing) {
    await existing.update({
        disabled: false,
        description: effectData.description,
        duration: effectData.duration,
        start: effectData.start,
        "system.changes": changes,
        flags: effectData.flags
    });
} else {
    await targetActor.createEmbeddedDocuments("ActiveEffect", [effectData]);
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: token?.document }),
    content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [01-04]:</strong> Unstable magic clings to ${foundry.utils.escapeHTML(targetActor.name)}! They roll on the <em>Wild Magic Surge</em> table at the start of each turn for 1 minute (ignoring 01-04).</p></div>`
});
