/**
 * Wild Magic Surge [33-36] — Resistance to All Damage (Foundry v14 ActiveEffect V2)
 * Applies a 1-minute (10-round) ActiveEffect granting Resistance to all damage.
 */

const targetActor = actor ?? bet?.caster?.actor ?? bet?.caster ?? null;
const targetToken = token ?? bet?.caster?.object ?? targetActor?.getActiveTokens?.(true, false)?.[0] ?? null;
if (!targetActor) {
    ui.notifications.warn("Wild Magic [33-36]: No valid actor found to apply the effect.");
    return;
}

const ALL_DAMAGE_TYPES = [
    "acid",
    "bludgeoning",
    "cold",
    "fire",
    "force",
    "lightning",
    "necrotic",
    "piercing",
    "poison",
    "psychic",
    "radiant",
    "slashing",
    "thunder"
];

const useDaeAllKey = Boolean(game.modules.get("dae")?.active || game.modules.get("midi-qol")?.active);
const changes = useDaeAllKey
    ? [
        {
            key: "system.traits.dr.all",
            type: "custom",
            priority: 20,
            value: "1"
        }
    ]
    : ALL_DAMAGE_TYPES.map((dmgType) => ({
        key: "system.traits.dr.value",
        type: "add",
        priority: 20,
        value: dmgType
    }));

const inCombat = Boolean(game.combat?.started);
const effectName = "Wild Magic: Resistance to All";
const existing = targetActor.effects.find((e) => e.name === effectName);

const effectData = {
    name: effectName,
    img: "icons/magic/defensive/shield-barrier-glowing-blue.webp",
    description: "<p>You have Resistance to all damage for 1 minute.</p>",
    origin: bet?.table?.uuid ?? targetActor.uuid,
    duration: inCombat ? { value: 10, units: "rounds" } : { value: 60, units: "seconds" },
    start: {
        round: game.combat?.round ?? null,
        turn: game.combat?.turn ?? null,
        time: game.time.worldTime
    },
    system: { changes },
    flags: {
        dae: {
            stackable: "noneName",
            transfer: false
        },
        "bakana-enhanced-tables": { wildMagicSurge: "33-36" }
    }
};

if (existing) {
    await existing.update({
        description: effectData.description,
        duration: effectData.duration,
        start: effectData.start,
        "system.changes": changes
    });
} else {
    await targetActor.createEmbeddedDocuments("ActiveEffect", [effectData]);
}

const fxFile = "jb2a.shield.01.complete.01.blue";
if (game.modules.get("sequencer")?.active && targetToken && Sequencer?.Database?.entryExists?.(fxFile)) {
    new Sequence()
        .effect()
        .file(fxFile)
        .attachTo(targetToken)
        .scaleToObject(1.5)
        .fadeOut(500)
        .play();
}

await ChatMessage.create({
    speaker: speaker ?? ChatMessage.getSpeaker({ actor: targetActor, token: targetToken?.document }),
    content: `<div class="dnd5e chat-card"><p><strong>Wild Magic Surge [33-36]:</strong> A shimmering barrier wraps around ${foundry.utils.escapeHTML(targetActor.name)}. They have <strong>Resistance to all damage</strong> for 1 minute.</p></div>`
});
